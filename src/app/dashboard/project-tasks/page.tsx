import { FilterForm, PendingButton } from "@/app/pending-button";
import Link from "next/link";
import { Suspense, type ComponentProps } from "react";
import { Notification } from "@/app/notification";
import { ProjectTaskDataTable } from "@/app/project-task-data-table";
import { ProjectTaskForm } from "@/app/project-task-form";
import { createProjectTask } from "@/app/project-task-actions";
import { requireUser } from "@/lib/auth";
import { getProjectTasks } from "@/lib/project-tasks";
import { getVisibleProjects } from "@/lib/work";
import { requirePageAccess } from "@/lib/page-access";
import { isWorkspaceUser } from "@/lib/access";

type Props = {
  searchParams: Promise<{
    project?: string;
    success?: string;
    error?: string;
  }>;
};
export const dynamic = "force-dynamic";

export default async function ProjectTasks({ searchParams }: Props) {
  const actor = await requireUser();
  await requirePageAccess(actor, "project_tasks");
  const [params, projects] = await Promise.all([searchParams, getVisibleProjects(actor)]);
  const requestedProject = Number(params.project);
  const selectedProject =
    projects.find((item) => item.id === requestedProject) ??
    projects[0] ??
    null;
  const tasks = selectedProject ? getProjectTasks(selectedProject.id) : Promise.resolve([]);
  const projectOptions = projects.map((project) => ({
    id: project.id,
    name: project.name,
    members: project.app_project_members.map((member) => ({
      id: member.user_id,
      name: member.app_users?.name ?? `#${member.user_id}`,
    })),
  }));

  return (
    <main className="shell">
      <Notification success={params.success} error={params.error} />
      <header className="dashboard-hero">
        <div>
          <p className="eyebrow">PROJECT TASK TRACKER</p>
          <h1>งานในโปรเจกต์</h1>
          <p className="subtitle">
            ติดตามงาน เคส ผู้รับผิดชอบ สถานะ และเปิดรายละเอียดจาก Discord
          </p>
          {isWorkspaceUser(actor.username) && (
            <Link className="table-edit-link" href="/dashboard/discord">จัดการแจ้งเตือน Discord</Link>
          )}
        </div>
        <div className="counter">
          <strong><Suspense key={selectedProject?.id} fallback="…"><TaskCount tasks={tasks} /></Suspense></strong>
          <span>งานในโปรเจกต์</span>
        </div>
      </header>
      {!projects.length ? (
        <section className="panel empty-state">
          <b>ยังไม่มีโปรเจกต์ที่คุณเป็นสมาชิก</b>
          <p>ให้เจ้าของระบบเพิ่มคุณเข้าโปรเจกต์ก่อนเริ่มกรอกงาน</p>
        </section>
      ) : (
        <>
          <section className="panel dark-panel">
            <div className="section-heading">
              <span>NEW</span>
              <div>
                <h2>เพิ่มงาน / เคส</h2>
                <p>เลือกโปรเจกต์และกรอกรายละเอียดงาน</p>
              </div>
            </div>
            <ProjectTaskForm
              projects={projectOptions}
              action={createProjectTask}
            />
          </section>
          <section className="project-task-list-section">
            <div className="history-heading">
              <div>
                <p className="eyebrow">TASK LIST</p>
                <h2>{selectedProject!.name}</h2>
              </div>
              <FilterForm>
                <select name="project" defaultValue={selectedProject!.id}>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
                <PendingButton className="button secondary" pendingLabel="กำลังโหลด…">
                  เลือกโปรเจกต์
                </PendingButton>
              </FilterForm>
            </div>
            <Suspense key={selectedProject!.id} fallback={<div className="panel route-placeholder" role="status">กำลังโหลดงาน…</div>}>
              <TaskTable
                tasks={tasks}
                currentUserId={actor.id}
                canEditAll={isWorkspaceUser(actor.username)}
                projects={projectOptions}
              />
            </Suspense>
          </section>
        </>
      )}
    </main>
  );
}

type Tasks = { tasks: ReturnType<typeof getProjectTasks> };

async function TaskCount({ tasks }: Tasks) {
  return (await tasks).length;
}

async function TaskTable({ tasks, ...props }: Tasks & Omit<ComponentProps<typeof ProjectTaskDataTable>, "tasks">) {
  return <ProjectTaskDataTable {...props} tasks={await tasks} />;
}
