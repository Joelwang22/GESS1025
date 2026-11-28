import assert from "node:assert/strict";
import test from "node:test";

import { groupSuidRows } from "../site/.vitepress/theme/tools/suid-groups.js";
import {
  reviewSuidOutput,
  SUID_REVIEW_MAX_CHARACTERS,
  SUID_REVIEW_MAX_LINES,
} from "../site/.vitepress/theme/tools/suid-review.js";
import { SUID_TECHNIQUE_LABELS } from "../site/.vitepress/theme/tools/suid-inventory.js";

test("catalogue findings sort ahead of investigated and baseline-looking paths", () => {
  const result = reviewSuidOutput(
    ["/bin/mount", "/usr/bin/passwd", "/usr/bin/find", "/usr/sbin/exim4"].join("\n"),
  );

  assert.equal(result.error, undefined);
  assert.deepEqual(
    result.lines.map(({ path, priority }) => [path, priority]),
    [
      ["/usr/bin/find", "priority"],
      ["/usr/sbin/exim4", "investigate"],
      ["/bin/mount", "baseline"],
      ["/usr/bin/passwd", "baseline"],
    ],
  );
  assert.equal(SUID_TECHNIQUE_LABELS["command-or-shell"], "Command or shell");
});

test("SGID metadata retains the group boundary without borrowing SUID techniques", () => {
  const [row] = reviewSuidOutput(
    "-rwxr-sr-x 1 root operators 100 Jan 1 2020 /opt/vendor/find",
  ).lines;

  assert.equal(row.hasSetuid, false);
  assert.equal(row.hasSetgid, true);
  assert.equal(row.priority, "priority");
  assert.deepEqual(row.techniques, []);
  assert.match(row.reason, /operators/);
});

test("GNU find -ls evidence preserves identity, mode, ownership, and hard-link context", () => {
  const result = reviewSuidOutput(
    "98765 72 -rwsr-xr-x 2 root root 68248 Aug 14 00:00 /opt/lab tools/passwd",
  );

  assert.deepEqual(
    {
      path: result.lines[0].path,
      inode: result.lines[0].inode,
      blockCount: result.lines[0].blockCount,
      linkCount: result.lines[0].linkCount,
      sizeBytes: result.lines[0].sizeBytes,
      modified: result.lines[0].modified,
      evidenceFormat: result.lines[0].evidenceFormat,
      priority: result.lines[0].priority,
    },
    {
      path: "/opt/lab tools/passwd",
      inode: "98765",
      blockCount: "72",
      linkCount: "2",
      sizeBytes: "68248",
      modified: "Aug 14 00:00",
      evidenceFormat: "find-ls",
      priority: "priority",
    },
  );
  assert.ok(result.lines[0].signals.includes("multiple-hard-links"));
  assert.equal(result.findLsCount, 1);
  assert.equal(result.metadataRichCount, 1);
});

test("writable custom metadata becomes a priority finding without losing observed facts", () => {
  const [row] = reviewSuidOutput("4777 root operators /opt/fictional/custom-helper").lines;

  assert.deepEqual(
    { mode: row.mode, owner: row.owner, group: row.group, priority: row.priority },
    { mode: "4777", owner: "root", group: "operators", priority: "priority" },
  );
  assert.ok(row.signals.includes("group-or-other-writable"));
  assert.ok(row.signals.includes("unknown-binary"));
  assert.match(row.nextStep, /do not modify/i);
});

test("commands, diagnostics, malformed metadata, links, and anomalous paths stay conservative", () => {
  const result = reviewSuidOutput(
    [
      "find / -type f -perm -4000 -ls",
      "find: /root: Permission denied",
      "6755 /opt/helper",
      "lrwsr-xr-x 1 root root 16 Jan 1 2020 /usr/bin/find -> /opt/helper",
      "/opt/fictional/../custom-helper",
    ].join("\n"),
  );

  assert.deepEqual(
    result.lines.map(({ priority }) => priority),
    ["investigate", "investigate", "unclassified", "unclassified", "unclassified"],
  );
  const anomalous = result.lines.find(({ path }) => path?.includes(".."));
  assert.ok(anomalous.signals.includes("path-anomaly"));
  const link = result.lines.find(({ linkTarget }) => linkTarget);
  assert.deepEqual(link.techniques, []);
});

test("Snap grouping retains every revision and separates contradictory evidence", () => {
  const input = [
    "-rwsr-xr-x 1 root root 100 Jan 1 2020 /snap/core/7917/bin/mount",
    "-rwsr-xr-x 1 root root 110 Jan 1 2020 /snap/core/7270/bin/mount",
    "-rwsrwxr-x 1 root root 110 Jan 1 2020 /snap/core/7270/bin/mount",
  ].join("\n");
  const result = reviewSuidOutput(input);
  const groups = groupSuidRows(result.lines);

  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((group) => group.length).sort(), [1, 2]);
  assert.equal(groups.flat().length, 3);
  assert.equal(result.counts.baseline, 2);
  assert.equal(result.counts.priority, 1);
});

test("inventories above 500 non-empty lines are rejected without partial results", () => {
  const result = reviewSuidOutput(
    Array.from({ length: 501 }, (_, index) => `/opt/example/tool-${index}`).join("\n"),
  );

  assert.equal(SUID_REVIEW_MAX_LINES, 500);
  assert.match(result.error, /500 non-empty lines/);
  assert.deepEqual(result.lines, []);
});

test("inventories above 50,000 characters are rejected without partial results", () => {
  const result = reviewSuidOutput("/" + "a".repeat(50_000));

  assert.equal(SUID_REVIEW_MAX_CHARACTERS, 50_000);
  assert.match(result.error, /50,000 characters/);
  assert.deepEqual(result.lines, []);
});
