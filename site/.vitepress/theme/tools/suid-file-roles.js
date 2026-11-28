const FILE_ROLE_REVIEWED_ON = "2026-09-06";
const definitions = [
  [
    ["snap-confine"],
    "Snap confinement helper",
    "This snapd helper prepares confinement for a snap. Review the snapd package, installed revision, confinement mode, and intended permissions. A sandbox helper name does not establish that its local build is safe or vulnerable.",
    "https://snapcraft.io/docs/explanation/security/classic-confinement/"
  ],
  [
    ["polkit-agent-helper-1"],
    "Polkit authentication helper",
    "This privileged helper participates in polkit agent authentication. Review package provenance, PAM integration, and permissions; it is distinct from the pkexec launcher.",
    "https://polkit.pages.freedesktop.org/polkit/polkit-agents.html"
  ],
  [
    ["serv-u"],
    "Vendor file transfer application",
    "Serv-U is a vendor file transfer application. Establish its installed release, vendor provenance, service account, and intended installation permissions. A file timestamp does not identify its release.",
    "https://documentation.solarwinds.com/en/success_center/servu/content/servu-iug-install.htm"
  ],
  [
    ["unix_chkpwd"],
    "PAM authentication helper",
    "The PAM password-checking helper can be packaged setuid root or setgid shadow. Compare the exact installed path, owner, group, and permissions with the distribution package. It is an internal PAM helper, not a program to invoke during review.",
    "https://man7.org/linux/man-pages/man8/unix_chkpwd.8.html"
  ],
  [
    ["pam_timestamp_check"],
    "PAM timestamp helper",
    "This PAM helper checks authentication timestamp state. Review its package permissions and intended PAM integration; its presence does not establish authentication bypass.",
    "https://man7.org/linux/man-pages/man8/pam_timestamp_check.8.html"
  ],
  [
    ["wall", "write"],
    "Terminal messaging utility",
    "This terminal messaging utility communicates with user terminals. Review terminal-group access, packaging, and the installed build. A messaging role does not establish arbitrary file access.",
    "https://man7.org/linux/man-pages/man1/wall.1.html"
  ],
  [
    ["chage"],
    "Account aging utility",
    "This shadow-utils program manages account aging information. Compare the distribution's intended permission and group configuration before interpreting special bits.",
    "https://man7.org/linux/man-pages/man1/chage.1.html"
  ],
  [
    ["expiry"],
    "Account expiration helper",
    "This shadow-utils helper checks account expiration. Review package permissions and account-database access requirements.",
    "https://man7.org/linux/man-pages/man1/expiry.1.html"
  ],
  [
    ["crontab"],
    "Scheduling table utility",
    "This utility manages per-user scheduling tables. Review spool ownership, package permissions, and scheduler access policy without changing a scheduling table.",
    "https://man7.org/linux/man-pages/man1/crontab.1.html"
  ],
  [
    ["pppd"],
    "PPP service",
    "The PPP daemon manages point-to-point connections. Review the installed package, permitted users and groups, and configuration ownership. Its privileged role depends on local installation policy.",
    "https://man7.org/linux/man-pages/man8/pppd.8.html"
  ],
  [
    ["arping"],
    "Network diagnostic utility",
    "This utility sends ARP probes. Review whether the distribution uses capabilities or special permission bits for the installed implementation; the filename alone does not establish expected permissions.",
    "https://man7.org/linux/man-pages/man8/arping.8.html"
  ],
  [
    ["mount.cifs", "mount.smb3"],
    "SMB filesystem mount helper",
    "This cifs-utils helper handles SMB filesystem mounting. Review package provenance, mount policy, and configuration ownership. Keep any stored authentication material outside the review input.",
    "https://man7.org/linux/man-pages/man8/mount.cifs.8.html"
  ],
  [
    ["mount.nfs", "mount.nfs4"],
    "NFS filesystem mount helper",
    "This helper mounts NFS filesystems. Compare its package permissions, configured mount policy, and intended caller context.",
    "https://man7.org/linux/man-pages/man8/mount.nfs.8.html"
  ],
  [
    ["newuidmap"],
    "User namespace mapping helper",
    "This helper validates user-ID mappings for a user namespace. Review delegated ID ranges, package provenance, and namespace policy; a mapping is not host-wide root identity.",
    "https://man7.org/linux/man-pages/man1/newuidmap.1.html"
  ],
  [
    ["newgidmap"],
    "Group namespace mapping helper",
    "This helper validates group-ID mappings for a user namespace. Review delegated group ranges, package provenance, and namespace policy; a mapping is not an unrestricted host group grant.",
    "https://man7.org/linux/man-pages/man1/newgidmap.1.html"
  ]
];
const REVIEWED_FILE_ROLES = definitions.flatMap(
  ([names, family, explanation, source]) => names.map((name) => ({
    name,
    family,
    explanation,
    source: name === "write" ? "https://man7.org/linux/man-pages/man1/write.1.html" : source,
    reviewedOn: FILE_ROLE_REVIEWED_ON
  }))
);
const FILE_ROLE_BY_NAME = new Map(
  REVIEWED_FILE_ROLES.map((role) => [role.name, role])
);
const BASELINE_PATHS = {
  chfn: ["/usr/bin/chfn", "/bin/chfn"],
  chsh: ["/usr/bin/chsh", "/bin/chsh"],
  "dbus-daemon-launch-helper": [
    "/usr/lib/dbus-1.0/dbus-daemon-launch-helper",
    "/usr/libexec/dbus-daemon-launch-helper"
  ],
  expiry: ["/usr/bin/expiry"],
  fusermount: ["/usr/bin/fusermount", "/bin/fusermount"],
  fusermount3: ["/usr/bin/fusermount3", "/bin/fusermount3"],
  gpasswd: ["/usr/bin/gpasswd", "/bin/gpasswd"],
  mount: ["/usr/bin/mount", "/bin/mount"],
  newgrp: ["/usr/bin/newgrp", "/bin/newgrp"],
  passwd: ["/usr/bin/passwd", "/bin/passwd"],
  ping: ["/usr/bin/ping", "/bin/ping"],
  ping6: ["/usr/bin/ping6", "/bin/ping6"],
  "ssh-keysign": [
    "/usr/lib/openssh/ssh-keysign",
    "/usr/libexec/openssh/ssh-keysign",
    "/usr/lib/ssh/ssh-keysign"
  ],
  su: ["/usr/bin/su", "/bin/su"],
  sudo: ["/usr/bin/sudo", "/bin/sudo"],
  umount: ["/usr/bin/umount", "/bin/umount"],
  unix_chkpwd: ["/usr/sbin/unix_chkpwd", "/sbin/unix_chkpwd"]
};
function baselineGroups(name) {
  if (name === "unix_chkpwd" || name === "expiry")
    return ["root", "0", "shadow"];
  if (name === "dbus-daemon-launch-helper")
    return ["root", "0", "messagebus", "dbus", "systemd-resolve"];
  return ["root", "0"];
}
export {
  BASELINE_PATHS,
  FILE_ROLE_BY_NAME,
  FILE_ROLE_REVIEWED_ON,
  REVIEWED_FILE_ROLES,
  baselineGroups
};
