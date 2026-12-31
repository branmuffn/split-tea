export type GroupSettings = { name: string; default_currency: string; simplify_debts: boolean };

// Only what this person changed is saved, so an open settings page never undoes what someone else saved in the meantime
// (review 2026-12-31). `was` holds what the page was opened with; a page from before this update has no such fields.
export function changedSettings(now: GroupSettings, was: { name: string; currency: string; simplify: string } | null): Partial<GroupSettings> {
  if (!was) return now;
  return {
    ...(now.name !== was.name && { name: now.name }),
    ...(now.default_currency !== was.currency && { default_currency: now.default_currency }),
    ...(now.simplify_debts !== (was.simplify === "1") && { simplify_debts: now.simplify_debts }),
  };
}
