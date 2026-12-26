# Checklist editing guidance

This repository publishes a finding-driven checklist for many boxes. Treat a
lab session as evidence that a step needs work, not as a template to copy into
the site.

## Before changing a task

- Find the page the reader actually uses. `generated/tasks/<id>.html` comes
  from the maintained snapshot in
  `content/master-working-2026-11-21.working.132.md`, except the published
  `LPRIV-01` through `LPRIV-20` pages, which come from
  `content/linux-privilege/lpriv-*.md`. Similar task names in the snapshot and
  the operator pages do not imply identical content.
- Check the current task's entry condition, commands, result routes, and
  neighboring tasks before editing. Verify a claimed command against the
  generated page, not merely a similarly named source file.
- State the missing decision or transition first. Add a command only when it
  answers that decision and its prerequisites are clear.

## Write reusable operator steps

- Start from an observed identity, service, path, file, hash, or permission.
  Use placeholders for target-specific values. Never bake a box's username,
  device name, application directory, hash filename, or flag path into general
  instructions.
- Give the reader a way to identify the right input and verify the result.
  Distinguish a clue from proof, and route both success and relevant failure to
  the next task. Avoid commands that silently assume a mount, device, shell,
  hash format, credential reuse, or privilege transition.
- Keep each `LPRIV` page's "Next by result" table tied to its actual checks.
  Include the no-lead or blocked result, and link a technique only when its
  entry condition is satisfied. Page order is not a substitute for a route.
- Keep examples conditional. A common default such as RockYou may be the first
  wordlist, but the hash mode and input file must come from observed evidence;
  say what to do if the default is unavailable or exhausted.
- Check commands against the shell and tool versions named by the task. In
  particular, `/bin/sh` may not support `pipefail`; a symbolic link's mode does
  not establish access to its target; Hashcat's `--username` requires a
  `username:hash` input line.
- Prefer bounded, relevant reads over whole-host searches or dumps. Keep
  credentials, hashes, and captured output out of the repository and published
  pages.

## Verify and publish

- Edit the authored source, never `site/generated/` or
  `site/.vitepress/generated/`; generation replaces both directories.
- After a snapshot edit, run `pnpm stamp` to update its pinned hash and counts.
  Run `pnpm test` and then `pnpm build` **sequentially**: both may regenerate
  the same directories, so parallel runs can collide. Inspect the generated
  page for the intended wording and links.
- Before committing, review the diff and stage only task-related files. Leave
  unrelated workspace changes alone.
- When publication is requested, push the tested change to `main`, confirm the
  Pages workflow succeeds, and check the live task page. A successful local
  build or push alone does not prove the published page changed.
