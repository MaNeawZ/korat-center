import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canAccessHr } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
import { getSeatingData } from "@/lib/seating-data";
import { SeatingPlan } from "./seating-plan";
import "./seating.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "ผังที่นั่ง | TeamSpace" };

export default async function SeatingPage() {
  const user = await requireUser();
  await requirePageAccess(user, "seating");
  let data;
  try {
    data = await getSeatingData();
  } catch {
    return (
      <main className="shell">
        <header className="dashboard-hero">
          <div>
            <p className="eyebrow">SEATING PLAN</p>
            <h1>ผังที่นั่ง</h1>
          </div>
        </header>
        <section className="seating-empty" role="alert">
          <h2>ยังโหลดผังที่นั่งไม่ได้</h2>
          <p>กรุณาลองใหม่อีกครั้ง หากยังใช้งานไม่ได้ให้ติดต่อผู้ดูแลระบบ</p>
          <Link className="button" href="/dashboard/seating">
            ลองอีกครั้ง
          </Link>
        </section>
      </main>
    );
  }
  return (
    <main className="shell seating-shell">
      <SeatingPlan {...data} canEdit={canAccessHr(user.role, user.username)} />
    </main>
  );
}
