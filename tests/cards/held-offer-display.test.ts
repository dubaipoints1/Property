import { test } from "node:test";
import assert from "node:assert/strict";
import { welcomeBonusDisplay, welcomeBonusHeadline } from "../../src/lib/cardsDataFormat";

test("a held offer is unconfirmed, not absent; unrelated descriptions stay intact", () => {
  for (const format of [welcomeBonusDisplay, welcomeBonusHeadline]) {
    assert.equal(format("Welcome offer pending source review."), "Unconfirmed. Check with the bank before applying.");
    assert.equal(format("Subject to invitation."), "Subject to invitation.");
    assert.equal(format(null), "");
  }
});
