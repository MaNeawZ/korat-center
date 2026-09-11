import { logout } from "@/app/actions";
import { Nav } from "@/app/nav";
import { requireUser } from "@/lib/auth";
import { getAllowedPageKeys } from "@/lib/page-access";
import { Suspense } from "react";
import { TaskNotifications } from "@/app/task-notifications";
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const allowedPages = await getAllowedPageKeys(user);
  return (
    <div className="app-shell">
      <Nav
        name={user.name}
        username={user.username}
        role={user.role}
        image={user.image_b64}
        allowedPages={allowedPages}
        logout={logout}
      />
      <div className="app-content">
        {allowedPages.includes("project_tasks") && (
          <Suspense fallback={null}>
            <TaskNotifications key={user.id} />
          </Suspense>
        )}
        {children}
      </div>
    </div>
  );
}
