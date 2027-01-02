// Found while reading all the code (2027-01-02).
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import * as nodeModule from "node:module";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { computeItemized } from "./splits.ts";

// The actions run here as they are, with a made-up database: "@/..." is src/..., and what needs the site is replaced.
type Fake = { supabase: unknown; user?: { id: string; email: string } | null };
const fake: Fake = { supabase: null };
(globalThis as unknown as { fake: Fake }).fake = fake;
const stub = (code: string) => `data:text/javascript,${encodeURIComponent(code)}`;
const replaced: Record<string, string> = {
  "@/lib/supabase/server": stub("export const createClient = async () => globalThis.fake.supabase; export const getCurrentUser = async () => globalThis.fake.user ?? null;"),
  "@/lib/go": stub("export const go = (to) => { throw { to } };"),
  "next/headers": stub("export const headers = async () => new Headers({ host: 'split-tea.test' }); export const cookies = async () => ({});"),
};
type Found = { url: string; shortCircuit?: boolean };
type Resolve = (name: string, context: unknown, next: (name: string, context: unknown) => Found) => Found;
// Newer than this project's Node types (it is in Node 22.15 and later, and running .ts tests already needs 22.18).
const { registerHooks } = nodeModule as unknown as { registerHooks: (hooks: { resolve: Resolve }) => void };
registerHooks({
  resolve: (name, context, next) => {
    if (replaced[name]) return { url: replaced[name], shortCircuit: true };
    if (name.startsWith("@/")) return next(pathToFileURL(`src/${name.slice(2)}${existsSync(`src/${name.slice(2)}.ts`) ? ".ts" : ".tsx"}`).href, context);
    return next(name === "next/server" ? "next/server.js" : name, context);
  },
});
const form = (fields: Record<string, string | File>) => { const f = new FormData(); for (const [k, v] of Object.entries(fields)) f.set(k, v); return f; };
// What an action answered, or where it went.
const went = async (p: Promise<unknown>): Promise<{ answer?: { error?: string }; to?: string }> => { try { return { answer: (await p) as { error?: string } }; } catch (e) { return e as { to: string }; } };

const ME = "11111111-1111-4111-8111-111111111111", GROUP = "22222222-2222-4222-8222-222222222222", OTHER = "33333333-3333-4333-8333-333333333333", EXPENSE = "44444444-4444-4444-8444-444444444444";

// Answers every question with what `tables` has for it, and remembers the photos that were deleted.
function database(tables: Record<string, unknown>) {
  const removed: string[] = [];
  const from = (table: string) => {
    const answer = { data: tables[table], error: null };
    const one = async () => ({ ...answer, data: Array.isArray(answer.data) ? answer.data[0] : answer.data });
    const q: Record<string, unknown> = { maybeSingle: one, single: one, then: (ok: (a: unknown) => unknown) => Promise.resolve(answer).then(ok) };
    for (const k of ["select", "eq", "not", "neq", "order", "range", "delete", "update", "insert"]) q[k] = () => q;
    return q;
  };
  return { removed, from, rpc: async () => ({ data: null, error: null }), storage: { from: () => ({ remove: async (p: string[]) => { removed.push(...p); return { error: null }; } }) } };
}

// ---- Accounts ----

const session = (exp: number) => {
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const access_token = `${b64({ alg: "ES256", kid: "k", typ: "JWT" })}.${b64({ sub: ME, exp, is_anonymous: true })}.AAAA`;
  return `base64-${b64({ access_token, refresh_token: "made-up", expires_at: exp, expires_in: 3600, token_type: "bearer", user: { id: ME } })}`;
};

test("the sign-in service not answering isn't 'signed out': no sign-in page, which would delete the kept pages", async (t) => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = "http://db.split-tea.test";
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "made-up";
  t.mock.method(console, "error", () => {});
  // The library tries again for 25 seconds: the waits are skipped here.
  const wait = setTimeout;
  t.mock.method(globalThis, "setTimeout", (fn: () => void, ms: number) => wait(fn, ms === 8000 ? 4000 : 0));   // 8000: the gate's own limit
  let now = Date.now();
  t.mock.method(Date, "now", () => (now += 3000));
  const { proxy } = await import("../proxy.ts");
  const { NextRequest } = await import("next/server");
  const old = Math.floor(now / 1000) - 100;
  const ask = (path: string, cookie = `sb-db-auth-token=${session(old)}`) => proxy(new NextRequest(`https://split-tea.test${path}`, { headers: { cookie } }));

  for (const status of [429, 540]) { // too many requests, a paused project: the cookie stays, or a name-only account is gone
    t.mock.method(globalThis, "fetch", async () => Response.json({ message: "no" }, { status }));
    for (const r of [await ask("/groups/x"), await ask("/join/ABCDE12345")]) {
      assert.equal(r.headers.get("location"), null, String(status));
      assert.equal(r.headers.get("set-cookie"), null, String(status));
    }
  }
  t.mock.method(globalThis, "fetch", async () => new Response("busy", { status: 503 }));
  const busy = await ask("/groups/x");
  assert.equal(busy.status, 503);
  assert.match(await busy.text(), /still signed in/);
  assert.equal(busy.headers.get("cache-control"), "no-store");
  assert.equal((await ask("/login")).status, 200); // open to everyone, as before

  t.mock.method(globalThis, "fetch", async () => Response.json({ code: "refresh_token_not_found", message: "no" }, { status: 400 }));
  assert.equal((await ask("/groups/x")).headers.get("location"), "https://split-tea.test/login"); // really signed out
  assert.equal((await ask("/groups/x", "theme=dark")).headers.get("location"), "https://split-tea.test/login");
});

test("a sign-in page left open can't replace a name-only account, which nobody could get back", async () => {
  const { signIn, signUp, startDemo, startNameOnly } = await import("../app/auth/actions.ts");
  const made: string[] = [];
  const auth = (is_anonymous: boolean | null) => ({
    auth: {
      getClaims: async () => ({ data: is_anonymous === null ? null : { claims: { sub: ME, is_anonymous } }, error: null }),
      signUp: async () => { made.push("signUp"); return { data: { session: {} }, error: null }; },
      signInWithPassword: async () => { made.push("signIn"); return { error: null }; },
      signInAnonymously: async () => { made.push("start"); return { error: null }; },
    },
  });
  const all = () => [
    signIn(undefined, form({ email: "a@example.com", password: "secret1" })),
    signUp(undefined, form({ name: "Ana", email: "a@example.com", password: "secret1" })),
    startNameOnly(undefined, form({ name: "Ana" })),
  ];
  fake.supabase = auth(true);
  for (const p of [...all(), startDemo()]) assert.match((await went(p)).answer?.error ?? "", /name-only account/);
  assert.deepEqual(made, []);
  fake.supabase = { auth: { ...auth(null).auth, getClaims: async () => ({ data: null, error: { name: "AuthApiError", status: 429 } }) } };
  for (const p of all()) assert.match((await went(p)).answer?.error ?? "", /can't be reached/); // not known is not "nobody"
  assert.deepEqual(made, []);
  for (const who of [null, false]) {
    fake.supabase = auth(who);
    for (const p of all()) assert.match((await went(p)).to ?? "", /^\//);
  }
  assert.deepEqual(made.sort(), ["signIn", "signIn", "signUp", "signUp", "start", "start"]);
});

test("a name has the same limit when signing up as everywhere else", async () => {
  const { signUp } = await import("../app/auth/actions.ts");
  fake.supabase = null;
  const r = await went(signUp(undefined, form({ name: "x".repeat(61), email: "a@example.com", password: "secret1" })));
  assert.match(r.answer?.error ?? "", /too long/);
});

test("an emailed link that doesn't work anymore says so on the sign-in page", async () => {
  const { linkNotice } = await import("./session.ts");
  const sent = /new URL\("\/login(\?[^"]+)"/.exec(readFileSync("src/app/auth/callback/route.ts", "utf8"))![1];
  assert.match(linkNotice(sent) ?? "", /link didn't work/);
  assert.equal(linkNotice(""), null);
  assert.match(readFileSync("src/app/auth/login-landing.tsx", "utf8"), /linkNotice\(window\.location\.search\)/);
});

test("an invite link with a stray % sign says it doesn't work, instead of breaking the page", async () => {
  const { codeInAddress, isJoinCode } = await import("./join-code.ts");
  assert.equal(codeInAddress("abcde12345%20"), "ABCDE12345");
  assert.equal(isJoinCode(codeInAddress("ABCDE12345%")), false);
  for (const f of ["page", "opengraph-image"]) assert.doesNotMatch(readFileSync(`src/app/join/[code]/${f}.tsx`, "utf8"), /decodeURIComponent/, f);
});

// ---- Receipts ----

test("a receipt that can't be sent is refused on the phone, before the site turns the whole form away", async () => {
  const { MAX_RECEIPT_BYTES, receiptError } = await import("./receipts.ts");
  assert.equal(receiptError({ type: "image/jpeg", size: MAX_RECEIPT_BYTES }), null);
  assert.match(receiptError({ type: "application/pdf", size: MAX_RECEIPT_BYTES + 1 }) ?? "", /too large/);
  assert.match(receiptError({ type: "image/heic", size: 10 }) ?? "", /must be a JPG/);
  const src = readFileSync("src/app/groups/expense-form.tsx", "utf8");
  const submit = src.slice(src.indexOf("const submit = "));
  assert.ok(submit.indexOf("receiptError(") > 0 && submit.indexOf("receiptError(") < submit.indexOf("return save(formData)"));
});

test("only the group's own photos are ever deleted, whatever path an expense holds", async () => {
  const { deleteExpense } = await import("../app/groups/expense-actions.ts");
  const { deleteGroup } = await import("../app/groups/actions.ts");
  fake.user = { id: ME, email: "" };
  const run = async (receipt_path: string) => {
    const row = { id: EXPENSE, receipt_path, paid_by: ME, expense_splits: [{ user_id: ME }], created_by: ME };
    const db = database({ expenses: [row], group_members: [{ user_id: ME }], groups: [{ id: GROUP, created_by: ME }] });
    fake.supabase = db;
    assert.equal((await went(deleteExpense(GROUP, EXPENSE))).to, `/groups/${GROUP}?deleted=expense`);
    assert.equal((await went(deleteGroup(GROUP))).to, "/?deleted=1");
    return db.removed;
  };
  const own = `${GROUP}/${EXPENSE}/photo.jpg`;
  assert.deepEqual(await run(own), [own, own]);
  assert.deepEqual(await run(`${OTHER}/${EXPENSE}/photo.jpg`), []);
});

// ---- Money, names, speed ----

test("items that add up to more than the database can hold are refused in plain words", () => {
  const item = (price_cents: number) => ({ name: "Boat", price_cents, user_ids: ["a"] });
  const bill = (...prices: number[]) => computeItemized({ items: prices.map(item), tax_cents: 0, tip_cents: 0 }, ["a"]);
  assert.equal(bill(1_000_000_000, 1_000_000_000).ok, true);
  const r = bill(1_500_000_000, 1_500_000_000);
  assert.ok(!r.ok && /too large/.test(r.error));
});

test("the letter in a round picture is a whole character, also when a name starts with an emoji", async () => {
  const { initial } = await import("./names.ts");
  assert.deepEqual([initial("beach"), initial(" éva"), initial("🎉 Party"), initial("🇯🇵 Trip"), initial("")], ["B", "É", "🎉", "🇯🇵", ""]);
  for (const f of ["src/app/page.tsx", "src/app/join/[code]/page.tsx", "src/components/app-header.tsx", "src/components/ui.tsx"]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /charAt\(0\)/, f);
  }
});

test("a long list makes each number and date format once, not once per row", async (t) => {
  let made = 0;
  const { NumberFormat, DateTimeFormat } = Intl;
  t.mock.method(Intl, "NumberFormat", function (...a: ConstructorParameters<typeof NumberFormat>) { made++; return new NumberFormat(...a); });
  t.mock.method(Intl, "DateTimeFormat", function (...a: ConstructorParameters<typeof DateTimeFormat>) { made++; return new DateTimeFormat(...a); });
  const { formatMoney, minorDigits, toDecimalString } = await import("./money.ts");
  const { convertMinor } = await import("./convert.ts");
  const { formatDate } = await import("./dates.ts");
  for (let i = 0; i < 500; i++) {
    formatMoney(i, "SEK"); minorDigits("SEK"); toDecimalString(i, "SEK"); convertMinor(i, "SEK", "NOK", { SEK: 10, NOK: 11 });
    formatDate("2026-10-16"); formatDate("2026-10-16", { month: "short" });
  }
  assert.ok(made <= 6, `${made} made`);
  assert.equal(formatMoney(1234, "SEK"), "SEK\u00a012.34");
  const was = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  for (const o of [{ month: "short", day: "numeric", year: "numeric" }, { month: "long", year: "numeric" }, { day: "numeric" }] as Intl.DateTimeFormatOptions[]) {
    for (const d of ["2026-01-31", "2024-02-29", "2026-12-01"]) assert.equal(formatDate(d, o), was(d, o));
  }
});

// ---- Safety and looks ----

test("no other site can show this one in a frame, and files are read as what they are", () => {
  const src = readFileSync("next.config.ts", "utf8");
  assert.match(src, /source: "\/:path\*"/);
  for (const h of ["frame-ancestors 'none'", '"X-Frame-Options", value: "DENY"', '"X-Content-Type-Options", value: "nosniff"']) assert.ok(src.includes(h), h);
});

test("the two-version sheet can be scrolled when it is taller than the screen", () => {
  const box = /role="dialog"[^>]*className="([^"]*)"/.exec(readFileSync("src/components/two-versions.tsx", "utf8"))![1];
  assert.match(box, /\bmax-h-full\b/);
  assert.match(box, /\boverflow-y-auto\b/);
});
