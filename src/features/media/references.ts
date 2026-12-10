export interface MediaReferences {
  articles: number;
  journal: number;
  profile: number;
  applications: number;
  projects: number;
  cv: number;
}

export function mediaReferenceLabels(refs: MediaReferences): string[] {
  const labels: string[] = [];
  if (refs.articles) labels.push(`${refs.articles} artikel`);
  if (refs.journal) labels.push(`${refs.journal} catatan jurnal`);
  if (refs.projects) labels.push(`${refs.projects} proyek`);
  if (refs.profile) labels.push("foto profilmu");
  if (refs.cv) labels.push(`file CV kamu (Profil & CV)`);
  if (refs.applications) labels.push(`${refs.applications} lamaran`);
  return labels;
}
