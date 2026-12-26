# LPRIV-08. Credentials, configuration, and SSH keys

**Run this when:** a user, application, process, or service points to readable configuration or account material.

Current account's history:

```bash
for f in ~/.bash_history ~/.zsh_history ~/.mysql_history ~/.psql_history; do
  test -r "$f" && printf '\n== %s ==\n' "$f" && sed -n '1,200p' "$f"
done
find /home -xdev -maxdepth 4 -type f -readable -name '.*history' -ls 2>/dev/null
```

**Look for:** passwords, usernames, internal hosts, database commands, private paths, and commands run by another account.

**If found:** a plausible normal-user credential goes to [LPRIV-15](./lpriv-15) only after an authorized account switch succeeds. A service lead routes to [LPRIV-07](./lpriv-07).

## Find likely configuration and backups

When the application directory is already known, list it and its observed
configuration subdirectory with `ls -la -- '<OBSERVED_DIRECTORY>'` before
searching by filename. Hidden or application-specific account and config files
may not match the patterns below. Inspect one relevant readable file rather
than treating a negative filename search as evidence that no credentials exist.

Readable config and backups:

```bash
find /var/www /opt /srv /home -xdev -type f -readable \
  \( -name '*.conf' -o -name '*.config' -o -name '*.ini' -o -name '.env' \
     -o -name '*.yml' -o -name '*.yaml' -o -name '*.bak' -o -name '*.old' \
     -o -name 'wp-config.php' -o -name 'config.php' -o -name 'settings.php' \
     -o -name 'configuration.php' \) \
  -ls 2>/dev/null
```

Search inside one relevant directory, not the whole filesystem:

Search inside one app directory:

```bash
grep -RniE 'password|passwd|secret|token|credential|api[_-]?key' '<APPLICATION_DIRECTORY>' 2>/dev/null
```

Keep the source path with every value. A readable secret is a lead, not proof that another service or local account accepts it.

**If found:** local database client access may expose a delegated shell case in [LPRIV-03](./lpriv-03). Writable configuration routes to [LPRIV-06](./lpriv-06).

## Inspect SSH material

Keys and known hosts:

```bash
find /home /root /opt /var/www -xdev -type f \
  \( -name 'id_rsa' -o -name 'id_ed25519' -o -name 'authorized_keys' -o -name '*.pem' -o -name '*.key' \) \
  -ls 2>/dev/null
find /home -xdev -type d -name '.ssh' -ls 2>/dev/null
ls -la ~/.ssh 2>/dev/null
sed -n '1,200p' ~/.ssh/authorized_keys 2>/dev/null
sed -n '1,200p' ~/.ssh/known_hosts 2>/dev/null
ssh-keygen -lf '<READABLE_PUBLIC_OR_PRIVATE_KEY>' 2>/dev/null
```

**Look for:** readable private keys, permitted usernames, reused keys, and internal hostnames. Verify the target host key before any SSH login. Copy a relevant key back to Kali with [XFER-02](./xfer-02) before using it.

**If nothing stands out:** continue to [LPRIV-09](./lpriv-09).

## Next by result

| Result | Next |
| --- | --- |
| Captured password hash | [PASS-02](./pass-02.md) for offline identification and one selected wordlist. |
| Plaintext credential or key | Validate it against its observed account or service; a changed identity goes to [LPRIV-15](./lpriv-15). |
| Writable configuration consumed at higher privilege | [LPRIV-06](./lpriv-06), then [LPRIV-07](./lpriv-07) for the consumer. |
| No usable credential in the inspected files | [LPRIV-09](./lpriv-09); do not infer that every config was searched. |
