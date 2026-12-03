# Failure-safe WIN-04 design

## Intent

Make WIN-04 a short, reusable service-binary replacement workflow that either
reaches its trigger with a recoverable original binary or stops without leaving
the service path broken. It must handle the two failures observed on Medjed:
overwriting a running executable can produce a sharing violation, and a
low-privileged token may lack service stop/start rights.

## Chosen approach

Keep WIN-04 general. Replace the copy-overwrite procedure with a same-directory
rename transaction:

1. Rename the original service executable to a unique held-original path.
2. Move the already staged payload into the now-empty service path.
3. If payload placement fails, immediately move the held original back.

The rename is the backup. It preserves the original file on the same volume, so
WIN-04 does not need repeated file hashes. If Windows will not rename the open
image, the first mutation fails before the service path changes and the task
routes back to coverage instead of improvising around the lock.

## Entry contract

WIN-04 consumes evidence already collected by WIN-02 and WIN-06. It does not
repeat service enumeration, ACL listings, group membership, product attribution,
or architecture detection. The operator must already have:

- exact service name, executable path, and parent directory;
- the service account and start mode;
- a write-capable file or parent ACL result for the current token;
- the executable architecture;
- an allowed trigger: service restart rights, or automatic start plus an
  authorized reboot path on a disposable lab.

Missing entry evidence routes to WIN-02 or WIN-06 before mutation.

## Streamlined workflow

- Generate one payload matching the architecture reported by WIN-06. WIN-04
  names an x86 and x64 choice instead of hardcoding x64.
- Stage it under a fresh path outside the service executable path.
- Start the listener before mutation.
- Require both the held-original path and recovery-payload path to be absent.
- Run one guarded PowerShell transaction with `-ErrorAction Stop`:
  rename the original, place the payload, and roll back automatically if the
  second operation fails.
- Confirm only that the expected original, held-original, and stage paths are in
  the required state. Do not print or compare hashes.
- Trigger by restart only when service control is available. Otherwise reboot
  only when the service is automatic and the lab permits the current token to
  reboot it.
- From the new token, restore by renaming the active payload aside and moving the
  held original back. Delete the staged and displaced payload only after the
  original path exists again.

## Failure routes

- Original rename denied or blocked: no mutation; return to WIN-02 or
  PAUSE-COVERAGE with the exact error.
- Payload placement fails and rollback succeeds: original restored; return to
  PAUSE-COVERAGE.
- Payload placement fails and rollback fails: preserve every file and route to
  PAUSE-RECOVERY.
- Trigger unavailable: restore before leaving WIN-04.
- Trigger produces no new token: restore, then PAUSE-COVERAGE.
- Restoration cannot move the active payload: preserve the held original and
  route to PAUSE-RECOVERY.

## Safety boundary

The task cannot guarantee that arbitrary Windows services are exploitable.
File-sharing modes, service ACLs, payload compatibility, and reboot policy remain
host facts. WIN-04 guarantees a bounded attempt: either the guarded rename and
placement complete, or the task stops with an intact or explicitly retained
recovery copy.

## Documentation and tests

Update the authored WIN-04 working and explanation sections, stamp the source,
and regenerate the site. Checklist tests must reject the old `Copy-Item -Force`
overwrite and fixed x64 payload, and require architecture matching, guarded
rename/place/rollback, trigger gates, and concrete restore routing.
