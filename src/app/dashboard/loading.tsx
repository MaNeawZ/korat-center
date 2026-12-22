"use client";

import { usePathname } from "next/navigation";
import { items } from "@/app/nav";

export default function Loading() {
  const pathname = usePathname();
  const title = items.find((item) => item.href === pathname)?.label;
  return (
    <main className="shell">
      {title && <h1>{title}</h1>}
      <div className="route-loading" role="status">
        <span className="busy-spinner" aria-hidden="true" />กำลังโหลดข้อมูล…
      </div>
      <div className="panel route-placeholder" aria-hidden="true">
        <div /><div /><div /><div /><div />
      </div>
    </main>
  );
}
