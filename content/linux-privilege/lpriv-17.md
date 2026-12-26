# LPRIV-17. MOTD script execution context

**Run this when:** `/etc/update-motd.d/` or a script under it is writable.

## Confirm the PAM trigger

Writable MOTD scripts, PAM hook:

```bash
ls -la /etc/update-motd.d 2>/dev/null
find /etc/update-motd.d -maxdepth 1 -type f -writable -ls 2>/dev/null
cat /etc/pam.d/sshd 2>/dev/null | grep -n pam_motd
```

**Look for:** a writable executable script invoked by `pam_motd` on SSH login, and the identity that actually runs it. A normal login executes the script as the logging-in user and does not establish root execution.

## Route by the observed login identity

**If found:** keep the exact login trigger and current user. Treat a same-user result as a negative privilege finding. Only an independently evidenced higher-privilege login consumer would justify reviewing a reversible proof at [LPRIV-14](./lpriv-14).

## Next by result

| Result | Next |
| --- | --- |
| Script runs as the same login user | Return to [LPRIV-06](./lpriv-06) for a different observed path; no identity boundary changed. |
| Higher-privilege consumer and trigger are independently verified | [LPRIV-14](./lpriv-14) for the exact proof and recovery plan. |
| Script is not invoked or cannot be changed | [LPRIV-07](./lpriv-07) for another live consumer. |
