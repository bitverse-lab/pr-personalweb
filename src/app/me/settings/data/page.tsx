import { FiDownload, FiInfo } from "react-icons/fi";
import MePageHeader from "@/components/me/MePageHeader";
import { requireUserId } from "@/server/auth";
import { DATA_GROUPS, exportService } from "@/server/services/export-service";

export default async function DataSettingsPage() {
  const userId = await requireUserId();
  const counts = await exportService.counts(userId);
  const groups = DATA_GROUPS.map((g) => ({ label: g.label, total: g.tables.reduce((s, t) => s + (counts[t] ?? 0), 0) }));
  const total = groups.reduce((s, g) => s + g.total, 0);

  return (
    <div className="container-fluid py-4 px-4">
      <MePageHeader title="Data" description="Semua yang kamu simpan di sini milikmu. Unduh salinannya kapan saja." backHref="/me/settings" backLabel="Pengaturan" />

      <div className="card rounded shadow-sm mb-3">
        <div className="card-body d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div>
            <h6 className="mb-1">Ekspor semua dataku</h6>
            <p className="text-muted small mb-0">
              Satu file JSON berisi profil, proyek, artikel, jurnal, tugas, karier, kesehatan, dan lainnya ({total.toLocaleString("id-ID")} catatan). File unggahan didaftar tapi tidak disertakan; token login tidak pernah diekspor.
            </p>
          </div>
          <a href="/me/settings/data/export" className="btn btn-primary d-inline-flex align-items-center gap-1" download>
            <FiDownload aria-hidden /> Unduh ekspor
          </a>
        </div>
      </div>

      <div className="card rounded shadow-sm mb-3">
        <div className="card-header">
          <h6 className="card-title">Apa yang tersimpan</h6>
        </div>
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-sm align-middle mb-0">
              <thead>
                <tr className="text-muted small">
                  <th>Bagian</th>
                  <th className="text-end">Rekor</th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g) => (
                  <tr key={g.label}>
                    <td>{g.label}</td>
                    <td className="text-end">{g.total.toLocaleString("id-ID")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="alert alert-info d-flex gap-2 mb-0">
        <FiInfo className="flex-shrink-0 mt-1" aria-hidden />
        <div className="small">
          <strong>Backups.</strong> Ekspor ini salinan praktis dari catatanmu, bukan backup lengkap: file unggahannya sendiri tidak disertakan. Untuk backup lengkap, dump juga database dan unduh bucket penyimpanan (lihat README).
        </div>
      </div>
    </div>
  );
}
