import { FiFrown, FiMeh, FiSmile, FiSun, FiCloudRain } from "react-icons/fi";

export const MOODS = [
  { value: 1, label: "Buruk sekali", Icon: FiCloudRain },
  { value: 2, label: "Buruk", Icon: FiFrown },
  { value: 3, label: "Biasa", Icon: FiMeh },
  { value: 4, label: "Baik", Icon: FiSmile },
  { value: 5, label: "Hebat", Icon: FiSun },
] as const;

export const moodLabel = (value: number | null) => MOODS.find((m) => m.value === value)?.label ?? null;

// Sequential blue ramp (light → dark): mood is ordered, so lightness carries the order.
// Every use is paired with an icon and a text label, never colour alone.
export const MOOD_COLOR: Record<number, string> = {
  1: "#c5d9f3",
  2: "#8db6e8",
  3: "#5a95dc",
  4: "#2a78d6",
  5: "#1c56a0",
};

export const PROMPTS = [
  "Satu hal apa yang berjalan baik hari ini, dan kenapa?",
  "Apa yang paling menyita pikiranmu sekarang?",
  "Ceritakan satu momen hari ini yang ingin kamu ingat.",
  "Apa yang kamu pelajari minggu ini yang mengejutkanmu?",
  "Kepada siapa kamu bersyukur hari ini, dan apa yang ingin kamu katakan pada mereka?",
  "Kemenangan kecil apa yang belum kamu hargai?",
  "Apa yang akan membuat besok jadi hari yang baik?",
  "Apa yang sedang kamu hindari, dan apa langkah terkecil untuk menghadapinya?",
  "Bagaimana kondisi tubuhmu hari ini? Apa yang dibutuhkannya?",
  "Apa yang kamu lakukan hari ini yang akan disyukuri dirimu di masa depan?",
  "Tulis tentang keputusan yang sedang kamu timbang. Apa harga dari tiap pilihan?",
  "Apa yang menguras energimu hari ini? Apa yang memulihkannya?",
  "Apa yang sedang kamu nantikan?",
  "Apa yang akan kamu lakukan minggu ini jika tidak takut gagal?",
  "Gambarkan hari biasa yang ideal setahun dari sekarang.",
  "Hal apa yang baru-baru ini membuatmu berubah pikiran?",
  "Untuk apa kamu menghabiskan waktu hari ini yang ternyata tidak penting?",
  "Tulis surat untuk dirimu lima tahun lalu.",
  "Apa yang membuatmu tertawa belakangan ini?",
  "Kebiasaan mana yang paling membantumu sekarang?",
  "Masalah apa yang baru kamu selesaikan, dan bagaimana caranya?",
  "Apa yang akan kamu katakan pada teman yang berada di situasimu?",
  "Apa tiga hal yang bisa kamu kendalikan minggu ini?",
  "Percakapan apa yang sedang kamu latih di kepala?",
  "Apa yang kamu banggakan tapi belum disadari orang lain?",
  "Ke mana perhatianmu pergi hari ini? Ke mana seharusnya?",
  "Satu hal apa yang ingin kamu lepaskan?",
  "Apa yang kamu sadari hari ini yang biasanya terlewat?",
  "Apa langkah kariermu berikutnya, dan apa yang menghalanginya?",
  "Bagaimana kabarmu yang sebenarnya?",
];

export function promptForDate(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const dayOfYear = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
  return dayOfYear % PROMPTS.length;
}
