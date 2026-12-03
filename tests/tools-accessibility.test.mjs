import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

import { visibleFocusableElements } from "../site/.vitepress/theme/tools/dialog-focus.js";
import { suidReviewStatus } from "../site/.vitepress/theme/tools/suid-status.js";
import { serviceReviewStatus } from "../site/.vitepress/theme/tools/service-status.js";
import { servicePermissionStatus } from "../site/.vitepress/theme/tools/service-permission-status.js";

const repositoryRoot = path.resolve(import.meta.dirname, "..");

test("the dialog focus list excludes descendants with no rendered rectangle", () => {
  const visibleFirst = { getClientRects: () => [{ width: 40, height: 20 }] };
  const collapsedDetailsChild = { getClientRects: () => [] };
  const visibleLast = { getClientRects: () => [{ width: 80, height: 20 }] };
  const root = {
    querySelectorAll: () => [visibleFirst, collapsedDetailsChild, visibleLast],
  };

  assert.deepEqual(visibleFocusableElements(root), [visibleFirst, visibleLast]);
});

test("a completed service review announces one bounded summary", () => {
  const status = serviceReviewStatus({
    records: [{}, {}],
    counts: { priority: 0, investigate: 1, context: 0, unclassified: 1, baseline: 0 },
  });

  assert.equal(
    status,
    "Review complete. 2 records: 0 priority, 1 investigate, 0 context, 1 unclassified, 0 baseline-looking.",
  );
  assert.ok(status.length < 140);
});

test("service status has no obsolete audit-coverage branch", () => {
  const status = serviceReviewStatus({
    format: "audit-json",
    records: [{}],
    counts: { priority: 0, investigate: 0, context: 1, unclassified: 0, baseline: 0 },
  });

  assert.equal(
    status,
    "Review complete. 1 record: 0 priority, 0 investigate, 1 context, 0 unclassified, 0 baseline-looking.",
  );
});

test("permission review announces one bounded outcome", () => {
  const messages = [
    servicePermissionStatus({ status: "candidate" }),
    servicePermissionStatus({ status: "uncertain" }),
    servicePermissionStatus({ status: "not-indicated" }),
  ];

  assert.match(messages[0], /candidate/i);
  assert.match(messages[1], /uncertain/i);
  assert.match(messages[2], /not indicated/i);
  assert.ok(messages.every((message) => message.length < 140));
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

test("session retention notes stay descriptive rather than interruptive", async () => {
  const files = await Promise.all([
    "ServiceReviewTool.vue",
    "SuidReviewTool.vue",
    "ServicePermissionReview.vue",
  ].map((name) => readFile(
    path.join(repositoryRoot, "site/.vitepress/theme/components", name),
    "utf8",
  )));

  for (const component of files) {
    assert.match(component, /class="tool-session-note"/);
    assert.match(component, /persistenceAvailable/);
    assert.match(component, /Browser session storage is unavailable/);
    assert.doesNotMatch(component, /class="tool-session-note"[^>]*role=/);
  }
});
