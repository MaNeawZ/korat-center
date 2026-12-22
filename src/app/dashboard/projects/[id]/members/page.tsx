import { PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Notification } from "@/app/notification";
import { updateProjectMembers } from "@/app/work-actions";
import { requireUser } from "@/lib/auth";
import { isWorkspaceUser } from "@/lib/access";
import { getUsers } from "@/lib/users";
import { getVisibleProjects } from "@/lib/work";
import { requirePageAccess } from "@/lib/page-access";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ success?: string; error?: string }>;
};
export const dynamic = "force-dynamic";

export default async function ProjectMembers({ params, searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "projects");
  if (!isWorkspaceUser(actor.username))
    redirect("/dashboard/projects?error=คุณไม่มีสิทธิ์จัดการสมาชิกโปรเจกต์");
  const projectId = Number((await params).id);
  if (!Number.isInteger(projectId)) notFound();
  const [projects, users, messages] = await Promise.all([
    getVisibleProjects(actor),
    getUsers(),
    searchParams,
  ]);
  const project = projects.find((item) => item.id === projectId);
  if (!project) notFound();
  const currentIds = new Set(
    project.app_project_members.map((member) => member.user_id),
  );

  return (
    <main className="shell narrow">
      <Notification {...messages} />
      <Link className="back" href="/dashboard/projects">
        ← กลับหน้าโปรเจกต์
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>TEAM</span>
          <div>
            <h1>จัดการสมาชิกโปรเจกต์</h1>
            <p>{project.name}</p>
          </div>
        </div>
        <form
          action={updateProjectMembers.bind(null, project.id)}
          className="project-members-form"
        >
          <div className="project-member-options">
            {users.map((user) => (
              <label key={user.id}>
                <input
                  type="checkbox"
                  name="member_ids"
                  value={user.id}
                  defaultChecked={currentIds.has(user.id)}
                />
                <span className="project-member-avatar">
                  {user.image_b64 ? (
                    <img src={user.image_b64} alt="" />
                  ) : (
                    user.name.charAt(0)
                  )}
                </span>
                <span>
                  <strong>{user.name}</strong>
                  <small>
                    @{user.username} · {user.role}
                  </small>
                </span>
              </label>
            ))}
          </div>
          <p className="form-help">
            สมาชิกที่ยังมีงานรับผิดชอบอยู่จะนำออกไม่ได้
            กรุณาเปลี่ยนผู้รับผิดชอบในหน้างานก่อน
          </p>
          <div className="form-actions">
            <Link className="button secondary" href="/dashboard/projects">
              ยกเลิก
            </Link>
            <PendingButton className="button primary">
              บันทึกสมาชิก
            </PendingButton>
          </div>
        </form>
      </section>
    </main>
  );
}
