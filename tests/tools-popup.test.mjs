import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  assert.match(launcher, /view === ['"]picker['"]/);
  assert.match(launcher, /selectTool\(['"]suid['"]\)/);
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
  assert.match(launcher, /event\.detail\?\.tool !== "suid"/);
  assert.match(launcher, /openDialog\("suid"/);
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
