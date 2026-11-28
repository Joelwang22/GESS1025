# SUID / SGID Tools Popup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a left-aligned checklist `Tools` launcher whose picker opens a checklist-styled, client-only port of Workbench's SUID / SGID reviewer.

**Architecture:** Port the Workbench parser, catalogue, file-role rules, and grouping code as browser-safe ESM modules so Node's existing test runner can exercise the same functions that Vue uses. Mount one Vue launcher in VitePress's `nav-bar-content-before` slot; it owns the picker/reviewer dialog state and composes a separate reviewer component. Keep all state transient and all processing local.

**Tech Stack:** VitePress 2, Vue 3, browser ESM, Node 22 test runner, existing checklist CSS tokens

**Spec:** `docs/superpowers/specs/2026-11-29-suid-sgid-tools-popup-design.md`

## Global Constraints

- Keep the feature static, fully client-side, offline-capable, and free of new runtime dependencies.
- Preserve the Workbench review limits, parsing, ordering, catalogue, file-role checks, grouping, explanations, and non-execution boundary.
- Use the checklist's existing field-binder tokens and light/dark themes; do not import Workbench's Minecraft styling.
- Cobalt remains navigation-only, amber remains replaceable-value-only, and results must not use success-state coloring.
- Do not alter imported checklist content or unrelated working-tree changes.
- Dialogs must support keyboard use, Escape, click-away dismissal, scroll containment, focus entry, and focus return.

## Review Focus

- A 501-line or over-100,000-character paste must return the existing validation error without partial results; covered in Task 1.
- Command output, diagnostics, malformed modes, symlinks, and path anomalies must remain visible without being misclassified as executable records; covered in Task 1.
- Metadata-rich SUID, SGID, writable, hard-linked, and Snap records must retain their structural distinctions and source line numbers; covered in Task 1.
- Closing with Escape, the close control, or the backdrop must return focus to `Tools`, while the picker-to-reviewer transition must focus the new view; covered in Task 2.
- On narrow screens and long result sets, the backdrop must stay fixed while the dialog body scrolls and retains reachable controls; covered in Task 2.

---

### Task 1: Port the review engine with parity tests

**Files:**
- Create: `site/.vitepress/theme/tools/suid-inventory.js`
- Create: `site/.vitepress/theme/tools/suid-file-roles.js`
- Create: `site/.vitepress/theme/tools/suid-review.js`
- Create: `site/.vitepress/theme/tools/suid-groups.js`
- Create: `tests/suid-review.test.mjs`

**Interfaces:**
- Consumes: Workbench `suidInventory.ts`, `suidFileRoles.ts`, `suidReview.ts`, and `suidGroups.ts` as the behavior source.
- Produces: `reviewSuidOutput(input: string): SuidReviewResult`, `groupSuidRows(lines): Array<Array<SuidReviewLine>>`, `SUID_REVIEW_MAX_CHARACTERS`, `SUID_REVIEW_MAX_LINES`, `SUID_REVIEW_SIGNAL_LABELS`, and `SUID_TECHNIQUE_LABELS`.

- [ ] **Step 1: Write failing engine parity tests**

Add Node tests for catalogue priority ordering, SUID versus SGID semantics, GNU `find -ls` metadata, writable custom files, malformed and command lines, Snap grouping without record loss, baseline handling, and both input limits.

- [ ] **Step 2: Run the engine test and confirm the missing-module failure**

Run: `node --test tests/suid-review.test.mjs`

Expected: FAIL because `site/.vitepress/theme/tools/suid-review.js` does not exist.

- [ ] **Step 3: Port the four pure modules as ESM**

Mechanically transpile the four Workbench TypeScript modules, retain their constants and copy, add explicit `.js` import extensions, and make no behavioral changes.

- [ ] **Step 4: Run the engine test and confirm it passes**

Run: `node --test tests/suid-review.test.mjs`

Expected: PASS with all review-engine cases green.

- [ ] **Step 5: Commit the engine slice**

```bash
git add tests/suid-review.test.mjs site/.vitepress/theme/tools
git commit -m "feat: port SUID SGID review engine"
```

### Task 2: Add the picker-first dialog and reviewer UI

**Files:**
- Create: `site/.vitepress/theme/components/ToolsLauncher.vue`
- Create: `site/.vitepress/theme/components/SuidReviewTool.vue`
- Modify: `site/.vitepress/theme/index.js`
- Modify: `site/.vitepress/theme/components.css`
- Modify: `site/.vitepress/theme/custom.css`
- Modify: `tests/site.test.mjs`
- Modify: `tests/layout-stability.test.mjs`

**Interfaces:**
- Consumes: Task 1's review exports and the existing VitePress `nav-bar-content-before` slot.
- Produces: `ToolsLauncher` as the sole top-bar entry point; a picker view; a reviewer view; transient input/results state; accessible dialog lifecycle and focus management.

- [ ] **Step 1: Write failing integration and layout assertions**

Assert that `index.js` mounts `ToolsLauncher` beside `SidebarToggle`; the launcher renders a `Tools` button and picker-first dialog; the picker exposes one `SUID / SGID review` option; the reviewer has paste, review, clear, back, and close controls but no run/send/execute/exploit control; Escape/backdrop/close paths call one close routine that restores focus; styles fix the backdrop, cap dialog height, scroll the body, and adapt to narrow screens.

- [ ] **Step 2: Run focused site and layout tests and confirm they fail for the absent components**

Run: `node --test tests/site.test.mjs tests/layout-stability.test.mjs`

Expected: FAIL on the new Tools launcher and modal assertions.

- [ ] **Step 3: Implement the Vue components and theme integration**

Create semantic Vue controls, use `Teleport` for the dialog, keep picker/reviewer state in `ToolsLauncher`, use the first actionable control as the entry focus target, lock page scrolling only while open, return focus on close, and render every Workbench review fact and disclosure in `SuidReviewTool`.

- [ ] **Step 4: Add checklist-native responsive styles**

Use existing `--rb-*` tokens for the top-bar button, backdrop, ruled picker row, dialog sheet, input, summary, findings, disclosures, focus rings, narrow screens, forced colors, and reduced motion. Do not introduce new semantic colors.

- [ ] **Step 5: Run focused tests and confirm they pass**

Run: `node --test tests/suid-review.test.mjs tests/site.test.mjs tests/layout-stability.test.mjs`

Expected: PASS.

- [ ] **Step 6: Run the Impeccable detector once on the finished UI**

Run: `C:\Users\joelw\.codex\skills\impeccable\scripts\impeccable.cmd detect --json site/.vitepress/theme/components/ToolsLauncher.vue site/.vitepress/theme/components/SuidReviewTool.vue site/.vitepress/theme/components.css site/.vitepress/theme/custom.css`

Expected: no blocking findings; address any finding that conflicts with the spec or existing design system.

- [ ] **Step 7: Run package verification**

Run: `pnpm test`

Expected: PASS.

Run: `pnpm build`

Expected: PASS and a static VitePress production build.

- [ ] **Step 8: Commit the UI slice**

```bash
git add site/.vitepress/theme/components/ToolsLauncher.vue site/.vitepress/theme/components/SuidReviewTool.vue site/.vitepress/theme/index.js site/.vitepress/theme/components.css site/.vitepress/theme/custom.css tests/site.test.mjs tests/layout-stability.test.mjs
git commit -m "feat: add SUID SGID tools popup"
```

