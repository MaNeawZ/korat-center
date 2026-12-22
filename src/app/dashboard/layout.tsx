import { logout } from "@/app/actions";
import { Nav } from "@/app/nav";
import { requireUser } from "@/lib/auth";
import { getAllowedPageKeys } from "@/lib/page-access";
import { Suspense } from "react";
import { TaskNotifications } from "@/app/task-notifications";
import { getUserAvatar } from "@/lib/users";

async function Avatar({ id, initial }: { id: number; initial: string }) {
  const image = await getUserAvatar(id);
  // The profile picture is already a data URL.
  // eslint-disable-next-line @next/next/no-img-element
  return image ? <img src={image} alt="" /> : <b>{initial}</b>;
}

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
        avatar={
          <Suspense fallback={<b>{user.name.charAt(0)}</b>}>
            <Avatar id={user.id} initial={user.name.charAt(0)} />
          </Suspense>
        }
        allowedPages={allowedPages}
        logout={logout}
      />
      <div className="app-content">
        {allowedPages.includes("project_tasks") && <TaskNotifications key={user.id} />}
        {children}
      </div>
    </div>
  );
}
