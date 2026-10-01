import "server-only";

import { getSupabaseAdmin } from "@/lib/supabase";
import type { BlackRoomRecord } from "@/lib/black-room";

export async function getBlackRoomRecords() {
  const { data, error } = await getSupabaseAdmin().from("app_black_room_records")
    .select("*").order("meeting_date", { ascending: false })
    .order("meeting_time", { ascending: false }).order("created_at", { ascending: false });
  return { records: (data ?? []) as BlackRoomRecord[], available: !error };
}
