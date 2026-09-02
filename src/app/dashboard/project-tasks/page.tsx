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
  const params = await searchParams;
  const projects = await getVisibleProjects(actor);
  const requestedProject = Number(params.project);
  const selectedProject =
    projects.find((item) => item.id === requestedProject) ??
    projects[0] ??
    null;
  const tasks = selectedProject
    ? await getProjectTasks(selectedProject.id)
    : [];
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
            ติดตามงาน เคส ผู้รับผิดชอบ สถานะ กำหนดเวลา และรูปภาพประกอบ
          </p>
        </div>
        <div className="counter">
          <strong>{tasks.length}</strong>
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
              initial={{
                projectId: selectedProject!.id,
                caseCode: "",
                workType: "feature",
                priority: "medium",
                assigneeId:
                  projectOptions.find((item) => item.id === selectedProject!.id)
                    ?.members[0]?.id ?? actor.id,
                status: "todo",
                startDate: "",
                dueDate: "",
                note: "",
                images: [],
              }}
            />
          </section>
          <section className="project-task-list-section">
            <div className="history-heading">
              <div>
                <p className="eyebrow">TASK LIST</p>
                <h2>{selectedProject!.name}</h2>
              </div>
              <form method="get">
                <select name="project" defaultValue={selectedProject!.id}>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                </select>
                <button className="button secondary" type="submit">
                  เลือกโปรเจกต์
                </button>
              </form>
            </div>
            <ProjectTaskDataTable
              tasks={tasks}
              currentUserId={actor.id}
              canEditAll={isWorkspaceUser(actor.username)}
            />
          </section>
        </>
      )}
    </main>
  );
}
