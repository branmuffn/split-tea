import type { createClient } from "@/lib/supabase/server";
import { everyRow } from "./every-row.ts";

type Db = Awaited<ReturnType<typeof createClient>>;

export const RECEIPT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
};
export const MAX_RECEIPT_BYTES = 4 * 1024 * 1024;

// What is wrong with this file, or null. Asked on the phone before sending too: the site turns a request of more than about
// 4.5 MB away unread, and then the form could only say "Something went wrong. Check if this was saved" (2027-01-02).
export function receiptError(file: { type: string; size: number }): string | null {
  if (!RECEIPT_TYPES[file.type]) return "Receipts must be a JPG, PNG, WebP, GIF, or PDF.";
  return file.size > MAX_RECEIPT_BYTES ? "Receipt is too large (4 MB max)." : null;
}

// Only a group's own photos are ever deleted with its expenses, whatever path an expense holds.
export const ownReceipt = (groupId: string, path: string | null | undefined): path is string => Boolean(path?.startsWith(`${groupId}/`));

// The photos are files beside the database: deleting a group takes only its rows along. Once the group is gone nobody may
// touch its photos anymore, so they go first (review 2026-12-31).
export async function deleteReceiptsOf(db: Db, groupId: string) {
  const rows = await everyRow((from, to) =>
    db.from("expenses").select("id, receipt_path").eq("group_id", groupId).not("receipt_path", "is", null).order("id").range(from, to));
  const paths = rows.map((r) => r.receipt_path).filter((p) => ownReceipt(groupId, p));
  for (let i = 0; i < paths.length; i += 100) await db.storage.from("receipts").remove(paths.slice(i, i + 100));
}
