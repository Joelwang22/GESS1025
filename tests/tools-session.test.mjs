import assert from "node:assert/strict";
import test from "node:test";

import {
  createPermissionDraftKey,
  loadToolsSession,
  saveToolsSession,
  TOOLS_SESSION_STORAGE_KEY,
} from "../site/.vitepress/theme/tools/tools-session.js";

function memoryStorage(initialValue = null) {
  const values = new Map();
  if (initialValue !== null) values.set(TOOLS_SESSION_STORAGE_KEY, initialValue);
  return {
    getItem(key) {
      return values.get(key) ?? null;
    },
    setItem(key, value) {
      values.set(key, value);
    },
  };
}

const emptyState = {
  view: "picker",
  services: { input: "", reviewed: false },
  suid: { input: "", reviewed: false },
  permissions: {},
};

test("an empty tools session starts with safe reviewer drafts", () => {
  assert.deepEqual(loadToolsSession(memoryStorage()), emptyState);
  assert.deepEqual(loadToolsSession(null), emptyState);
});

test("a tools session round trip keeps raw drafts and review markers", () => {
  const storage = memoryStorage();
  const state = {
    view: "services",
    services: { input: "service rows", reviewed: true },
    suid: { input: "suid rows", reviewed: false },
    permissions: {
      '["bd","c:\\\\bd\\\\bd.exe"]': { input: '{"schemaVersion":1}', reviewed: true },
    },
  };

  assert.equal(saveToolsSession(state, storage), true);
  assert.deepEqual(loadToolsSession(storage), state);
});

test("tools session loading rejects corrupted and unsupported records", () => {
  const cases = [
    "not-json",
    JSON.stringify({ schemaVersion: 2, ...emptyState }),
    JSON.stringify({ schemaVersion: 1, view: "unknown", services: null, suid: 3, permissions: [] }),
  ];

  for (const value of cases) {
    assert.deepEqual(loadToolsSession(memoryStorage(value)), emptyState);
  }
});

test("tools session loading drops invalid and oversized draft fields", () => {
  const stored = JSON.stringify({
    schemaVersion: 1,
    view: "suid",
    services: { input: "x".repeat(250_001), reviewed: true },
    suid: { input: 42, reviewed: "yes" },
    permissions: {
      valid: { input: "evidence", reviewed: true },
      oversized: { input: "x".repeat(250_001), reviewed: true },
      malformed: { input: [], reviewed: true },
    },
  });

  assert.deepEqual(loadToolsSession(memoryStorage(stored)), {
    view: "suid",
    services: { input: "", reviewed: false },
    suid: { input: "", reviewed: false },
    permissions: {
      valid: { input: "evidence", reviewed: true },
    },
  });
});

test("tools session loading enforces each reviewer's own input limit", () => {
  const input = "x".repeat(50_001);
  const stored = JSON.stringify({
    schemaVersion: 1,
    view: "suid",
    services: { input, reviewed: true },
    suid: { input, reviewed: true },
    permissions: {},
  });

  const state = loadToolsSession(memoryStorage(stored));
  assert.deepEqual(state.services, { input, reviewed: true });
  assert.deepEqual(state.suid, { input: "", reviewed: false });
});

test("storage exceptions never prevent in-memory tool use", () => {
  const unavailable = {
    getItem() {
      throw new DOMException("blocked", "SecurityError");
    },
    setItem() {
      throw new DOMException("full", "QuotaExceededError");
    },
  };

  assert.deepEqual(loadToolsSession(unavailable), emptyState);
  assert.equal(saveToolsSession(emptyState, unavailable), false);
});

test("permission draft keys normalize paths and separate different executables", () => {
  const first = createPermissionDraftKey({ name: "BD", executable: "C:/BD/bd.exe" });
  const same = createPermissionDraftKey({ name: "bd", executable: "c:\\bd\\bd.exe" });
  const other = createPermissionDraftKey({ name: "bd", executable: "D:\\bd\\bd.exe" });

  assert.equal(first, same);
  assert.notEqual(first, other);
});
