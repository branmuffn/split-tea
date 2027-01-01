import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Four browser test files said "all fine" to the computer though checks had failed (2027-01-01).
for (const file of readdirSync("tests/e2e").filter((f) => f.endsWith(".mjs") && f !== "helpers.mjs")) {
  test(`browser tests end red when a check failed: ${file}`, () => {
    const text = readFileSync(`tests/e2e/${file}`, "utf8");
    assert.match(text, /process\.exit\((failures|fails|failureCount\(\)) \? 1 : 0\)|process\.exit\(results\.every\(/);
    assert.doesNotMatch(text, /process\.exit\(0\)/);
  });
}
