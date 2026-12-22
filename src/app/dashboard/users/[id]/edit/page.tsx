import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { DiscordUserIdField } from "@/app/discord-user-id-field";
import { notFound, redirect } from "next/navigation";
import { updateUser } from "@/app/actions";
import { ImagePicker } from "@/app/image-picker";
import { Notification } from "@/app/notification";
import { requireUser } from "@/lib/auth";
import { canManage, getUser } from "@/lib/users";
import { isWorkspaceUser } from "@/lib/access";
import { requirePageAccess } from "@/lib/page-access";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};
export const dynamic = "force-dynamic";
export default async function Edit({ params, searchParams }: Props) {
  const actor = await requireUser(),
    id = Number((await params).id),
    user = await getUser(id);
  await requirePageAccess(actor, "users");
  if (!user) notFound();
  if (!canManage(actor, user)) redirect("/dashboard?error=คุณไม่มีสิทธิ์");
  const { error } = await searchParams;
  return (
    <main className="shell narrow">
      <Notification error={error} />
      <Link className="back" href="/dashboard">
        ← กลับหน้าผู้ใช้งาน
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>EDIT</span>
          <div>
            <h1>แก้ไขผู้ใช้</h1>
            <p>@{user.username}</p>
          </div>
        </div>
        <form action={updateUser.bind(null, id)} className="stack-form">
          <label>
            ชื่อ
            <input name="name" required defaultValue={user.name} />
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
              defaultValue={user.username}
            />
          </label>
          <label>
            อีเมล
            <input
              name="email"
              type="email"
              required
              defaultValue={user.email}
            />
          </label>
          <label>
            รหัสผ่านใหม่ <span>(เว้นว่างเพื่อใช้รหัสเดิม)</span>
            <input name="password" type="password" minLength={8} />
          </label>
          {(actor.role === "superadmin" ||
            actor.role === "admin" ||
            isWorkspaceUser(actor.username)) && (
            <label>
              สิทธิ์
              <select name="role" defaultValue={user.role}>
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
          )}
          <DiscordUserIdField defaultValue={user.discord_user_id ?? ""} />
          <ImagePicker defaultValue={user.image_b64 ?? ""} />
          <div className="form-actions">
            <Link className="button secondary" href="/dashboard">
              ยกเลิก
            </Link>
            <PendingButton className="button primary">
              บันทึก
            </PendingButton>
          </div>
        </form>
      </section>
    </main>
  );
}
