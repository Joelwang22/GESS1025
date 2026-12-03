# Tools session persistence implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restore Tools dialog inputs, reviewed outputs, permission evidence, and the active tool throughout one browser-tab session.

**Architecture:** Add one versioned Vue session store backed by `sessionStorage`. Components bind raw inputs and reviewed markers to the store, then recompute derived results on restoration. The dialog owns the store and provides it to reviewer descendants so permission drafts stay keyed to their service without prop drilling.

**Tech Stack:** Vue 3.5, JavaScript ES modules, VitePress 2 alpha, browser `sessionStorage`, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-03-tools-session-persistence-design.md`

## Global constraints

- Store evidence only in `sessionStorage`, never `localStorage`, URLs, logs, analytics, or network requests.
- Preserve current reviewer input limits and explicit Clear behaviour.
- Recompute results from saved raw evidence rather than serializing derived result objects.
- Missing, malformed, unsupported, unavailable, or quota-limited storage must not stop in-memory reviews.
- Direct task launchers still open their requested tool; the global Tools button restores the last selected view.
- Do not modify unrelated untracked files.

## Review focus

- Malformed or wrong-version session JSON returns an empty safe state and never prevents the dialog opening.
- A quota or security exception during save leaves the live reviewer usable.
- A reviewed marker without non-empty input does not synthesize a result.
- Permission drafts for services with the same name but different executable paths remain separate.
- Clear removes persisted input and prevents a result from reappearing after remount.

---

### Task 1: Versioned Tools session store

**Files:**
- Create: `site/.vitepress/theme/tools/tools-session.js`
- Create: `tests/tools-session.test.mjs`

**Interfaces:**
- Produces: `TOOLS_SESSION_SCHEMA_VERSION`, `TOOLS_SESSION_STORAGE_KEY`.
- Produces: `loadToolsSession(storage?) -> ToolsSessionState` and `saveToolsSession(state, storage?) -> boolean`.
- Produces: `createPermissionDraftKey(record) -> string`.
- Produces: `provideToolsSession(storage?) -> reactive ToolsSessionContext` and `useToolsSession() -> ToolsSessionContext`.

- [ ] **Step 1: Write failing store tests**

Test default state, valid round-trip, malformed JSON, unsupported schema, invalid views and field types, oversized strings, unavailable storage, quota exceptions, and distinct permission keys for identical names at different normalized Windows paths.

- [ ] **Step 2: Run the store tests and verify failure**

Run: `node --test tests/tools-session.test.mjs`

Expected: FAIL because `tools-session.js` does not exist.

- [ ] **Step 3: Implement the store**

Use schema version `1` and key `oscp-checklist:tools-session:v1`. The state contains `view`, `services`, `suid`, and `permissions`; review drafts contain only `input` and `reviewed`. Sanitize every loaded field and enforce the existing 250,000-character maximum for stored evidence.

- [ ] **Step 4: Run the store tests**

Run: `node --test tests/tools-session.test.mjs`

Expected: all store tests pass.

- [ ] **Step 5: Commit the store**

```bash
git add site/.vitepress/theme/tools/tools-session.js tests/tools-session.test.mjs docs/superpowers/specs/2026-12-03-tools-session-persistence-design.md docs/superpowers/plans/2026-12-03-tools-session-persistence.md
git commit -m "feat: add persistent tools session store"
```

### Task 2: Restore reviewer inputs and results

**Files:**
- Modify: `site/.vitepress/theme/components/ToolsLauncher.vue`
- Modify: `site/.vitepress/theme/components/ServiceReviewTool.vue`
- Modify: `site/.vitepress/theme/components/SuidReviewTool.vue`
- Modify: `site/.vitepress/theme/components/ServicePermissionReview.vue`
- Modify: `tests/tools-popup.test.mjs`
- Modify: `tests/tools-accessibility.test.mjs`

**Interfaces:**
- Consumes: the Tools session context and permission-key function from Task 1.
- Produces: restored raw inputs and recomputed reviewer results for all three review forms.

- [ ] **Step 1: Write failing component integration tests**

Assert that the launcher provides the session store, the global trigger reopens `session.view`, direct launch events select their requested view, all reviewer inputs bind to stored drafts, reviewed drafts recompute results during setup, Clear resets the draft, permission drafts use `createPermissionDraftKey(record)`, and each form displays the browser-tab retention note.

- [ ] **Step 2: Run focused tests and verify failure**

Run: `node --test tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs`

Expected: FAIL because components do not use the session store.

- [ ] **Step 3: Integrate the launcher**

Call `provideToolsSession()` once in `ToolsLauncher.vue`. Bind `view` to `session.state.view`; make the global trigger reopen that view while `checklist:open-tool` continues to override it with `services` or `suid`.

- [ ] **Step 4: Integrate service and SUID drafts**

Bind each input to its session draft. Set `reviewed = true` on successful or error-producing review submission, set it to false on input edits, recompute the result and bounded status from a restored reviewed draft, and reset the saved draft on Clear.

- [ ] **Step 5: Integrate permission drafts**

Load and save permission evidence using `createPermissionDraftKey(record)`. Recompute reviewed permission output on remount. Clear must delete that service's saved permission draft without affecting the parent service inventory.

- [ ] **Step 6: Add retention copy and run focused tests**

Add: `Saved in this browser tab until you clear it or close the tab.` near each textarea.

Run: `node --test tests/tools-session.test.mjs tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs tests/service-review.test.mjs tests/service-permission-review.test.mjs`

Expected: all focused tests pass.

- [ ] **Step 7: Commit component integration**

```bash
git add site/.vitepress/theme/components/ToolsLauncher.vue site/.vitepress/theme/components/ServiceReviewTool.vue site/.vitepress/theme/components/SuidReviewTool.vue site/.vitepress/theme/components/ServicePermissionReview.vue tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs
git commit -m "feat: persist tool reviews per browser tab"
```

### Task 3: Complete verification

**Files:**
- Modify only if verification exposes a defect in planned files.

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces: a tested production build with clean tracked scope.

- [ ] **Step 1: Run the complete test suite**

Run: `pnpm test`

Expected: all tests pass.

- [ ] **Step 2: Build the production site**

Run: `pnpm build`

Expected: build completes; the existing chunk-size advisory may remain.

- [ ] **Step 3: Inspect scope and commit any verification fix**

Run: `git diff --check` and `git status --short`.

Expected: no whitespace errors and only planned tracked changes; unrelated untracked files remain untouched.
