import { and, eq, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { articles, educations, experiences, profiles, projects, tasks, weightEntries } from "@/db/schema";
import { healthProfileRepository } from "@/server/repositories/health-profile-repository";
import { DEMO_PREFIX } from "@/lib/demo";
import { isStorageConfigured } from "@/server/storage/client";

export interface SetupItem {
  key: string;
  label: string;
  hint: string;
  href: string;
  done: boolean;
}

const count = (rows: { n: number }[]) => rows[0]?.n ?? 0;

/** The owner's rows created by `pnpm db:seed` (demo-prefixed ids). */
export function demoRowsOf(table: typeof projects | typeof articles | typeof tasks, userId: string) {
  return and(eq(table.userId, userId), sql`${table.id}::text like ${`${DEMO_PREFIX}%`}`)!;
}

// Onboarding checklist for the Overview: what still needs doing before the site and workspace are fully useful.
export const setupService = {
  /** Demo data is loaded if any of these always-seeded tables holds a demo row. */
  async hasDemoData(userId: string): Promise<boolean> {
    // One round trip: the database is far away, and the Overview already has a dozen reads in flight.
    const [row] = await db
      .select({
        found: sql<boolean>`exists(${db.select({ one: sql`1` }).from(projects).where(demoRowsOf(projects, userId))})
          or exists(${db.select({ one: sql`1` }).from(articles).where(demoRowsOf(articles, userId))})
          or exists(${db.select({ one: sql`1` }).from(tasks).where(demoRowsOf(tasks, userId))})`,
      })
      .from(sql`(select 1) as one`);
    return !!row?.found;
  },

  async checklist(userId: string): Promise<SetupItem[]> {
    const n = (q: SQL) => sql<number>`(${q})::int`;
    const [profile, healthGoals, [counts]] = await Promise.all([
      db.query.profiles.findFirst({ where: eq(profiles.userId, userId) }),
      healthProfileRepository.find(userId),
      // All counts in one round trip rather than five.
      db
        .select({
          exp: n(sql`select count(*) from ${experiences} where ${eq(experiences.userId, userId)}`),
          edu: n(sql`select count(*) from ${educations} where ${eq(educations.userId, userId)}`),
          weight: n(sql`select count(*) from ${weightEntries} where ${eq(weightEntries.userId, userId)}`),
          projects: n(sql`select count(*) from ${projects} where ${and(eq(projects.userId, userId), eq(projects.status, "published"))}`),
          articles: n(sql`select count(*) from ${articles} where ${and(eq(articles.userId, userId), eq(articles.status, "published"))}`),
        })
        .from(sql`(select 1) as one`),
    ]);
    const exp = [{ n: counts.exp }];
    const edu = [{ n: counts.edu }];
    const weight = [{ n: counts.weight }];
    const publishedProjects = [{ n: counts.projects }];
    const publishedArticles = [{ n: counts.articles }];

    return [
      { key: "name", label: "Tambahkan nama dan headline", hint: "Menggantikan konten contoh template di setiap halaman publik.", href: "/me/settings/profile", done: !!profile?.displayName?.trim() },
      { key: "photo", label: "Unggah foto profil", hint: "Tampil di hero beranda; foto About bisa diatur terpisah.", href: "/me/settings/profile", done: !!profile?.photoMediaId },
      { key: "cv", label: "Tambahkan pengalaman kerja atau pendidikan", hint: "Halaman CV dan PDF dibuat dari data ini.", href: "/me/settings/profile", done: count(exp) + count(edu) > 0 },
      { key: "contact", label: "Tambahkan email publik dan tautan", hint: "Tampil di halaman Kontak, navbar, dan footer agar orang bisa menghubungimu.", href: "/me/settings/profile", done: !!profile?.publicEmail },
      { key: "storage", label: "Hubungkan penyimpanan file", hint: "Dibutuhkan untuk foto, gambar proyek, dan dokumen lamaran.", href: "/me/media", done: isStorageConfigured() },
      { key: "project", label: "Terbitkan proyek pertamamu", hint: "Portofolio adalah inti situs publik.", href: "/me/projects", done: count(publishedProjects) > 0 },
      { key: "article", label: "Terbitkan artikel pertamamu", hint: "Opsional, tapi bagus untuk menunjukkan cara berpikirmu.", href: "/me/articles", done: count(publishedArticles) > 0 },
      { key: "goals", label: "Atur target kesehatan", hint: "Membuka target kalori dan progres di halaman Kesehatan.", href: "/me/health/goals", done: !!healthGoals && (healthGoals.dailyCalories !== null || healthGoals.targetWeightKg !== null) },
      { key: "weight", label: "Catat berat pertamamu", hint: "Rata-rata mingguan dan bulanan muncul otomatis.", href: "/me/health/weight", done: count(weight) > 0 },
    ];
  },
};
