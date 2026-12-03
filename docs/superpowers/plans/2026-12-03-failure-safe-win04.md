# Failure-safe WIN-04 implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace WIN-04's overwrite-first service workflow with a short, architecture-aware rename transaction that rolls back a failed payload placement and gives exact trigger and recovery routes.

**Architecture:** Keep the change in the authored checklist snapshot. WIN-04 consumes service, ACL, trigger, and architecture evidence from WIN-02 and WIN-06, then performs one guarded same-directory rename and payload placement. The existing stamp and generation commands propagate the edited source to the site.

**Tech stack:** Markdown checklist source, Node.js test runner, VitePress generator, PowerShell command examples

**Spec:** `docs/superpowers/specs/2026-12-03-failure-safe-win04-design.md`

## Global constraints

- Work directly on `main` because the user explicitly requested it.
- Do not repeat service enumeration, ACL inspection, group membership, product attribution, architecture detection, or hash verification in WIN-04.
- Keep both x86 and x64 payload choices and require the operator to select the architecture already reported by WIN-06.
- Start the listener before changing the service path.
- Use a same-directory held-original path, `-ErrorAction Stop`, and automatic rollback when payload placement fails.
- Restart only when service control is available. Otherwise permit reboot only for an automatic service in the authorized disposable lab.
- Preserve recovery files on uncertain failure and route them to PAUSE-RECOVERY.
- Do not change WIN-05 as part of this upgrade.

## Review focus

- The original executable cannot be renamed while running. WIN-04 must stop before changing the service path.
- Payload placement fails after the original rename. The catch block must restore the original and report whether rollback succeeded.
- The token lacks service control. WIN-04 must not tell the operator to run a guaranteed-failing stop/start command.
- The service is not automatic. Reboot must not be presented as a valid trigger.
- Restoration cannot displace the active payload. The held original must remain intact and the route must be PAUSE-RECOVERY.

---

### Task 1: Replace WIN-04 with the guarded transaction

**Files:**
- Modify: `tests/checklist.test.mjs`
- Modify: `content/master-working-2026-11-21.working.132.md:1639`
- Modify through `pnpm stamp`: `content/source.json`
- Modify through `pnpm stamp`: `site/about/source.md`
- Modify through `pnpm stamp`: `tests/site.test.mjs`

**Interfaces:**
- Consumes: WIN-02's service name, path, service account, start mode, ACL result, and trigger evidence; WIN-06's executable architecture.
- Produces: the authored WIN-04 working body and explanation consumed by `parseChecklist()` and `pnpm generate`.

- [ ] **Step 1: Add the failing WIN-04 contract test**

Add `WIN-04 uses a guarded service-binary rename transaction` to `tests/checklist.test.mjs`. Parse the real snapshot and assert that WIN-04:

- names WIN-02 and WIN-06 as its entry evidence;
- offers `windows/shell_reverse_tcp` and `windows/x64/shell_reverse_tcp` as architecture-matched alternatives;
- starts `nc -lvnp '<PORT>'` before the mutation block;
- uses `<FILE_PATH>.win04-original`, `<FILE_PATH>.win04-payload`, `Move-Item`, `-ErrorAction Stop`, `try`, and `catch`;
- restores the held original inside the placement-failure path;
- gates restart on service-control rights and reboot on automatic start plus lab authorization;
- gives a concrete restore block and routes unresolved recovery to PAUSE-RECOVERY;
- omits `Get-FileHash`, `[IO.File]::Copy`, `Copy-Item -LiteralPath '<STAGE>' -Destination '<FILE_PATH>' -Force`, `whoami /groups`, `icacls`, and `sc.exe qc`.

- [ ] **Step 2: Run the focused test and verify RED**

Run: `node --test --test-name-pattern="WIN-04 uses a guarded service-binary rename transaction" tests/checklist.test.mjs`

Expected: FAIL because the current WIN-04 still uses a hash-checked copy and unconditional overwrite/restart.

- [ ] **Step 3: Rewrite the authored WIN-04 working body and explanation**

Keep the operator flow compact:

1. State the entry contract from WIN-02 and WIN-06.
2. Show one x86/x64 payload selection block and start the server and listener.
3. Stage the payload.
4. Run one PowerShell preflight and guarded rename/place transaction. Reject pre-existing recovery paths, rename the original in place, move the stage into the service path, and roll back the original if placement fails.
5. Show trigger routing for restart rights versus automatic-start authorized reboot.
6. Show one elevated restore transaction that moves the active payload to the recovery-payload path, restores the original, and removes payload artifacts only after restoration succeeds.
7. Route missing entry evidence or unavailable triggers to WIN-02 or PAUSE-COVERAGE, and unresolved file recovery to PAUSE-RECOVERY.

Update the WIN-04 explanation to state why rename replaces copy/hash and how the rollback bounds failure.

- [ ] **Step 4: Run the focused test and verify GREEN**

Run: `node --test --test-name-pattern="WIN-04 uses a guarded service-binary rename transaction" tests/checklist.test.mjs`

Expected: PASS.

- [ ] **Step 5: Stamp the edited source and regenerate the site**

Run: `pnpm stamp && pnpm generate`

Expected: the source hash updates and generation reports 240 public tasks across 48 public modules.

- [ ] **Step 6: Run the complete verification suite**

Run: `pnpm test && pnpm build`

Expected: all tests pass and VitePress builds without errors.

- [ ] **Step 7: Commit the upgrade**

Stage only the plan, spec, checklist source, test, and stamp-managed files. Do not stage the unrelated `lpriv04-desktop-dark.png`, `outputs/`, `progress/`, or `work/` paths.

Commit message: `docs: make WIN-04 failure-safe`
