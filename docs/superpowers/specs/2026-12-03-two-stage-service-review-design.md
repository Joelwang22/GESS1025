# Two-stage Windows service review design

## Intent

The Windows service reviewer should surface privileged third-party service
executables wherever vendors install them, including root-level directories
such as `C:\bd`. It should then accept host evidence before describing a file
or parent directory as writable by the current token.

The change is for operators reviewing Windows privilege-escalation leads. It
must prevent the two failures at opposite ends of this problem: hiding a useful
service because its path does not match a short location list, and claiming a
path is writable without ACL evidence.

## Goals

- Keep the existing four-column service inventory as the fast first stage.
- Surface every non-baseline LocalSystem executable as a review candidate,
  including root-level vendor directories and non-system drives.
- Keep canonical built-in Windows services out of that candidate set.
- Generate a bounded PowerShell evidence command for one selected service.
- Accept the generated JSON and correlate it with the original service name and
  executable path.
- Review the current user SID, token group SIDs, service facts, file ACL, and
  parent-directory ACL.
- Distinguish direct file modification from replacement through the parent
  directory.
- Explain uncertainty rather than treating missing, malformed, mismatched, or
  incomplete evidence as safe.
- Preserve keyboard access, status announcements, input limits, and local-only
  browser processing.

## Non-goals

- The reviewer will not claim that a service is exploitable or malicious.
- It will not infer permissions from a pathname.
- It will not attempt to reproduce the Windows Authz engine. Conditional ACEs,
  restricted tokens, integrity levels, privileges, reparse behavior, open-file
  sharing, and endpoint security can still affect the real access check.
- It will not modify a target file or directory to test access.
- Service-object DACLs, registry permissions, DLL search-order review, and
  scheduled tasks remain separate review paths.
- It will not require a downloaded collector or send evidence to a server.

## Approaches considered

### Broader path heuristics only

Flagging privileged services outside Windows directories would catch `C:\bd`,
but it could never prove that the operator can modify the executable. This is a
useful first-stage rule, not a complete reviewer.

### Full ACL collector

A dedicated collector could inspect more host state, but it would replace the
current paste-first workflow and add deployment friction to a quick triage
tool.

### Chosen: two-stage review

The first stage remains quick and conservative. The second stage is optional
and evidence-backed. This catches unusual installation paths without confusing
location with permission.

## Stage one: service triage

The existing parser continues to accept aligned PowerShell tables, CSV, and
JSON. A new `privileged-nonbaseline-image` signal applies when all of these are
true:

- the service account is LocalSystem;
- the command line resolves to a complete absolute local executable path;
- the row is not a canonical built-in service and image combination;
- the path is not missing, truncated, malformed, relative, a UNC path, or an
  unresolved environment path.

The signal is an `Investigate` lead when combined with a running service. It
does not say that the executable is writable. Existing stronger signals, such
as a user-profile path, temporary path, masquerading image, or unexpected
built-in image, retain their higher ranking.

The existing `privileged-third-party` Program Files rule is folded into this
general rule so that `C:\Program Files\Vendor\agent.exe`, `C:\bd\bd.exe`, and
`D:\Apps\agent.exe` receive consistent treatment. Canonical Windows services
remain baseline-looking when no other rule fires.

Stage one should collect `StartMode` when structured JSON includes it. The
four-column table remains supported, so an absent start mode is unknown rather
than an error.

## Evidence command

Each eligible finding exposes one PowerShell command block. The command uses
the already-parsed service name and executable path as single-quoted literals.
It gathers:

- `Name`, `State`, `StartMode`, `StartName`, and `PathName` from
  `Win32_Service`;
- the current user SID and group SIDs from `WindowsIdentity`;
- existence, resolved full path, owner, and access rules for the executable;
- the same fields and rules for its parent directory;
- SID values, access-control type, rights, inheritance, and propagation data
  for each ACE;
- collection errors as explicit fields rather than omitted data.

The command emits one JSON object with `ConvertTo-Json -Depth 8`. It performs
read-only inspection and does not create or alter files.

PowerShell literals must escape single quotes. The generated command must not
interpolate service names or paths supplied by pasted input.

## Stage two: permission evidence

The results view gains an optional `Confirm permissions` section with a second
textarea. The operator pastes the generated JSON and submits it independently
of the service inventory.

The parser validates:

- schema version;
- service name and executable path match the selected stage-one record;
- current user and group SID arrays are present;
- file and parent objects identify the expected paths;
- every ACE has a SID, allow or deny type, and parseable rights.

The reviewer compares ACE SIDs with the current user and group SIDs. It reports
separate findings for:

- direct executable modification indicated by `WriteData`, `Modify`, or
  `FullControl`;
- executable deletion indicated by `Delete`, `Modify`, or `FullControl`;
- parent creation or replacement indicated by relevant directory create,
  delete-child, `Modify`, or `FullControl` rights;
- a matching deny ACE that makes the result uncertain or blocked;
- owner-only, read-only, metadata-only, unmatched, or incomplete evidence.

The output wording is deliberately bounded: `ACL indicates modification for
the supplied token`, `matching deny requires manual confirmation`, or `no
matching write grant was found`. It never reports `exploitable`.

The evidence result also displays the privileged consumer facts. A useful
candidate requires both a privileged service identity and write-capable ACL
evidence. Automatic start is trigger context, not proof of write access.

## Interface

The first textarea and review action remain unchanged. Results gain:

- a general privileged non-baseline explanation;
- a service-specific evidence command;
- an optional permission-evidence textarea and `Review permissions` action;
- a compact evidence result attached to the matching service finding;
- clear error text for malformed or mismatched evidence.

Changing the original service inventory clears both review stages. Clearing
permission evidence leaves the service review intact. The status region emits
one bounded message after each completed review.

## Testing

Tests are written before production changes and cover:

- `bd`, running as LocalSystem from `C:\bd\bd.exe`, reaches `Investigate` and
  emits no writable claim before evidence;
- privileged executables under other root-level directories and drives receive
  the same candidate signal;
- canonical Windows services remain baseline-looking;
- Program Files vendor services remain contextual or investigative without a
  vulnerability verdict;
- missing, truncated, relative, UNC, environment, and malformed paths keep
  their existing stronger or unknown classifications;
- the generated PowerShell command quotes hostile service names and paths;
- valid file-write, file-delete, and parent-replacement ACL evidence;
- matching deny ACEs, unmatched SIDs, read-only rights, malformed JSON,
  collection errors, and mismatched service evidence;
- UI presence, labels, keyboard behavior, clearing behavior, and bounded status
  announcements;
- the full repository test suite and production build.

## Success criteria

Pasting the Medjed service row must surface `bd` for investigation. Pasting
matching ACL evidence that grants the current token modification rights must
identify it as a writable privileged-service candidate while retaining the
manual-confirmation caveat. Ordinary canonical Windows services must not move
out of the baseline bucket solely because they run as LocalSystem.
