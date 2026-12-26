# LPRIV-16. Writable logrotate configuration

**Run this when:** the current user can write a file under `/etc/logrotate.d/` or can replace a configured rotation script.

## Confirm the rotation boundary

Writable logrotate configs:

```bash
ls -la /etc/logrotate.d
find /etc/logrotate.d -maxdepth 1 -type f -writable -ls 2>/dev/null
cat /etc/logrotate.conf 2>/dev/null | sed -n '1,80p'
```

**Look for:** a writable config or invoked script, an active rotation trigger, and evidence of the user that runs the relevant script. The presence of `su root` or a file under `/etc/logrotate.d/` alone does not prove that a new block will execute as root.

## Route only a verified rotation path

**If found:** establish the exact file, invoking identity, trigger, and reversible edit before [LPRIV-14](./lpriv-14). Do not force a rotation or add a generic block to a live configuration merely because the file is writable.

## Next by result

| Result | Next |
| --- | --- |
| Writable path, higher-privilege execution, and natural trigger are all verified | [LPRIV-14](./lpriv-14) for an exact reviewed proof and restoration; a verified identity change goes to [LPRIV-15](./lpriv-15). |
| Writability exists but trigger or execution identity is unknown | [LPRIV-05](./lpriv-05) for the job and [LPRIV-07](./lpriv-07) for its process. |
| Rotation runs as the current user or the path cannot be changed | Return to [LPRIV-06](./lpriv-06) for another observed writable path. |
