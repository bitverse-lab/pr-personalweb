"use client";

import { useEffect, useState, useTransition } from "react";
import { FiUser } from "react-icons/fi";
import { saveBasics, setAboutPhoto, setProfilePhoto, type ProfileData } from "@/features/profile/actions";
import TagInput from "@/components/me/content/TagInput";
import UploadDropzone from "@/components/me/media/UploadDropzone";
import { useToast } from "@/components/shared/ToastProvider";
import LangTabs, { trValue, type EditLang } from "@/components/me/LangTabs";
import { coverage } from "@/features/content/translations";

const ID_FIELDS = ["headline", "summary", "availabilityNote"] as const;

export default function BasicsForm({ data }: { data: ProfileData }) {
  const [f, setF] = useState(data.basics);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(data.basics));
  const dirty = JSON.stringify(f) !== savedJson;

  // This form saves on Save, not as you type: closing the tab used to drop an edited bio silently.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  const [heroPhotoUrl, setHeroPhotoUrl] = useState(data.photo?.url ?? null);
  const [aboutPhotoOverrideUrl, setAboutPhotoOverrideUrl] = useState(data.aboutPhoto?.url ?? null);
  const [isPending, startTransition] = useTransition();
  const toast = useToast();
  const displayedAboutPhotoUrl = aboutPhotoOverrideUrl ?? heroPhotoUrl;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((c) => ({ ...c, [k]: e.target.value }));
  const [lang, setLang] = useState<EditLang>("en");
  const setId = (k: (typeof ID_FIELDS)[number]) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setF((c) => ({ ...c, translations: { id: { ...c.translations.id, [k]: e.target.value } } }));
  const idv = f.translations.id ?? {};
  const cov = coverage(f.translations, [...ID_FIELDS]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveBasics(f);
      if (!result.ok) toast.error(result.error);
      else {
        setSavedJson(JSON.stringify(f));
        toast.success("Profil tersimpan");
      }
    });
  };

  const changePhoto = (kind: "hero" | "about", mediaId: string | null, url: string | null) =>
    startTransition(async () => {
      const result = await (kind === "hero" ? setProfilePhoto({ mediaId }) : setAboutPhoto({ mediaId }));
      if (!result.ok) return toast.error(result.error);
      if (kind === "hero") setHeroPhotoUrl(url);
      else setAboutPhotoOverrideUrl(url);
      toast.success(mediaId ? `Foto ${kind === "hero" ? "Hero" : "About"} diperbarui` : `Foto ${kind === "hero" ? "Hero" : "About"} dihapus`);
    });

  return (
    <div className="row g-3">
      <div className="col-lg-4">
        <div className="d-grid gap-3">
          <div className="card rounded shadow-sm">
            <div className="card-header">
              <h6 className="card-title">Foto hero</h6>
            </div>
            <div className="card-body text-center">
              <div className="mb-3">
                {heroPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={heroPhotoUrl} alt="Potret untuk hero beranda" className="rounded-circle shadow-sm" style={{ width: 140, height: 140, objectFit: "cover" }} />
                ) : (
                  <div className="rounded-circle bg-light d-inline-flex align-items-center justify-content-center" style={{ width: 140, height: 140 }}>
                    <FiUser size={48} className="text-muted" aria-hidden />
                  </div>
                )}
              </div>
              <UploadDropzone purpose="profile" accept="image" compact label={heroPhotoUrl ? "Ganti foto hero" : "Unggah foto hero"} onUploaded={(m) => m.url && changePhoto("hero", m.id, m.url)} />
              {heroPhotoUrl && (
                <button type="button" className="btn btn-sm btn-link text-danger mt-2" disabled={isPending} onClick={() => changePhoto("hero", null, null)}>
                  Hapus foto hero
                </button>
              )}
              <p className="text-muted small mt-2 mb-0">Tampil di area potret di bagian atas beranda.</p>
            </div>
          </div>

          <div className="card rounded shadow-sm">
            <div className="card-header">
              <h6 className="card-title">Foto About Me</h6>
            </div>
            <div className="card-body text-center">
              <div className="mb-3">
                {displayedAboutPhotoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={displayedAboutPhotoUrl} alt="Potret untuk bagian About Me" className="rounded-circle shadow-sm" style={{ width: 140, height: 140, objectFit: "cover" }} />
                ) : (
                  <div className="rounded-circle bg-light d-inline-flex align-items-center justify-content-center" style={{ width: 140, height: 140 }}>
                    <FiUser size={48} className="text-muted" aria-hidden />
                  </div>
                )}
              </div>
              <UploadDropzone
                purpose="profile"
                accept="image"
                compact
                label={aboutPhotoOverrideUrl ? "Ganti foto About Me" : "Unggah foto About Me"}
                onUploaded={(m) => m.url && changePhoto("about", m.id, m.url)}
              />
              {aboutPhotoOverrideUrl ? (
                <button type="button" className="btn btn-sm btn-link text-danger mt-2" disabled={isPending} onClick={() => changePhoto("about", null, null)}>
                  Pakai foto hero saja
                </button>
              ) : (
                <p className="text-muted small mt-2 mb-0">
                  {heroPhotoUrl ? "Memakai foto hero sampai kamu mengunggah yang lain." : "Tampil di bagian About Me dan halaman About."}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="col-lg-8">
        <form onSubmit={submit} className="card rounded shadow-sm">
          <div className="card-header">
            <h6 className="card-title">Tentang kamu</h6>
          </div>
          <div className="card-body">
            <LangTabs value={lang} onChange={setLang} done={cov.done} total={cov.total} />
            {lang === "id" ? (
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label small mb-1" htmlFor="p-headline-id">Headline (Indonesia)</label>
                  <input id="p-headline-id" lang="id" className="form-control" maxLength={120} placeholder={f.headline} value={trValue(idv.headline)} onChange={setId("headline")} />
                </div>
                <div className="col-12">
                  <label className="form-label small mb-1" htmlFor="p-summary-id">Ringkasan (Indonesia)</label>
                  <textarea id="p-summary-id" lang="id" className="form-control" rows={5} maxLength={2000} placeholder={f.summary} value={trValue(idv.summary)} onChange={setId("summary")} />
                  <div className="form-text">{trValue(idv.summary).length}/2000</div>
                </div>
                <div className="col-12">
                  <label className="form-label small mb-1" htmlFor="p-note-id">Catatan ketersediaan (Indonesia)</label>
                  <input id="p-note-id" lang="id" className="form-control" maxLength={120} placeholder={f.availabilityNote} value={trValue(idv.availabilityNote)} onChange={setId("availabilityNote")} />
                </div>
                <p className="form-text col-12 mb-0">Nama, lokasi, email, tautan, dan kata hero sama di kedua bahasa.</p>
              </div>
            ) : (
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label small mb-1" htmlFor="p-name">Nama lengkap</label>
                <input id="p-name" className="form-control" maxLength={80} value={f.displayName} onChange={set("displayName")} required />
              </div>
              <div className="col-md-6">
                <label className="form-label small mb-1" htmlFor="p-headline">Headline</label>
                <input id="p-headline" className="form-control" maxLength={120} placeholder="mis. Full-stack developer" value={f.headline} onChange={set("headline")} />
              </div>
              <div className="col-12">
                <label className="form-label small mb-1" htmlFor="p-summary">Ringkasan</label>
                <textarea id="p-summary" className="form-control" rows={5} maxLength={2000} placeholder="Paragraf singkat tentang kamu. Tampil di About dan di bagian atas CV." value={f.summary} onChange={set("summary")} />
                <div className="form-text">{f.summary.length}/2000</div>
              </div>
              <div className="col-md-4">
                <label className="form-label small mb-1" htmlFor="p-loc">Lokasi</label>
                <input id="p-loc" className="form-control" maxLength={80} value={f.location} onChange={set("location")} />
              </div>
              <div className="col-md-4">
                <label className="form-label small mb-1" htmlFor="p-email">Email publik</label>
                <input id="p-email" type="email" className="form-control" maxLength={120} value={f.publicEmail} onChange={set("publicEmail")} />
              </div>
              <div className="col-md-4">
                <label className="form-label small mb-1" htmlFor="p-web">Situs web</label>
                <input id="p-web" className="form-control" placeholder="https://" maxLength={500} value={f.website} onChange={set("website")} />
              </div>
              <div className="col-12">
                <div className="form-check">
                  <input id="p-available" type="checkbox" className="form-check-input" checked={f.availableForWork} onChange={(e) => setF((c) => ({ ...c, availableForWork: e.target.checked }))} />
                  <label className="form-check-label" htmlFor="p-available">Tampilkan “Available for work” di situs publik</label>
                </div>
                {f.availableForWork && (
                  <input className="form-control form-control-sm mt-2" maxLength={120} placeholder="Catatan opsional, mis. Posisi remote mulai Oktober" aria-label="Catatan ketersediaan" value={f.availabilityNote} onChange={(e) => setF((c) => ({ ...c, availabilityNote: e.target.value }))} />
                )}
              </div>
              <div className="col-12">
                <TagInput tags={f.roles} onChange={(roles) => setF((c) => ({ ...c, roles }))} max={6} label="Kata ketikan di beranda (setelah nama depanmu)" />
                <div className="form-text">mis. “Developer”, “Designer” — bergantian dalam animasi di beranda.</div>
              </div>
            </div>
            )}
            <div className="mt-4 d-flex align-items-center gap-3">
              <button type="submit" className="btn btn-primary" disabled={isPending || !f.displayName.trim() || !dirty}>
                {isPending ? "Saving…" : "Simpan"}
              </button>
              <span className="small text-muted" role="status">{dirty ? "Perubahan belum disimpan" : "Semua perubahan tersimpan"}</span>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
