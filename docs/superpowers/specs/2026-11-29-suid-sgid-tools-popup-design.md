# SUID / SGID tools popup design

## Intent

Add the Workbench SUID / SGID reviewer to the checklist as an offline field
tool. The reviewer helps an operator triage pasted SUID and SGID inventory
without running commands, changing files, or sending data away from the page.

## Goals

- Add a left-aligned `Tools` button to the checklist top bar.
- Open a small tool picker first, with `SUID / SGID review` as its only current
  option.
- Open the reviewer in a larger popup after the operator selects that option.
- Preserve the Workbench review logic, catalogue, file-role checks, limits,
  ordering, grouping, explanations, and non-execution boundary.
- Restyle the interface for the checklist's existing field-binder design in
  light and dark themes.
- Support keyboard use, focus return, Escape, click-away dismissal, narrow
  screens, long pasted input, empty input, validation errors, and long results.

## Non-goals and anti-goals

- Do not embed or depend on the running Workbench application.
- Do not execute findings or add exploit controls.
- Do not add persistence, progress state, a backend, network requests, remote
  assets, or new runtime dependencies.
- Do not copy the Workbench Minecraft styling into the checklist.
- Do not change imported checklist content or unrelated navigation behavior.

## Constraints

The checklist is a static VitePress and Vue site deployed to GitHub Pages. The
feature must work after a static build and remain fully client-side. It must use
the established checklist tokens and components: warm paper or instrument
slate surfaces, neutral rules and controls, cobalt only for navigation, amber
only for replaceable values, and no success-state coloring. Existing unrelated
working-tree changes must remain untouched.

## Interaction and layout

The `Tools` button sits at the left side of the top bar's content area, after
the fixed sidebar control and before the existing right-side search and utility
controls. It uses the site's compact neutral-control styling and remains
available on desktop and mobile.

Selecting `Tools` opens a compact modal picker with a `Tools` heading and one
row, `SUID / SGID review`. The row names the tool and briefly says that it
reviews pasted file inventory locally. Selecting the row replaces the picker
with a larger, scrollable reviewer modal. A back control returns to the picker
without closing the modal. Closing from either view returns focus to the
`Tools` button.

The reviewer keeps the Workbench information hierarchy: explanation, pasted
inventory field, `Review lines` and `Clear` controls, validation alert, summary
counts, prominent findings, grouped Snap revisions, and a collapsed
baseline-looking section. Results use the checklist's ruled sheets and command
plate typography instead of Workbench pixels or game imagery.

## Approaches considered

1. **Native functional port, selected.** Copy the pure Workbench review modules
   and their data into the checklist, then present them through Vue components
   and checklist styles. This retains behavior and tests while keeping the site
   static and independent.
2. **Embed the Workbench reviewer.** Rejected because an iframe or cross-app
   link would require a separately running application, break offline static
   deployment, and create two visual systems in one workflow.
3. **Rewrite a smaller path-only reviewer.** Rejected because it would discard
   metadata-rich parsing, structural warnings, conservative baseline handling,
   grouping, limits, and the safety wording already covered by Workbench tests.

## Verification

Port the pure review tests first and confirm they fail before adding the copied
logic. Add component-level source assertions for picker-first behavior,
accessible dialog labels, keyboard dismissal, focus return, and the absence of
execution controls. Run the focused tests, layout-stability tests, the site
test suite, the Impeccable detector on changed UI files, and a production build.

