import "server-only";

import { z } from "zod";
import { getSupabaseAdmin } from "@/lib/supabase";

export const leaveRecordHeaders = [
  "id",
  "employee_id",
  "reference",
  "attendance_date",
  "start_date",
  "end_date",
  "start_time",
  "end_time",
  "count_leave",
  "leave_type_code",
  "leave_type_name",
  "description",
  "created_at",
  "updated_at",
] as const;

const rowSchema = z.object({
  id: z.coerce.number().int().positive(),
  employee_id: z.string().trim().min(1).max(50),
  reference: z.string().trim().min(1).max(100),
  attendance_date: z.iso.date(),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  start_time: z.string().trim().max(20),
  end_time: z.string().trim().max(20),
  count_leave: z.coerce.number().min(0).max(999999.99),
  leave_type_code: z.string().trim().min(1).max(50),
  leave_type_name: z.string().trim().min(1).max(255),
  description: z.string().max(20000),
  created_at: z.string().trim().max(50),
  updated_at: z.string().trim().max(50),
});

function* parseCsv(text: string): Generator<string[], void> {
  let row: string[] = [];
  let field = "";
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') quoted = false;
      else field += character;
    } else if (character === '"') quoted = true;
    else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      yield row;
      row = [];
      field = "";
    } else field += character;
  }

  if (field || row.length) {
    row.push(field.replace(/\r$/, ""));
    yield row;
  }
}

export function prepareLeaveRecords(csv: string, importedBy: number) {
  const rows = parseCsv(csv.replace(/^\uFEFF/, ""));
  const headers = rows.next().value?.map((value) => value.trim()) ?? [];
  const missingHeaders = leaveRecordHeaders.filter(
    (header) => !headers.includes(header),
  );
  if (missingHeaders.length)
    throw new Error(`CSV ไม่มีคอลัมน์: ${missingHeaders.join(", ")}`);
  const columns = leaveRecordHeaders.map((name) => ({ name, index: headers.lastIndexOf(name) }));

  const unique = new Map<string, Record<string, unknown>>();
  let invalid = 0;
  let duplicatesInFile = 0;

  for (const values of rows) {
    if (!values.some((value) => value.trim())) continue;
    const raw: Record<string, string> = {};
    for (const { name, index } of columns) raw[name] = values[index] ?? "";
    const parsed = rowSchema.safeParse(raw);
    if (!parsed.success) {
      invalid += 1;
      continue;
    }
    if (unique.has(parsed.data.reference)) {
      duplicatesInFile += 1;
      continue;
    }
    unique.set(parsed.data.reference, {
      source_id: parsed.data.id,
      employee_id: parsed.data.employee_id,
      reference: parsed.data.reference,
      attendance_date: parsed.data.attendance_date,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date,
      start_time: parsed.data.start_time || null,
      end_time: parsed.data.end_time || null,
      count_leave: parsed.data.count_leave,
      leave_type_code: parsed.data.leave_type_code,
      leave_type_name: parsed.data.leave_type_name,
      description: parsed.data.description || null,
      source_created_at: parsed.data.created_at || null,
      source_updated_at: parsed.data.updated_at || null,
      imported_by: importedBy,
    });
  }

  return { records: [...unique.values()], invalid, duplicatesInFile };
}

export async function importLeaveRecords(records: Record<string, unknown>[]) {
  const batchSize = 500;
  const db = getSupabaseAdmin();
  let inserted = 0;
  // Bound concurrent uploads and finish all in-flight writes before reporting a failure.
  for (let start = 0; start < records.length; start += batchSize * 3) {
    const requests = [];
    for (let offset = start; offset < Math.min(start + batchSize * 3, records.length); offset += batchSize) {
      requests.push(db.from("app_leave_records")
        .upsert(records.slice(offset, offset + batchSize), {
          onConflict: "reference", ignoreDuplicates: true, count: "exact",
        }));
    }
    const results = await Promise.allSettled(requests);
    for (const result of results) {
      if (result.status === "rejected") throw result.reason;
      const { count, error } = result.value;
      if (error) throw error;
      if (count === null) throw new Error("IMPORT_COUNT_UNAVAILABLE");
      inserted += count;
    }
  }
  return inserted;
}

export async function getLeaveRecordCount() {
  const { count, error } = await getSupabaseAdmin()
    .from("app_leave_records")
    .select("id", { count: "exact", head: true });
  if (error) throw error;
  return count ?? 0;
}

export async function getLatestLeaveRecordImport() {
  const { data, error } = await getSupabaseAdmin()
    .from("app_leave_records")
    .select("imported_at")
    .order("imported_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.imported_at ?? null;
}
