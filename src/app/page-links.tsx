"use client";

import Link, { useLinkStatus } from "next/link";

function PageLabel({ label }: { label: string }) {
  const { pending } = useLinkStatus();
  return pending ? <span role="status"><i className="busy-spinner" /> กำลังโหลด…</span> : label;
}

export function PageLinks({ page, count, size, anchor }: {
  page: number; count: number; size: number; anchor: string;
}) {
  const pages = Math.max(1, Math.ceil(count / size));
  if (pages === 1 && page === 1) return null;
  return (
    <nav className="table-pagination" aria-label="เปลี่ยนหน้ารายการ">
      <span>{count.toLocaleString("th-TH")} รายการ</span>
      <div>
        {page > 1 && <Link href={`?page=${Math.min(page - 1, pages)}#${anchor}`}><PageLabel label="← ก่อนหน้า" /></Link>}
        <span>{page > pages ? "ไม่พบรายการ" : `หน้า ${page} / ${pages}`}</span>
        {page < pages && <Link href={`?page=${page + 1}#${anchor}`}><PageLabel label="ถัดไป →" /></Link>}
      </div>
    </nav>
  );
}
