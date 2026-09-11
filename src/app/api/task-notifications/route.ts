import { getSession } from "@/lib/auth";
import { hasPageAccess } from "@/lib/page-access";
import { getAssignedTaskNotifications } from "@/lib/project-tasks";

export const dynamic = "force-dynamic";

export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  try {
    const user = await getSession();
    if (!user) return Response.json({ tasks: [] }, { status: 401, headers });
    if (!(await hasPageAccess(user, "project_tasks"))) {
      return Response.json({ tasks: [] }, { status: 403, headers });
    }
    const tasks = await getAssignedTaskNotifications(user);
    return Response.json({ tasks }, { headers });
  } catch (error) {
    console.error("Failed to load task notifications", error);
    return Response.json(
      { error: "โหลดแจ้งเตือนไม่สำเร็จ กรุณาลองอีกครั้ง" },
      { status: 500, headers },
    );
  }
}
