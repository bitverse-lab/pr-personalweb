import Link from "next/link";
import { FiArrowRight } from "react-icons/fi";
import MePageHeader from "@/components/me/MePageHeader";

const tiles = [
  { href: "/me/settings/profile", title: "Profil", description: "Nama publik, bio, dan fotomu." },
  { href: "/me/settings/account", title: "Akun", description: "Pengaturan masuk dan keamanan." },
  { href: "/me/settings/data", title: "Data", description: "Ekspor atau kelola datamu." },
];

export default function SettingsPage() {
  return (
    <div className="container-fluid py-4 px-4">
      <MePageHeader title="Pengaturan" />
      <div className="row row-cols-1 row-cols-md-2 g-4">
        {tiles.map((tile) => (
          <div className="col" key={tile.href}>
            <Link href={tile.href} className="text-decoration-none">
              <div className="card rounded shadow-sm h-100">
                <div className="card-body d-flex align-items-center justify-content-between">
                  <div>
                    <h6 className="mb-1 text-dark">{tile.title}</h6>
                    <p className="text-muted small mb-0">{tile.description}</p>
                  </div>
                  <FiArrowRight className="text-primary" />
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
