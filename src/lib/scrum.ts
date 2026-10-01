import { z } from "zod";
import { isWorkspaceUser } from "@/lib/access";
import type { AuthUser } from "@/lib/users";

export function canLeadScrum(user: Pick<AuthUser, "username" | "role">) {
  return isWorkspaceUser(user.username) || ["superadmin", "admin", "center_head"].includes(user.role);
}
export function canViewAllScrumProjects(user: Pick<AuthUser, "username" | "role">) {
  return isWorkspaceUser(user.username) || ["superadmin", "admin"].includes(user.role);
}
export const scrumSchema = z.object({
  project_id: z.coerce.number().int().positive(),
  user_id: z.coerce.number().int().positive(),
  scrum_date: z.iso.date("วันที่ Scrum ไม่ถูกต้อง"),
  completed: z.string().trim().min(1, "กรุณาระบุงานที่ทำไปแล้ว").max(10000),
  planned: z.string().trim().min(1, "กรุณาระบุงานที่จะทำต่อ").max(10000),
  blockers: z.string().trim().max(10000),
  discussion_note: z.string().trim().max(10000),
});
export type ScrumInput = z.infer<typeof scrumSchema>;
export type ScrumRecord = ScrumInput & {
  id: string; member_name: string; revision: string;
  created_by: number | null; updated_by: number | null; created_at: string; updated_at: string;
};
export type ScrumMember = { id: number; name: string };
export type ScrumSaveResult = { success: boolean; message: string };

export function buildScrumBoard(members: ScrumMember[], records: ScrumRecord[]) {
  const memberIds = new Set(members.map((member) => member.id));
  const byMember = new Map(records.map((record) => [record.user_id, record]));
  const current = members.map((member) => ({ ...member, current: true, record: byMember.get(member.id) }));
  const former = records.filter((record) => !memberIds.has(record.user_id))
    .map((record) => ({ id: record.user_id, name: record.member_name, current: false, record }));
  return [...current, ...former];
}
