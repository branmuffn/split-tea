// The browser tests that `npm run test:e2e` doesn't start: taps, offline, looks, computer and wide (found 2026-12-31). One after the other, in
// Firefox as on Brian's phone. It goes on after a failure, names every file at the end and leaves with 1 when one failed.
// Needs a production build running: npm run build && npx next start -p 3123. Run: npm run test:phone [-- chromium]
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";

const browser = process.argv[2] || "firefox", here = new URL(".", import.meta.url);
const runs = [["taps"], ["offline"], ["offline-taps", "cut"], ["offline-taps", "hang"], ["offline-all", "cut"], ["offline-all", "hang"], ["offline-back"], ["looks"], ["computer"], ["wide"]];
const results = [];
for (const [name, ...rest] of runs) {
  console.log(`\n== ${[name, ...rest].join(" ")}`);
  const r = spawnSync(process.execPath, [new URL(`${name}.mjs`, here).pathname, browser, ...rest], { stdio: "inherit" });
  results.push([[name, ...rest].join(" "), r.status === 0]);
}
// A new test file belongs here or in test:e2e, so that none is forgotten again.
const { scripts } = (await import("../../package.json", { with: { type: "json" } })).default;
for (const file of readdirSync(here).filter((f) => f.endsWith(".mjs") && !["helpers.mjs", "phone.mjs"].includes(f)))
  if (!scripts["test:e2e"].includes(`/${file}`) && !runs.some(([name]) => `${name}.mjs` === file)) results.push([`${file} is started by no command`, false]);
console.log("\n" + results.map(([name, ok]) => `${ok ? "ok    " : "FAILED"} ${name}`).join("\n"));
process.exit(results.every(([, ok]) => ok) ? 0 : 1);
