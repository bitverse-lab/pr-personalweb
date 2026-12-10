export default function StorageSetupNotice() {
  return (
    <div className="alert alert-warning">
      <strong>Penyimpanan file belum diatur.</strong> Unggahan butuh dua nilai di <code>.env.local</code>, lalu restart dev server:
      <ol className="mb-0 mt-2 small">
        <li>
          <code>SUPABASE_URL</code> — dashboard Supabase → Project Settings → API → <em>Project URL</em>
        </li>
        <li>
          <code>SUPABASE_SERVICE_ROLE_KEY</code> — halaman yang sama → <em>service_role</em> key (rahasia). Jaga kerahasiaannya: jangan pernah dibagikan atau di-commit.
        </li>
      </ol>
    </div>
  );
}
