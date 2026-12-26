# LPRIV-20. Disk group read of a protected file

**Run this when:** `id` shows `disk`, or a block device is readable by the current user, and an exact file on a local filesystem is relevant to the next step.

## Confirm the block-device boundary

Filesystem containing the observed file:

```bash
id
findmnt -T '<EXACT_RELEVANT_FILE>' -no SOURCE,FSTYPE
lsblk -o NAME,PATH,FSTYPE,MOUNTPOINT
```

**Look for:** the source and filesystem type of the mount containing the exact file. Match that source to the full `PATH` in `lsblk`. An `LVM2_member` partition contains a logical volume; use the mapped filesystem device, not the containing partition. If the mount is not backed by a local ext2/3/4 block device, this `debugfs` procedure does not apply.

Resolved device permissions:

```bash
ls -lL -- '<EXACT_FILESYSTEM_DEVICE>'
```

The symlink's own mode is not the block device's mode. Continue only if the current identity can read the resolved device.

## Verify the filesystem, then read one protected file

**If found:** choose a known readable file on that same filesystem. Compare its `debugfs` output with the live file to confirm the device and internal path. `debugfs` is read-only unless `-w` is specified.

Verify a known file:

```bash
debugfs -R 'cat <KNOWN_FILE_ON_THIS_FILESYSTEM>' '<EXACT_FILESYSTEM_DEVICE>'
```

If the contents match, read only the exact file relevant to the current lead.

Read protected file:

```bash
debugfs -R 'cat <EXACT_RELEVANT_FILE>' '<EXACT_FILESYSTEM_DEVICE>'
```

**Look for:** only the evidence that motivated this file read. A captured password hash goes to [PASS-02](./pass-02.md); a recovered credential is tested only against its observed account or service, then a changed identity goes to [LPRIV-15](./lpriv-15.md). If the read fails, recheck the mount, device, and path before drawing a conclusion. `disk` may also grant write access to the device; leave `debugfs -w` unused.

## Next by result

| Result | Next |
| --- | --- |
| Verified read yields a relevant password hash | [PASS-02](./pass-02.md) for the observed format; an authorized identity change goes to [LPRIV-15](./lpriv-15.md). |
| Device is unreadable, filesystem unsupported, or verification differs | Recheck the exact mount at [LPRIV-10](./lpriv-10); do not infer the target file is absent. |
| File is readable but contains no useful lead | Return to the evidence that selected the file, or [LPRIV-02](./lpriv-02) for another account or application lead. |
