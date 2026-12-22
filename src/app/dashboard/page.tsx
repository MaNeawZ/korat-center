import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { DiscordUserIdField } from "@/app/discord-user-id-field";
import { createUser, deleteUser } from "@/app/actions";
import { DeleteButton } from "@/app/delete-button";
import { ImagePicker } from "@/app/image-picker";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { canManage, getUserPage } from "@/lib/users";
import { pageRange } from "@/lib/page-range";
import { PageLinks } from "@/app/page-links";
import { isWorkspaceUser } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
type Props = { searchParams: Promise<{ success?: string; error?: string; page?: string }> };
export const dynamic = "force-dynamic";
export default async function Dashboard({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "users");
  const params = await searchParams;
  const canAdminUsers =
    isWorkspaceUser(actor.username) ||
    actor.role === "superadmin" ||
    actor.role === "admin";
  const { page, size, from, to } = pageRange(params.page, 12);
  const { users, count } = await getUserPage(from, to, canAdminUsers ? undefined : actor.id);
  return (
    <main className="shell">
      <Notification success={params.success} error={params.error} />
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">ACCESS CONTROL</p>
          <h1>ผู้ใช้งาน</h1>
          <p className="subtitle">จัดการบัญชีและสิทธิ์ตามขอบเขตของคุณ</p>
        </div>
        <div className="counter">
          <strong>{count}</strong>
          <span>บัญชีที่มองเห็น</span>
        </div>
      </header>
      {canAdminUsers && (
        <section className="panel dark-panel">
          <div className="section-heading">
            <span>NEW</span>
            <div>
              <h2>เพิ่มผู้ใช้ใหม่</h2>
              <p>กำหนดข้อมูล รูปภาพ และระดับสิทธิ์</p>
            </div>
          </div>
          <form action={createUser} className="user-form">
            <label>
              ชื่อ
              <input name="name" required maxLength={100} />
            </label>
            <label>
              ชื่อผู้ใช้
              <input
                name="username"
                required
                minLength={3}
                maxLength={50}
                pattern="[A-Za-z0-9._-]+"
                autoCapitalize="none"
              />
            </label>
            <label>
              อีเมล
              <input name="email" type="email" required />
            </label>
            <label>
              รหัสผ่าน
              <input name="password" type="password" required minLength={8} />
            </label>
            <label>
              สิทธิ์
              <select name="role" defaultValue="normal">
                <option value="normal">Normal</option>
                <option value="admin">Admin</option>
                {(actor.role === "superadmin" ||
                  isWorkspaceUser(actor.username)) && (
                  <>
                    <option value="hr">HR</option>
                    <option value="center_head">หัวหน้าศูนย์</option>
                    <option value="superadmin">Superadmin</option>
                  </>
                )}
              </select>
            </label>
            <DiscordUserIdField />
            <ImagePicker />
            <PendingButton className="button primary" pendingLabel="กำลังเพิ่มผู้ใช้…">
              + เพิ่มผู้ใช้
            </PendingButton>
          </form>
        </section>
      )}
      <section className="panel" id="users">
        <div className="section-heading">
          <span>LIST</span>
          <div>
            <h2>{canAdminUsers ? "รายชื่อผู้ใช้" : "โปรไฟล์ของฉัน"}</h2>
            <p>ข้อมูลล่าสุดจาก Supabase</p>
          </div>
        </div>
        <div className="user-grid">
          {users.map((user) => (
            <article className="user-card" key={user.id}>
              {user.image_b64 ? (
                <img
                  className="profile-image"
                  src={user.image_b64}
                  alt={`รูปของ ${user.name}`}
                />
              ) : (
                <div className="profile-image fallback">{user.name[0]}</div>
              )}
              <div className="card-info">
                <span className={`role role-${user.role}`}>{user.role}</span>
                <h3>{user.name}</h3>
                <p>@{user.username}</p>
                <p>{user.email}</p>
              </div>
              <div className="actions">
                {canManage(actor, user) && (
                  <Link
                    className="button secondary"
                    href={`/dashboard/users/${user.id}/edit`}
                  >
                    แก้ไข
                  </Link>
                )}
                {actor.id !== user.id && canManage(actor, user) && (
                  <DeleteButton action={deleteUser.bind(null, user.id)} />
                )}
              </div>
            </article>
          ))}
        </div>
        <PageLinks page={page} size={size} count={count} anchor="users" />
      </section>
    </main>
  );
}
