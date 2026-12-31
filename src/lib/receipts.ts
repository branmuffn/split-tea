import type { createClient } from "@/lib/supabase/server";
import { everyRow } from "./every-row.ts";

type Db = Awaited<ReturnType<typeof createClient>>;

// The photos are files beside the database: deleting a group takes only its rows along. Once the group is gone nobody may
// touch its photos anymore, so they go first (review 2026-12-31).
export async function deleteReceiptsOf(db: Db, groupId: string) {
  const rows = await everyRow((from, to) =>
    db.from("expenses").select("id, receipt_path").eq("group_id", groupId).not("receipt_path", "is", null).order("id").range(from, to));
  const paths = rows.flatMap((r) => (r.receipt_path ? [r.receipt_path] : []));
  for (let i = 0; i < paths.length; i += 100) await db.storage.from("receipts").remove(paths.slice(i, i + 100));
}
