import { PendingButton } from "@/app/pending-button";
import { redirect } from "next/navigation";
import { Notification } from "@/app/notification";
import { savePagePermissions } from "@/app/permission-actions";
import { requireUser } from "@/lib/auth";
import { isWorkspaceUser } from "@/lib/access";
import { pageCatalog } from "@/lib/page-catalog";
import { getSupabaseAdmin } from "@/lib/supabase";
import { getUserOptions, roles } from "@/lib/users";

type Props = { searchParams: Promise<{ success?: string; error?: string }> };
export const dynamic = "force-dynamic";

export default async function Permissions({ searchParams }: Props) {
  const actor = await requireUser();
  if (!isWorkspaceUser(actor.username))
    redirect("/dashboard?error=เฉพาะเจ้าของระบบเท่านั้นที่กำหนดสิทธิ์ได้");
  const db = getSupabaseAdmin();
  const [users, messages, roleResult, userResult] = await Promise.all([
    getUserOptions(),
    searchParams,
    db.from("app_role_page_permissions").select("role,page_key,can_view"),
    db.from("app_user_page_permissions").select("user_id,page_key,can_view"),
  ]);
  const roleMap = new Map(
    (roleResult.data ?? []).map((row) => [
      `${row.role}:${row.page_key}`,
      row.can_view,
    ]),
  );
  const userMap = new Map(
    (userResult.data ?? []).map((row) => [
      `${row.user_id}:${row.page_key}`,
      row.can_view,
    ]),
  );
  return (
    <main className="shell">
      <Notification {...messages} />
      <header className="page-head">
        <p className="eyebrow">ACCESS MATRIX</p>
        <h1>กำหนดสิทธิ์การมองเห็นหน้า</h1>
        <p className="subtitle">
          กำหนดสิทธิ์หลักตาม Role และตั้งข้อยกเว้นให้ผู้ใช้รายคน
        </p>
      </header>
      <form action={savePagePermissions} className="permission-form">
        <section className="panel permission-panel">
          <div className="section-heading">
            <span>ROLE</span>
            <div>
              <h2>สิทธิ์ตาม Role</h2>
              <p>ติ๊กหน้าที่แต่ละ Role สามารถมองเห็นได้</p>
            </div>
          </div>
          <div className="permission-table-scroll">
            <table className="permission-table">
              <thead>
                <tr>
                  <th>หน้า</th>
                  {roles.map((role) => (
                    <th key={role}>{role}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {pageCatalog.map((page) => (
                  <tr key={page.key}>
                    <td>
                      <strong>{page.label}</strong>
                    </td>
                    {roles.map((role) => (
                      <td key={role}>
                        <input
                          type="checkbox"
                          name={`role:${role}:${page.key}`}
                          defaultChecked={
                            roleMap.get(`${role}:${page.key}`) ?? false
                          }
                          aria-label={`${role} เห็น ${page.label}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel permission-panel">
          <div className="section-heading">
            <span>USER</span>
            <div>
              <h2>ข้อยกเว้นราย User</h2>
              <p>“ตาม Role” จะใช้ค่าจากตารางด้านบน</p>
            </div>
          </div>
          <div className="permission-table-scroll">
            <table className="permission-table user-permission-table">
              <thead>
                <tr>
                  <th>ผู้ใช้</th>
                  {pageCatalog.map((page) => (
                    <th key={page.key}>{page.label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id}>
                    <td>
                      <strong>{user.name}</strong>
                      <small>@{user.username}</small>
                    </td>
                    {pageCatalog.map((page) => {
                      const override = userMap.get(`${user.id}:${page.key}`);
                      return (
                        <td key={page.key}>
                          <select
                            name={`user:${user.id}:${page.key}`}
                            defaultValue={
                              override === true
                                ? "allow"
                                : override === false
                                  ? "deny"
                                  : "inherit"
                            }
                            disabled={isWorkspaceUser(user.username)}
                          >
                            <option value="inherit">ตาม Role</option>
                            <option value="allow">อนุญาต</option>
                            <option value="deny">ไม่อนุญาต</option>
                          </select>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <div className="permission-save-bar">
          <span>MaNeawZ เป็นเจ้าของระบบและเห็นทุกหน้าเสมอ</span>
          <PendingButton className="button primary">
            บันทึกสิทธิ์
          </PendingButton>
        </div>
      </form>
    </main>
  );
}
