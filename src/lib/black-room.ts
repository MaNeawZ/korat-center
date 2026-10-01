import { z } from "zod";

export const meetingKindLabels = { inquiry: "สอบถาม", warning: "เตือน", follow_up: "ติดตามผล" };
export const meetingStatusLabels = { open: "รอติดตาม", resolved: "สรุปแล้ว" };
export const blackRoomSchema = z.object({
  employee_id: z.string().trim().min(1, "กรุณาเลือกพนักงาน").max(100),
  meeting_date: z.iso.date("วันที่พูดคุยไม่ถูกต้อง"),
  meeting_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "เวลาพูดคุยไม่ถูกต้อง"),
  kind: z.enum(["inquiry", "warning", "follow_up"]),
  topic: z.string().trim().min(1, "กรุณาระบุเรื่องที่พูดคุย").max(200),
  conducted_by: z.string().trim().min(1, "กรุณาระบุผู้พูดคุย").max(150),
  details: z.string().trim().min(1, "กรุณาระบุรายละเอียด").max(20000),
  employee_response: z.string().trim().max(20000),
  agreement: z.string().trim().max(20000),
  follow_up_date: z.union([z.literal(""), z.iso.date()]),
  status: z.enum(["open", "resolved"]),
}).refine((value) => !value.follow_up_date || value.follow_up_date >= value.meeting_date, {
  message: "วันติดตามผลต้องไม่ก่อนวันพูดคุย", path: ["follow_up_date"],
});

export type BlackRoomInput = z.infer<typeof blackRoomSchema>;
export type BlackRoomRecord = Omit<BlackRoomInput, "employee_id" | "follow_up_date"> & {
  id: string; revision: string; employee_id: string | null; follow_up_date: string | null;
  employee_code: string; employee_name: string; employee_position: string;
  created_by: number | null; updated_by: number | null; created_at: string; updated_at: string;
};
export type BlackRoomSaveResult = { success: boolean; message: string };
