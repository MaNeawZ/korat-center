import "server-only";
import { getSupabaseAdmin } from "@/lib/supabase";
import type {
  SeatAssignment,
  SeatingEmployee,
  SeatingZone,
} from "@/lib/seating";

export async function getSeatingData() {
  const db = getSupabaseAdmin();
  const [zones, assignments, employees] = await Promise.all([
    db
      .from("app_seating_zones")
      .select("id,name,seat_count,revision")
      .order("id"),
    db
      .from("app_seat_assignments")
      .select("zone_id,seat_number,occupant_name,employee_id,note,revision")
      .order("zone_id")
      .order("seat_number")
      .limit(600),
    db
      .from("app_employees")
      .select("id,first_name,last_name,nick_name")
      .eq("status", "active")
      .order("first_name"),
  ]);
  if (zones.error || assignments.error || employees.error) {
    throw new Error("Unable to load seating data");
  }
  if (zones.data.length !== 3)
    throw new Error("Seating zones are not configured");
  return {
    zones: zones.data as SeatingZone[],
    assignments: assignments.data as SeatAssignment[],
    employees: employees.data as SeatingEmployee[],
  };
}
