import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";

const repositoryRoot = path.resolve(import.meta.dirname, "..");
const read = (relativePath) => readFile(path.join(repositoryRoot, relativePath), "utf8");

test("the left side of the top bar mounts a picker-first Tools launcher", async () => {
  const [theme, launcher] = await Promise.all([
    read("site/.vitepress/theme/index.js"),
    read("site/.vitepress/theme/components/ToolsLauncher.vue"),
  ]);

  assert.match(theme, /import ToolsLauncher from/);
  assert.match(theme, /nav-bar-content-before[\s\S]*SidebarToggle[\s\S]*ToolsLauncher/);
  assert.match(launcher, />\s*Tools\s*</);
  assert.match(launcher, /aria-haspopup="dialog"/);
  assert.match(launcher, /aria-modal="true"/);
  assert.match(launcher, /SUID \/ SGID review/);
  assert.match(launcher, /Windows service review/);
  assert.match(launcher, /view === ['"]picker['"]/);
  assert.match(launcher, /selectTool\(['"]suid['"]\)/);
  assert.match(launcher, /selectTool\(['"]services['"]\)/);
});

test("WIN-02 opens the Windows service reviewer directly", async () => {
  const [generator, theme, launcher, shortcut, reviewer] = await Promise.all([
    read("scripts/checklist.mjs"),
    read("site/.vitepress/theme/index.js"),
    read("site/.vitepress/theme/components/ToolsLauncher.vue"),
    read("site/.vitepress/theme/components/ServiceReviewButton.vue"),
    read("site/.vitepress/theme/components/ServiceReviewTool.vue"),
  ]);

  assert.match(generator, /task\.id === "WIN-02"[\s\S]*<ServiceReviewButton \/>/);
  assert.match(theme, /app\.component\("ServiceReviewButton", ServiceReviewButton\)/);
  assert.match(shortcut, />\s*Review Windows service output\s*</);
  assert.match(shortcut, /tool: "services"/);
  assert.match(launcher, /\["services", "suid"\]/);
  assert.match(launcher, /<ServiceReviewTool/);
  assert.match(reviewer, /aria-label="Windows service inventory"/);
  assert.match(reviewer, />\s*Review services\s*</);
  assert.match(
    reviewer,
    /Get-CimInstance Win32_Service \|[\s\S]*Select-Object Name, State, StartName, PathName/,
  );
  assert.equal(reviewer.match(/<textarea\b/g)?.length, 1);
  assert.match(reviewer, /missing, truncated, or malformed/);
  assert.match(reviewer, /v-for="\(record, index\) in findings"/);
  assert.match(reviewer, /v-for="\(record, index\) in baseline"/);
  assert.match(reviewer, /:key="`\$\{record\.name\}-\$\{record\.sourceLine \?\? 'record'\}-\$\{index\}`"/);

  for (const removedCopy of [
    String.raw`\.ps1`,
    String.raw`type="file"`,
    "auditMetadata",
    "Collected evidence",
    "ACL",
    "signature",
    "SHA-256",
    "Hosted DLL",
    "driver",
  ]) {
    assert.doesNotMatch(reviewer, new RegExp(removedCopy, "i"));
  }

  await assert.rejects(
    access(path.join(repositoryRoot, "site/public/tools/collect-service-audit.ps1")),
  );
  assert.doesNotMatch(reviewer, /<button[^>]*>\s*(?:Run|Send|Execute|Exploit)(?:\s|<)/i);
});

test("service findings offer a local evidence-only permission review", async () => {
  const [finding, permissionReview] = await Promise.all([
    read("site/.vitepress/theme/components/ServiceReviewFinding.vue"),
    read("site/.vitepress/theme/components/ServicePermissionReview.vue"),
  ]);

  assert.match(finding, /import ServicePermissionReview from/);
  assert.match(
    finding,
    /<ServicePermissionReview[^>]*v-if="record\.permissionCommand"[^>]*:record="record"/,
  );
  assert.match(permissionReview, />\s*Collect permission evidence\s*</);
  assert.match(permissionReview, /:aria-label="`Permission evidence for \$\{record\.name\}`"/);
  assert.match(permissionReview, />\s*Review permissions\s*</);
  assert.match(permissionReview, />\s*Clear permission evidence\s*</);
  assert.match(permissionReview, /path location alone does\s+not prove write access/i);
  assert.match(permissionReview, /reviewServicePermissionEvidence\(evidenceInput\.value, record\)/);
  assert.match(permissionReview, /role="status"[\s\S]*aria-live="polite"/);
  assert.match(permissionReview, /role="alert"/);
  assert.doesNotMatch(
    permissionReview,
    /<button[^>]*>\s*(?:Run|Send|Execute|Exploit)(?:\s|<)/i,
  );
});

test("every dialog exit restores the Tools trigger and the review view has a back path", async () => {
  const launcher = await read("site/.vitepress/theme/components/ToolsLauncher.vue");

  assert.match(launcher, /function closeDialog/);
  assert.match(launcher, /returnFocusElement \?\? triggerRef\.value/);
  assert.match(launcher, /focusTarget\?\.focus\(\)/);
  assert.match(launcher, /event\.key === "Escape"[\s\S]*closeDialog\(\)/);
  assert.match(launcher, /@click\.self="closeDialog\(\)"/);
  assert.match(launcher, /aria-label="Close tools"[\s\S]*@click="closeDialog\(\)"/);
  assert.match(launcher, /@back="showPicker"/);
  assert.match(launcher, /data-tool-entry/);
});

test("tool drafts and reviewed outputs persist for the browser tab", async () => {
  const [launcher, services, suid, permissions] = await Promise.all([
    read("site/.vitepress/theme/components/ToolsLauncher.vue"),
    read("site/.vitepress/theme/components/ServiceReviewTool.vue"),
    read("site/.vitepress/theme/components/SuidReviewTool.vue"),
    read("site/.vitepress/theme/components/ServicePermissionReview.vue"),
  ]);

  assert.match(launcher, /provideToolsSession/);
  assert.match(launcher, /openDialog\(view\.value\)/);
  assert.match(launcher, /openDialog\(event\.detail\.tool/);

  for (const reviewer of [services, suid, permissions]) {
    assert.match(reviewer, /useToolsSession/);
    assert.match(reviewer, /reviewed/);
    assert.match(reviewer, /Saved in this browser tab until you clear it or close the tab\./);
  }

  assert.match(services, /session\.state\.services/);
  assert.match(services, /reviewServiceOutput\(input\.value\)/);
  assert.match(suid, /session\.state\.suid/);
  assert.match(suid, /reviewSuidOutput\(input\.value\)/);
  assert.match(permissions, /createPermissionDraftKey\(record\)/);
  assert.match(permissions, /delete session\.state\.permissions\[draftKey\]/);
  assert.match(permissions, /reviewServicePermissionEvidence\(evidenceInput\.value, record\)/);
});

test("LPRIV-04 opens the SUID reviewer directly from below its heading", async () => {
  const [generator, theme, launcher, shortcut] = await Promise.all([
    read("scripts/checklist.mjs"),
    read("site/.vitepress/theme/index.js"),
    read("site/.vitepress/theme/components/ToolsLauncher.vue"),
    read("site/.vitepress/theme/components/SuidReviewButton.vue"),
  ]);

  assert.match(generator, /task\.id === "LPRIV-04"[\s\S]*<SuidReviewButton \/>/);
  assert.match(theme, /app\.component\("SuidReviewButton", SuidReviewButton\)/);
  assert.match(shortcut, />\s*Review SUID \/ SGID output\s*</);
  assert.match(shortcut, /aria-haspopup="dialog"/);
  assert.match(shortcut, /checklist:open-tool/);
  assert.match(launcher, /addEventListener\("checklist:open-tool"/);
  assert.match(launcher, /\["services", "suid"\]\.includes\(event\.detail\?\.tool\)/);
  assert.match(launcher, /openDialog\(event\.detail\.tool/);
});

test("the SUID reviewer keeps local review controls and exposes no execution action", async () => {
  const reviewer = await read("site/.vitepress/theme/components/SuidReviewTool.vue");

  for (const removedCopy of [
    "Paste a SUID or SGID file search",
    "When to use this review",
    "SUID search output or metadata-rich listing",
    "GNU <code>find -ls<\/code> output retains mode",
  ]) {
    assert.doesNotMatch(reviewer, new RegExp(removedCopy));
  }
  assert.match(reviewer, /aria-label="SUID or SGID inventory"/);
  assert.match(reviewer, />\s*Review lines\s*</);
  assert.match(reviewer, />\s*Clear\s*</);
  assert.match(reviewer, /reviewSuidOutput\(input\.value\)/);
  assert.match(reviewer, /class="suid-review-status"[\s\S]*role="status"[\s\S]*aria-live="polite"/);
  assert.doesNotMatch(reviewer, /class="suid-results"[^>]*aria-live/);
  assert.match(reviewer, /Baseline-looking/);
  assert.doesNotMatch(reviewer, /<button[^>]*>\s*(?:Run|Send|Execute|Exploit)(?:\s|<)/i);
});
