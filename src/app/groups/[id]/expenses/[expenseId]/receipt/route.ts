import { createClient } from "@/lib/supabase/server";

// Opens a receipt with a link made this moment: the one in the page runs out after 10 minutes (review 2026-12-31).
// The database only shows the expense to members, everyone else gets "not found".
export async function GET(_request: Request, { params }: RouteContext<"/groups/[id]/expenses/[expenseId]/receipt">) {
  const { id, expenseId } = await params;
  const supabase = await createClient();
  const { data } = await supabase.from("expenses").select("receipt_path").eq("id", expenseId).eq("group_id", id).maybeSingle();
  const link = data?.receipt_path ? (await supabase.storage.from("receipts").createSignedUrl(data.receipt_path, 60)).data?.signedUrl : null;
  if (!link) return new Response("Receipt not found", { status: 404 });
  return new Response(null, { status: 307, headers: { Location: link, "Cache-Control": "no-store" } });
}
