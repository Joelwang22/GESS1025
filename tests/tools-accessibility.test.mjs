import assert from "node:assert/strict";
import test from "node:test";

import { visibleFocusableElements } from "../site/.vitepress/theme/tools/dialog-focus.js";
import { suidReviewStatus } from "../site/.vitepress/theme/tools/suid-status.js";

test("the dialog focus list excludes descendants with no rendered rectangle", () => {
  const visibleFirst = { getClientRects: () => [{ width: 40, height: 20 }] };
  const collapsedDetailsChild = { getClientRects: () => [] };
  const visibleLast = { getClientRects: () => [{ width: 80, height: 20 }] };
  const root = {
    querySelectorAll: () => [visibleFirst, collapsedDetailsChild, visibleLast],
  };

  assert.deepEqual(visibleFocusableElements(root), [visibleFirst, visibleLast]);
});

test("a completed review produces one bounded summary announcement", () => {
  const status = suidReviewStatus({
    lines: [{}, {}, {}],
    counts: { priority: 1, investigate: 0, unclassified: 0, baseline: 2 },
  });

  assert.equal(
    status,
    "Review complete. 3 records: 1 priority, 0 investigate, 0 unclassified, 2 baseline-looking.",
  );
  assert.ok(status.length < 120);
});
