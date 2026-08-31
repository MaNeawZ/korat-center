import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
export type EmployeeResignation = {
  id: number;
  center_name: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  nickname: string | null;
  tenure_months: number;
  department: "Dev" | "BA" | "UX" | "UI" | "DevOp" | "Tester";
  responsibility: string;
  jv_name: string;
  resignation_reason: string;
  last_working_date: string;
  reported_by: number;
  created_at: string;
  app_users: { name: string } | null;
};
export async function getResignations() {
  const { data, error } = await getSupabaseAdmin()
    .from("app_employee_resignations")
    .select("*,app_users(name)")
    .order("last_working_date", { ascending: false });
  if (error) throw error;
  return data as EmployeeResignation[];
}
export async function getResignation(id: number) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_employee_resignations")
    .select("*,app_users(name)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as EmployeeResignation | null;
}
