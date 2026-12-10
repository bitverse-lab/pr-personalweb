import Link from "next/link";
import { FiExternalLink } from "react-icons/fi";
import BasicsForm from "@/components/me/profile/BasicsForm";
import CvFilesSection from "@/components/me/profile/CvFilesSection";
import EducationSection from "@/components/me/profile/EducationSection";
import HighlightsSection from "@/components/me/profile/HighlightsSection";
import ExperienceSection from "@/components/me/profile/ExperienceSection";
import LinksSection from "@/components/me/profile/LinksSection";
import SkillsSection from "@/components/me/profile/SkillsSection";
import WorkoutsTabs from "@/components/me/health/workouts/WorkoutsTabs";
import MePageHeader from "@/components/me/MePageHeader";
import { listMyCvFiles } from "@/features/cv/actions";
import { getMyProfile } from "@/features/profile/actions";

export default async function ProfileSettingsPage() {
  const [data, cvFiles] = await Promise.all([getMyProfile(), listMyCvFiles()]);

  return (
    <div className="container-fluid py-4 px-4">
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
        <MePageHeader title="Profil & CV" description="Yang dilihat pengunjung di situs publik, halaman CV, dan file CV yang mereka unduh." backHref="/me/settings" backLabel="Kembali ke Pengaturan" />
        <div className="d-flex gap-2">
          <Link href="/cv" target="_blank" className="btn btn-outline-primary btn-sm d-inline-flex align-items-center gap-1">
            <FiExternalLink /> Lihat halaman CV
          </Link>
        </div>
      </div>
      <WorkoutsTabs
        bare
        tabs={[
          { key: "basics", label: "Dasar", content: <BasicsForm data={data} /> },
          { key: "cv-files", label: `File CV (${cvFiles.length})`, content: <CvFilesSection files={cvFiles} /> },
          { key: "highlights", label: `Sorotan (${data.highlights.length})`, content: <HighlightsSection items={data.highlights} /> },
          { key: "experience", label: `Pengalaman (${data.experiences.length})`, content: <ExperienceSection items={data.experiences} /> },
          { key: "education", label: `Pendidikan (${data.educations.length})`, content: <EducationSection items={data.educations} /> },
          { key: "skills", label: `Keahlian (${data.skills.length})`, content: <SkillsSection items={data.skills} /> },
          { key: "links", label: `Tautan (${data.links.length})`, content: <LinksSection items={data.links} /> },
        ]}
      />
    </div>
  );
}
