"use client";

import DialogShell from "@/components/shared/DialogShell";

export const CALENDAR_SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["N", "C"], label: "Acara baru" },
  { keys: ["T"], label: "Lompat ke hari ini" },
  { keys: ["←", "→"], label: "Periode sebelumnya / berikutnya" },
  { keys: ["D"], label: "Tampilan hari" },
  { keys: ["W"], label: "Tampilan minggu" },
  { keys: ["M"], label: "Tampilan bulan" },
  { keys: ["Y"], label: "Tampilan tahun" },
  { keys: ["A"], label: "Tampilan jadwal" },
  { keys: ["X"], label: "Tampilan 4 hari" },
  { keys: ["/"], label: "Cari acara" },
  { keys: ["?"], label: "Tampilkan daftar ini" },
];

export default function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <DialogShell title="Pintasan keyboard" onClose={onClose} maxWidth={380}>
      <dl className="cal-keys mb-0">
        {CALENDAR_SHORTCUTS.map((s) => (
          <div key={s.label}>
            <dt>
              {s.keys.map((k) => (
                <kbd key={k}>{k}</kbd>
              ))}
            </dt>
            <dd>{s.label}</dd>
          </div>
        ))}
      </dl>
    </DialogShell>
  );
}
