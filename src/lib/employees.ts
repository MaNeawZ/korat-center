import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
export type Employee = {
  id: string;
  position_name: string;
  first_name: string;
  last_name: string;
  nick_name: string | null;
  start_date: string;
  status: "active" | "resigned";
  created_at: string;
  updated_at: string;
};
const columns =
  "id,position_name,first_name,last_name,nick_name,start_date,status,created_at,updated_at";
export async function getEmployees() {
  const { data, error } = await getSupabaseAdmin()
    .from("app_employees")
    .select(columns)
    .order("status", { ascending: true })
    .order("first_name", { ascending: true });
  if (error) throw error;
  return data as Employee[];
}
export async function getEmployee(id: string) {
  const { data, error } = await getSupabaseAdmin()
    .from("app_employees")
    .select(columns)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as Employee | null;
}
