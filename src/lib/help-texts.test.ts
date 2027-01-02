// Help texts that have to follow what the app does (2027-01-02).
import assert from "node:assert/strict";
import { test } from "node:test";
import { demoJoinError } from "./demo.ts";
import { leftNotice, payerLeftMessage } from "./expense-input.ts";

test("an expense whose payer left: Hand over is named only where the database has it, in the notice as in the refusal", () => {
  assert.match(leftNotice(true, "Sam", true)[1], /handed over in Group settings/);
  assert.match(payerLeftMessage("Sam", true), /handed over in Group settings/);
  assert.doesNotMatch(leftNotice(true, "Sam")[1], /handed over/);
  assert.doesNotMatch(leftNotice(false, "Sam", true)[1], /can't be changed/);
});

test("joining from the demo with a code: both ways on are named, the invite link (leaves the demo itself) and signing out", () => {
  assert.match(demoJoinError("demo-1a2b3c@example.com")!, /invite link, or sign out and use the code/);
});
