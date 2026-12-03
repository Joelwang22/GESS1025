# Two-stage Windows service review implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Surface non-baseline LocalSystem service executables such as `C:\bd\bd.exe`, then review matching token and filesystem ACL evidence without claiming exploitability from path data alone.

**Architecture:** Keep `service-review.js` responsible for inventory parsing and first-stage ranking. Add a focused `service-permission-review.js` module that builds a read-only PowerShell evidence command and reviews its versioned JSON output. Mount a small permission-review component inside each eligible service finding so evidence stays correlated with the service that generated it.

**Tech Stack:** Node.js 22+, JavaScript ES modules, Vue 3.5, VitePress 2 alpha, Node test runner, CSS.

**Spec:** `docs/superpowers/specs/2026-12-03-two-stage-service-review-design.md`

## Global constraints

- Keep the existing table, CSV, and JSON service-inventory inputs.
- Use only local browser processing. Do not upload evidence or execute host commands.
- Never infer writability from a pathname or label a service exploitable.
- Treat missing, truncated, malformed, mismatched, and unsupported evidence as unknown.
- Use SID matching and numeric `FileSystemRights` values so localized account names and enum strings do not control the result.
- The generated PowerShell command is read-only and must quote pasted service names and paths as single-quoted literals.
- Preserve the current input limits, keyboard access, and bounded live-region announcements.
- Do not modify or remove unrelated untracked workspace files.

## Review focus

- A matching deny ACE intersects a capability also granted by an allow ACE: report blocked or uncertain, never writable.
- An ACE uses an unmatched SID or the evidence omits token groups: do not treat the grant as applicable.
- Service and evidence paths differ only by case or slash style: compare them as normalized Windows paths while preserving the supplied text.
- The executable is missing, a reparse point, or its ACL collection failed: preserve the service lead and report incomplete evidence.
- An ACL grants only append, attributes, ownership, or permission changes: do not mislabel it as direct executable overwrite.

---

### Task 1: Generalize privileged service triage

**Files:**
- Modify: `site/.vitepress/theme/tools/service-review.js`
- Modify: `tests/service-review.test.mjs`

**Interfaces:**
- Consumes: existing normalized service records from `reviewServiceOutput(input)`.
- Produces: a `privileged-nonbaseline-image` signal on complete absolute local LocalSystem service images that are not canonical built-in services.
- Produces: unchanged `reviewServiceOutput(input)` result shape apart from the new signal and adjusted ranking.

- [ ] **Step 1: Write the failing Medjed regression test**

Add `flags a root-level LocalSystem vendor service for investigation without claiming writability` to `tests/service-review.test.mjs`. Review this record:

```js
{
  Name: "bd",
  State: "Running",
  StartName: "LocalSystem",
  PathName: "C:\\bd\\bd.exe",
}
```

Assert that the record has `privileged-nonbaseline-image`, has priority `investigate`, and no signal label or detail contains `writable`, `modifiable`, or `exploitable`.

- [ ] **Step 2: Add failing coverage for other install locations and protected baselines**

Add one table-driven test covering `C:\Vendor\svc.exe`, `D:\Apps\svc.exe`, and a quoted Program Files vendor path. Assert each receives `privileged-nonbaseline-image`. Extend the existing canonical Windows test to assert its records do not receive the new signal. Add a test proving relative, UNC, environment, truncated, and malformed paths do not receive it.

- [ ] **Step 3: Run the focused tests and verify the expected failures**

Run:

```bash
node --test --test-name-pattern="root-level|install locations|canonical Windows" tests/service-review.test.mjs
```

Expected: FAIL because `privileged-nonbaseline-image` does not exist and `bd` remains `context`.

- [ ] **Step 4: Implement the generalized signal**

In `service-review.js`:

- add the `privileged-nonbaseline-image` label;
- replace the Program Files-only `privileged-third-party` branch with a rule for complete absolute local paths under LocalSystem;
- exclude canonical built-in service/image pairs and paths already excluded by unresolved or malformed evidence;
- give the signal enough weight that a running LocalSystem record reaches `investigate`, while stopped records remain contextual unless another signal applies;
- keep stronger location and command signals unchanged.

Do not add an ACL or writable claim.

- [ ] **Step 5: Run the focused and complete service-review tests**

Run:

```bash
node --test tests/service-review.test.mjs
```

Expected: all service-review tests pass.

- [ ] **Step 6: Commit the triage change**

```bash
git add site/.vitepress/theme/tools/service-review.js tests/service-review.test.mjs docs/superpowers/specs/2026-12-03-two-stage-service-review-design.md docs/superpowers/plans/2026-12-03-two-stage-service-review.md
git commit -m "fix: surface privileged vendor service paths"
```

### Task 2: Build and review permission evidence

**Files:**
- Create: `site/.vitepress/theme/tools/service-permission-review.js`
- Create: `site/.vitepress/theme/tools/service-permission-status.js`
- Create: `tests/service-permission-review.test.mjs`
- Modify: `site/.vitepress/theme/tools/service-review.js`

**Interfaces:**
- Consumes: a stage-one record with `name`, `executable`, `startName`, and `evidenceLimited`.
- Produces: `buildServicePermissionCommand(record) -> string`.
- Produces: `reviewServicePermissionEvidence(input, expectedRecord) -> { error?: string, status?: "candidate" | "not-indicated" | "uncertain", service: object, checks: Array<{ id, outcome, detail }>, warnings: string[] }`.
- Produces: `servicePermissionStatus(result) -> string`, bounded to 140 characters.
- Adds `permissionCommand` to eligible stage-one records and an empty string to ineligible records.

- [ ] **Step 1: Write failing command-generation tests**

Create `tests/service-permission-review.test.mjs`. Assert that `buildServicePermissionCommand()`:

- includes schema version `1` and `ConvertTo-Json -Depth 8`;
- collects `StartMode`, current user SID, group SIDs, file ACL, and parent ACL;
- emits numeric `rightsValue` fields;
- uses `Get-Acl -LiteralPath` and performs no file creation, copy, move, removal, service control, or process execution;
- doubles single quotes in a service name and executable path containing `'`, `$()`, and semicolons rather than interpolating them.

- [ ] **Step 2: Run the command-generation test and verify it fails**

Run:

```bash
node --test --test-name-pattern="evidence command" tests/service-permission-review.test.mjs
```

Expected: FAIL because the module does not exist.

- [ ] **Step 3: Implement `buildServicePermissionCommand(record)`**

Create `service-permission-review.js` with `SERVICE_PERMISSION_SCHEMA_VERSION = 1` and the exported generator. The emitted JSON schema is:

```js
{
  schemaVersion: 1,
  service: { name, state, startMode, startName, pathName, executable },
  token: { userSid, groupSids },
  file: { path, exists, ownerSid, isReparsePoint, rules, error },
  parent: { path, exists, ownerSid, isReparsePoint, rules, error },
  errors: [],
}
```

Each rule contains `{ sid, type, rightsValue, isInherited, inheritanceFlags, propagationFlags }`. Catch collection failures into `error` or `errors`; do not suppress them.

- [ ] **Step 4: Run the command-generation test and verify it passes**

Run:

```bash
node --test --test-name-pattern="evidence command" tests/service-permission-review.test.mjs
```

Expected: PASS.

- [ ] **Step 5: Write failing evidence-analysis tests**

Add fixtures using SID `S-1-5-21-1-2-3-1001` for the user and `S-1-5-11` for Authenticated Users. Cover:

- file `WriteData` or `Modify` allow yields `direct-file-modification: indicated`;
- file `Delete` allow yields `file-deletion: indicated`;
- parent `CreateFiles` plus `DeleteSubdirectoriesAndFiles` yields `parent-replacement: indicated`;
- a matching deny intersecting the capability yields `blocked` and overall `uncertain`;
- read-only, append-only, attribute-only, owner-only, and permission-change-only rights do not indicate overwrite;
- unmatched SID, absent token groups, missing object, reparse point, collection error, malformed JSON, wrong schema, service mismatch, and path mismatch remain uncertain or return a bounded error;
- case and slash differences in an otherwise identical Windows path match;
- a privileged service plus indicated modification returns overall `candidate`, while a non-LocalSystem service does not.

- [ ] **Step 6: Run the analysis tests and verify they fail**

Run:

```bash
node --test --test-name-pattern="permission evidence|matching deny|path mismatch" tests/service-permission-review.test.mjs
```

Expected: FAIL because `reviewServicePermissionEvidence()` is not implemented.

- [ ] **Step 7: Implement `reviewServicePermissionEvidence(input, expectedRecord)`**

Use numeric `FileSystemRights` masks:

- `WriteData` or directory `CreateFiles`: `0x0002`;
- `DeleteSubdirectoriesAndFiles`: `0x0040`;
- `Delete`: `0x00010000`.

Treat `Modify` and `FullControl` as combinations that contain the required bits rather than special strings. Match ACEs only when their SID equals the user SID or one supplied group SID. If a matching deny intersects a capability, report `blocked` and do not let a matching allow upgrade it. Normalize drive-letter case, slash direction, repeated separators, quotes, and trailing separators for correlation only.

- [ ] **Step 8: Implement the bounded status helper and attach commands to stage-one records**

Create `service-permission-status.js` with `servicePermissionStatus(result)`. In `service-review.js`, import `buildServicePermissionCommand` and set `permissionCommand` only for complete absolute local records carrying `privileged-nonbaseline-image`.

- [ ] **Step 9: Run both tool test files**

Run:

```bash
node --test tests/service-review.test.mjs tests/service-permission-review.test.mjs
```

Expected: all tests pass.

- [ ] **Step 10: Commit the evidence engine**

```bash
git add site/.vitepress/theme/tools/service-review.js site/.vitepress/theme/tools/service-permission-review.js site/.vitepress/theme/tools/service-permission-status.js tests/service-review.test.mjs tests/service-permission-review.test.mjs
git commit -m "feat: review Windows service permission evidence"
```

### Task 3: Add the per-service permission interface

**Files:**
- Create: `site/.vitepress/theme/components/ServicePermissionReview.vue`
- Modify: `site/.vitepress/theme/components/ServiceReviewFinding.vue`
- Modify: `site/.vitepress/theme/components.css`
- Modify: `tests/tools-popup.test.mjs`
- Modify: `tests/tools-accessibility.test.mjs`

**Interfaces:**
- Consumes: `record.permissionCommand` and `record` from Task 2.
- Produces: `ServicePermissionReview.vue`, which owns one evidence textarea, review result, error, and live status for one service.
- Uses: `reviewServicePermissionEvidence(input, record)` and `servicePermissionStatus(result)`.

- [ ] **Step 1: Write failing interface tests**

Update `tests/tools-popup.test.mjs` to assert:

- `ServiceReviewFinding.vue` mounts `ServicePermissionReview` only when `record.permissionCommand` exists;
- the new component labels its read-only command as `Collect permission evidence`;
- it has one textarea labelled `Permission evidence for <service>`;
- it has `Review permissions` and `Clear permission evidence` actions;
- its copy says path location alone does not prove write access;
- no action is labelled Run, Send, Execute, or Exploit.

Update `tests/tools-accessibility.test.mjs` to assert the permission status helper emits one bounded message for candidate, uncertain, and not-indicated results.

- [ ] **Step 2: Run the interface tests and verify they fail**

Run:

```bash
node --test tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs
```

Expected: FAIL because `ServicePermissionReview.vue` and its status integration do not exist.

- [ ] **Step 3: Implement `ServicePermissionReview.vue`**

Use `useId()` for label association. Keep evidence state inside the component. On review, call `reviewServicePermissionEvidence`; show schema or correlation errors with `role="alert"`; otherwise render service facts, checks, warnings, and one `role="status"` live-region message. Clearing evidence must not clear the parent service inventory.

- [ ] **Step 4: Mount the component for eligible findings**

Import `ServicePermissionReview` in `ServiceReviewFinding.vue` and render it after the existing confirmation details when `record.permissionCommand` is non-empty. A new stage-one review must create new record objects so stale permission evidence is not associated with changed inventory.

- [ ] **Step 5: Add focused styles**

Extend `components.css` using the existing service-tool tokens. Keep the command horizontally scrollable, make the evidence textarea resizable, distinguish candidate, uncertain, and not-indicated outcomes without relying on color alone, and preserve the current narrow-screen action layout.

- [ ] **Step 6: Run component source, accessibility, and tool tests**

Run:

```bash
node --test tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs tests/service-review.test.mjs tests/service-permission-review.test.mjs
```

Expected: all tests pass.

- [ ] **Step 7: Commit the interface**

```bash
git add site/.vitepress/theme/components/ServicePermissionReview.vue site/.vitepress/theme/components/ServiceReviewFinding.vue site/.vitepress/theme/components.css tests/tools-popup.test.mjs tests/tools-accessibility.test.mjs
git commit -m "feat: add two-stage service permission review"
```

### Task 4: Document and verify the complete workflow

**Files:**
- Modify: `content/master-working-2026-11-21.working.132.md`
- Modify: `content/source.json`
- Modify: `tests/checklist.test.mjs`
- Generated: `site/generated/tasks/win-02.md`

**Interfaces:**
- Consumes: the completed reviewer and generated evidence command.
- Produces: WIN-02 guidance that opens the reviewer, explains the two stages, and routes confirmed writable candidates to WIN-04 without calling path-only findings writable.

- [ ] **Step 1: Write the failing checklist-content test**

In `tests/checklist.test.mjs`, extend the WIN-02 assertions to require wording that separates privileged-path triage from ACL confirmation and names both the exact executable and its parent directory as permission checks.

- [ ] **Step 2: Run the checklist test and verify it fails**

Run:

```bash
node --test --test-name-pattern="WIN-02" tests/checklist.test.mjs
```

Expected: FAIL because the authored checklist does not describe the second stage.

- [ ] **Step 3: Update WIN-02 guidance**

Edit the authored WIN-02 section to tell the operator:

- stage one surfaces privileged non-baseline service images;
- location is a lead, not permission evidence;
- stage two correlates token SIDs with file and parent ACLs;
- a write-capable result routes to WIN-04 for controlled backup and validation;
- uncertain or denied evidence remains on WIN-02 or pauses for coverage.

Keep the existing manual `Get-Acl` and `icacls` fallbacks.

- [ ] **Step 4: Stamp the edited source, run the checklist test, and generate the site**

Run:

```bash
pnpm stamp
node --test tests/checklist.test.mjs
pnpm generate
```

Expected: `content/source.json` receives the new source digest, the test passes,
and generation updates `site/generated/tasks/win-02.md` without errors.

- [ ] **Step 5: Run the complete test suite**

Run:

```bash
pnpm test
```

Expected: all tests pass with no warnings or failures.

- [ ] **Step 6: Build the production site**

Run:

```bash
pnpm build
```

Expected: VitePress production build completes successfully.

- [ ] **Step 7: Inspect the final diff and workspace scope**

Run:

```bash
git diff --check
git status --short
git diff --stat
```

Expected: no whitespace errors; only the planned reviewer, tests, docs, and generated checklist files are changed. Existing unrelated untracked files remain untouched.

- [ ] **Step 8: Commit the documentation and generated output**

```bash
git add content/master-working-2026-11-21.working.132.md content/source.json tests/checklist.test.mjs site/generated/tasks/win-02.md
git commit -m "docs: add service permission confirmation workflow"
```
