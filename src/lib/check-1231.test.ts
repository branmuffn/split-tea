import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { changedSettings } from "./group-settings.ts";
import { chartMonths } from "./months.ts";
import { insertPayments } from "./save-payment.ts";

test("only the group settings somebody changed are saved", () => {
  const was = { name: "Trip", currency: "USD", simplify: "1" };
  const same = { name: "Trip", default_currency: "USD", simplify_debts: true };
  assert.deepEqual(changedSettings(same, was), {});
  assert.deepEqual(changedSettings({ ...same, name: "Beach" }, was), { name: "Beach" });
  assert.deepEqual(changedSettings({ ...same, simplify_debts: false }, was), { simplify_debts: false });
  assert.deepEqual(changedSettings(same, null), same);
});

test("the chart by month goes up to the latest expense", () => {
  const now = new Date("2026-12-31T12:00:00Z");
  assert.deepEqual(chartMonths(["2027-01"], "", now), ["2027-01"]);
  assert.deepEqual(chartMonths(["2027-01", "2026-12"], "", now), ["2026-12", "2027-01"]);
  const long = chartMonths(["2025-03", "2026-11"], "", now);
  assert.equal(long.length, 12);
  assert.deepEqual([long[0], long[11]], ["2026-01", "2026-12"]);
  assert.deepEqual(chartMonths([], "", now), ["2026-12"]);
  assert.deepEqual(chartMonths(["2025-03", "2026-12"], "2026-12-01", now), ["2026-12"]);
});

test("the same payment sent twice counts once", async () => {
  type Row = { amount: number; client_id?: string };
  const answers = (...codes: (string | null)[]) => {
    const sent: Row[][] = [];
    const insert = async (rows: Row[]) => {
      sent.push(rows);
      const code = codes[sent.length - 1];
      return { error: code ? { code, message: code === "23505" ? "duplicate key: payments_client_id_idx" : code } : null };
    };
    return { sent, insert };
  };
  const again = answers("23505");
  assert.equal(await insertPayments(again.insert, [{ amount: 1 }], "id-1"), null);
  assert.equal(again.sent[0][0].client_id, "id-1");
  const old = answers("PGRST204", null);
  assert.equal(await insertPayments(old.insert, [{ amount: 1 }], "id-1"), null);
  assert.deepEqual(old.sent[1], [{ amount: 1 }]);
  const refused = answers("42501");
  assert.equal((await insertPayments(refused.insert, [{ amount: 1 }], "id-1"))?.code, "42501");
  const plain = answers(null);
  await insertPayments(plain.insert, [{ amount: 1 }], null);
  assert.deepEqual(plain.sent, [[{ amount: 1 }]]);
});

test("a list that could not be read is never shown as empty", () => {
  for (const f of ["src/app/groups/[id]/activity/page.tsx", "src/app/groups/[id]/expenses/[expenseId]/page.tsx"]) {
    assert.match(readFileSync(f, "utf8"), /if \(\w*[eE]rror\) throw new Error\("Could not load/, f);
  }
});

test("signing out ends only this device's sign-in", () => {
  assert.match(readFileSync("src/app/auth/actions.ts", "utf8"), /signOut\(\{ scope: "local" \}\)/);
});

test("a group's photos go before the group does", () => {
  const src = readFileSync("src/app/groups/actions.ts", "utf8");
  const part = src.slice(src.indexOf("function deleteGroup"));
  assert.ok(part.indexOf("deleteReceiptsOf") > 0 && part.indexOf("deleteReceiptsOf") < part.indexOf(".delete()"));
});
