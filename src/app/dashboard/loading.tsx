export default function Loading() {
  return (
    <main className="shell">
      <div className="route-loading" role="status">
        <span className="busy-spinner" aria-hidden="true" />กำลังโหลดข้อมูล…
      </div>
      <div className="panel route-placeholder" aria-hidden="true" />
    </main>
  );
}
