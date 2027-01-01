import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Four browser test files said "all fine" to the computer though checks had failed (2027-01-01).
describe("browser tests end red when a check failed", () => {
  const files = readdirSync("tests/e2e").filter((f) => f.endsWith(".mjs") && f !== "helpers.mjs");
  it.each(files)("%s", (file) => {
    const text = readFileSync(`tests/e2e/${file}`, "utf8");
    expect(text).toMatch(/process\.exit\((failures|fails|failureCount\(\)) \? 1 : 0\)|process\.exit\(results\.every\(/);
    expect(text).not.toMatch(/process\.exit\(0\)/);
  });
});
