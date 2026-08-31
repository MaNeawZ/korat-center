import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { getAllowedPageKeys } from "@/lib/page-access";
import { pageCatalog } from "@/lib/page-catalog";
import { redirect } from "next/navigation";

type Props = { searchParams: Promise<{ error?: string }> };

export const dynamic = "force-dynamic";

export default async function NoAccess({ searchParams }: Props) {
  const user = await requireUser();
  const allowed = await getAllowedPageKeys(user);
  const first = pageCatalog.find((page) => allowed.includes(page.key));
  if (first) redirect(first.href);

  return (
    <main className="shell narrow">
      <Notification {...await searchParams} />
      <section className="panel empty-state">
        <b>บัญชีนี้ยังไม่มีสิทธิ์เข้าถึงหน้าใด</b>
        <p>กรุณาติดต่อเจ้าของระบบเพื่อกำหนดสิทธิ์ให้ Role หรือ User นี้</p>
      </section>
    </main>
  );
}
