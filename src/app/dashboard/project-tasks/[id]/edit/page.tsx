import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Notification } from "@/app/notification";
import { ProjectTaskForm } from "@/app/project-task-form";
import { updateProjectTask } from "@/app/project-task-actions";
import { requireUser } from "@/lib/auth";
import {
  canAccessProject,
  canEditProjectTask,
  getProjectTask,
} from "@/lib/project-tasks";
import { getVisibleProjects } from "@/lib/work";
import { requirePageAccess } from "@/lib/page-access";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
};
export const dynamic = "force-dynamic";

export default async function EditProjectTask({ params, searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "project_tasks");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const task = await getProjectTask(id);
  if (!task) notFound();
  if (
    !canEditProjectTask(actor, task) ||
    !(await canAccessProject(actor, task.project_id))
  )
    redirect("/dashboard/project-tasks?error=คุณไม่มีสิทธิ์แก้ไขงานนี้");
  const projects = await getVisibleProjects(actor);
  const projectOptions = projects.map((project) => ({
    id: project.id,
    name: project.name,
    members: project.app_project_members.map((member) => ({
      id: member.user_id,
      name: member.app_users?.name ?? `#${member.user_id}`,
    })),
  }));
  const { error } = await searchParams;
  return (
    <main className="shell narrow">
      <Notification error={error} />
      <Link
        className="back"
        href={`/dashboard/project-tasks?project=${task.project_id}`}
      >
        ← กลับหน้ารายการงาน
      </Link>
      <section className="panel edit-panel">
        <div className="section-heading">
          <span>EDIT</span>
          <div>
            <h1>แก้ไขงาน / เคส</h1>
            <p>{task.case_code}</p>
          </div>
        </div>
        <ProjectTaskForm
          projects={projectOptions}
          action={updateProjectTask.bind(null, task.id)}
          submitLabel="บันทึกการแก้ไข"
          initial={{
            projectId: task.project_id,
            caseCode: task.case_code,
            workType: task.work_type,
            priority: task.priority,
            assigneeIds: task.assignees.map((assignee) => assignee.user_id),
            status: task.status,
            startDate: task.start_date ?? "",
            dueDate: task.due_date ?? "",
            note: task.note ?? "",
            additionalDetails: task.additional_details ?? "",
          }}
        />
      </section>
    </main>
  );
}
