# Windows Service Review Table-Only Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the collector-based audit with a comprehensive heuristic reviewer for direct four-column `Get-CimInstance Win32_Service` table output.

**Architecture:** Keep parsing and classification in `service-review.js`, with the Vue components limited to input, summary, and finding presentation. The classifier will use a deterministic catalogue of path, command, account, state, and built-in-service rules, while preserving conservative `unclassified` handling for truncated data. Remove every collector, upload, enriched-audit, ACL, signature, hash, DLL, and driver path from the product.

**Tech Stack:** JavaScript ES modules, Vue 3 single-file components, VitePress, Node test runner, CSS.

**Spec:** `docs/superpowers/specs/2026-11-29-service-review-table-only-design.md`

## Global Constraints

- The primary input is the aligned output of `Get-CimInstance Win32_Service | Select-Object Name, State, StartName, PathName`.
- No PowerShell script, file upload, supplemental form, network request, or host inspection.
- Never claim that the pasted fields prove maliciousness, writability, or exploitability.
- Ellipsized and missing paths remain unclassified.
- Keep the existing Tools dialog and WIN-02 shortcut.
- Preserve unrelated working-tree files.

## Review Focus

- A PowerShell prompt or echoed command before the table must not create a fake record.
- A long path ending in `...` or `…` must not trigger path rules against incomplete text.
- Common third-party services under quoted Program Files paths must not become priority findings only because they run as LocalSystem.
- A Windows-looking filename outside its canonical directory must not become baseline-looking.
- Duplicate service names or command lines must be reported without losing either row.

---

### Task 1: Remove collector and enriched-audit workflow

**Files:**
- Delete: `site/public/tools/collect-service-audit.ps1`
- Delete: `tests/service-collector.test.mjs`
- Modify: `site/.vitepress/theme/components/ServiceReviewTool.vue`
- Modify: `site/.vitepress/theme/components/ServiceReviewFinding.vue`
- Modify: `site/.vitepress/theme/components.css`
- Modify: `tests/tools-popup.test.mjs`

**Interfaces:**
- Consumes: existing `reviewServiceOutput(input: string)` and `serviceReviewStatus(result)`.
- Produces: a single textarea workflow with `Review services` and `Clear`; no collector or enriched evidence UI.

- [ ] **Step 1: Write the failing UI test**

Update `tests/tools-popup.test.mjs` to assert that the reviewer contains the exact collection command and one textarea, and contains no `.ps1`, `type="file"`, `auditMetadata`, `Collected evidence`, ACL, signature, hash, DLL, or driver copy. Assert that `site/public/tools/collect-service-audit.ps1` does not exist.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm exec node --test tests/tools-popup.test.mjs`
Expected: FAIL because collector and file-import UI still exist.

- [ ] **Step 3: Remove the collector workflow**

Delete the collector and its dedicated test. Reduce `ServiceReviewTool.vue` to the table-first paste form, collection disclosure, summary, evidence-limitation note, findings, and baseline disclosure. Reduce `ServiceReviewFinding.vue` to the four observed facts, signals, and one read-only confirmation command. Remove collector-only CSS while preserving responsive table-only styles.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm exec node --test tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs`
Expected: PASS.

### Task 2: Expand table-only path and command heuristics

**Files:**
- Modify: `site/.vitepress/theme/tools/service-review.js`
- Modify: `tests/service-review.test.mjs`

**Interfaces:**
- Consumes: parsed records with `name`, `state`, `startName`, and `pathName`.
- Produces: classified records with `signals`, `score`, `priority`, `evidenceLimited`, and `followUp`.

- [ ] **Step 1: Write failing rule tests**

Add tests for user profile, Public, ProgramData, temp, recycle bin, Tasks, spool, and web-root paths; UNC, device, relative, environment, traversal, ADS, right-to-left override, double-extension, non-service payload, script host, encoded/download, hidden-window, policy-bypass, inline-command, and command-chaining signals. Add negative assertions for a quoted Program Files vendor service.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm exec node --test tests/service-review.test.mjs`
Expected: FAIL on the new signal IDs.

- [ ] **Step 3: Implement the path and command catalogue**

Add the new signal labels and deterministic rules to `classify(record)`. Do not run any path rule when evidence is truncated or quotes are unbalanced. Use score modifiers for privileged account, running state, and automatic start only when another signal exists.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm exec node --test tests/service-review.test.mjs`
Expected: PASS.

### Task 3: Expand account, built-in baseline, and inventory-wide checks

**Files:**
- Modify: `site/.vitepress/theme/tools/service-review.js`
- Modify: `tests/service-review.test.mjs`

**Interfaces:**
- Consumes: normalized records and per-record classifications from Task 2.
- Produces: conservative built-in matches plus duplicate-name and duplicate-command signals applied before final sorting.

- [ ] **Step 1: Write failing account and inventory tests**

Add tests for interactive user, local user, domain user, virtual service account, unexpected built-in account, stopped defense service, wrong built-in image, known image outside canonical location, duplicate names, and duplicate command lines. Add baseline tests for representative `svchost.exe`, `lsass.exe`, `spoolsv.exe`, `msiexec.exe`, `vssvc.exe`, and VMware service rows.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `pnpm exec node --test tests/service-review.test.mjs`
Expected: FAIL on the new account, mapping, or duplicate assertions.

- [ ] **Step 3: Implement account, baseline, and inventory checks**

Expand the built-in service image map conservatively from the supplied Windows inventory. Add account-context rules that distinguish built-in, virtual, managed, local, and domain accounts. Add a post-classification pass that annotates duplicate names and normalized command lines, then recomputes priority and sorting.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `pnpm exec node --test tests/service-review.test.mjs`
Expected: PASS.

### Task 4: Final integration and verification

**Files:**
- Modify: `site/.vitepress/theme/tools/service-status.js` only if status copy needs table-only cleanup.
- Modify: `tests/tools-accessibility.test.mjs` only if status expectations change.

**Interfaces:**
- Consumes: completed table-only reviewer from Tasks 1 through 3.
- Produces: buildable VitePress site with bounded accessible status copy.

- [ ] **Step 1: Add any failing integration assertion exposed by the full suite**

Pin the table-only status and absence of collector references if the existing integration tests do not already cover them.

- [ ] **Step 2: Run focused integration tests**

Run: `pnpm exec node --test tests/service-review.test.mjs tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs`
Expected: PASS.

- [ ] **Step 3: Run full verification**

Run: `pnpm test`
Expected: all tests pass.

Run: `pnpm build`
Expected: production build completes.

Run: `git diff --check`
Expected: no whitespace errors.

Run: `& 'C:\Users\joelw\.codex\skills\impeccable\scripts\impeccable.cmd' detect --json`
Expected: `[]`.

