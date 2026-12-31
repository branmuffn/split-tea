"use server";

import { demoJoinError } from "@/lib/demo";
import { cleanJoinCode, isJoinCode } from "@/lib/join-code";
import { createClient, getCurrentUser } from "@/lib/supabase/server";
import { isCurrency } from "@/lib/money";
import type { FormState } from "@/app/auth/actions";
import { go } from "@/lib/go";
import { changedSettings } from "@/lib/group-settings";
import { deleteReceiptsOf } from "@/lib/receipts";

export async function createGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  const currency = String(formData.get("currency") ?? "USD");
  if (!name) return { error: "Give your group a name." };
  if (name.length > 80) return { error: "Group name is too long." };
  if (!isCurrency(currency)) return { error: "Choose a currency." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("create_group", { group_name: name, group_currency: currency });
  if (error) return { error: error.message };
  go(`/groups/${data}`);
}

export async function joinGroup(_prev: FormState, formData: FormData): Promise<FormState> {
  const code = cleanJoinCode(String(formData.get("code") ?? ""));
  if (!isJoinCode(code)) return { error: "That code doesn't look right. It has 10 letters and numbers (older ones have 6)." };

  const inDemo = demoJoinError((await getCurrentUser())?.email);
  if (inDemo) return { error: inDemo };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("join_group", { code });
  if (error) return { error: error.message };
  go(`/groups/${data}`);
}

export async function updateGroupSettings(groupId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  const currency = String(formData.get("currency") ?? "");
  const simplify = formData.get("simplify_debts") === "on";
  if (!name) return { error: "Group name is required." };
  if (name.length > 80) return { error: "Group name is too long." };
  if (!isCurrency(currency)) return { error: "Choose a currency." };

  const was = formData.has("was_name")
    ? { name: String(formData.get("was_name")), currency: String(formData.get("was_currency")), simplify: String(formData.get("was_simplify")) }
    : null;
  const changed = changedSettings({ name, default_currency: currency, simplify_debts: simplify }, was);
  if (Object.keys(changed).length === 0) go(`/groups/${groupId}/settings?saved=1`);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("groups")
    .update(changed)
    .eq("id", groupId)
    .select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "You can't edit this group." };
  go(`/groups/${groupId}/settings?saved=1`);
}

export async function regenerateCode(groupId: string): Promise<FormState> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("regenerate_join_code", { gid: groupId });
  if (error) return { error: error.message };
  go(`/groups/${groupId}/settings?saved=code`);
}

export async function removeMember(groupId: string, userId: string): Promise<FormState> {
  const supabase = await createClient();
  // What changed besides the member (since migration 20261222100000: a new invite code, and their repeating expenses stop)
  // is read before and after, so the message only says what really happened.
  const look = async () => {
    const [{ data: g }, { data: repeating }] = await Promise.all([
      supabase.from("groups").select("join_code").eq("id", groupId).maybeSingle(),
      supabase.from("expenses").select("id").eq("group_id", groupId).neq("repeat_interval", "none"),
    ]);
    return { code: g?.join_code, repeating: repeating?.length };
  };
  const before = await look();
  const { error } = await supabase.rpc("remove_member", { gid: groupId, uid: userId });
  if (error) return { error: error.message };
  const after = await look();
  const saved = before.code && after.code && before.code !== after.code ? "removedcode" : "removed";
  const stopped = before.repeating !== undefined && after.repeating !== undefined ? before.repeating - after.repeating : 0;
  go(`/groups/${groupId}/settings?saved=${saved}${stopped > 0 ? `&stopped=${stopped}` : ""}`);
}

export async function leaveGroup(groupId: string): Promise<FormState> {
  const supabase = await createClient();
  // The last one to leave takes the group along, and with it the photos. Only when the database will let them go.
  const me = (await getCurrentUser())?.id;
  const { data: members } = await supabase.from("group_members").select("user_id").eq("group_id", groupId);
  if (me && members?.length === 1 && members[0].user_id === me) {
    const { data: settled } = await supabase.rpc("is_settled_in_group", { gid: groupId, uid: me });
    if (settled) await deleteReceiptsOf(supabase, groupId);
  }
  const { error } = await supabase.rpc("leave_group", { gid: groupId });
  if (error) return { error: error.message };
  go("/?left=1");
}

export async function deleteGroup(groupId: string): Promise<FormState> {
  const supabase = await createClient();
  const { data: group } = await supabase.from("groups").select("created_by").eq("id", groupId).maybeSingle();
  if (!group || group.created_by !== (await getCurrentUser())?.id) return { error: "Only the person who created the group can delete it." };
  await deleteReceiptsOf(supabase, groupId);
  const { data, error } = await supabase.from("groups").delete().eq("id", groupId).select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Only the person who created the group can delete it." };
  go("/?deleted=1");
}
