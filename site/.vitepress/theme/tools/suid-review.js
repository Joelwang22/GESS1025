import {
  GTFOBINS_SUID_BY_BINARY,
  SUID_CATALOGUE_REVIEWED_ON
} from "./suid-inventory.js";
import {
  BASELINE_PATHS,
  baselineGroups,
  FILE_ROLE_BY_NAME
} from "./suid-file-roles.js";
const SUID_REVIEW_MAX_CHARACTERS = 5e4;
const SUID_REVIEW_MAX_LINES = 500;
const SUID_RULESET_REVIEWED_ON = SUID_CATALOGUE_REVIEWED_ON;
const SUID_REVIEW_SIGNAL_LABELS = {
  "catalogue-match": "Pinned catalogue match",
  "runtime-alias": "Normalized runtime alias",
  "missing-file-metadata": "Mode and owner not supplied",
  "group-or-other-writable": "Group- or other-writable executable",
  "extended-acl-present": "Extended ACL marker present",
  "multiple-hard-links": "Multiple hard-link names reported",
  "non-standard-location": "Non-standard executable location",
  "non-root-owner": "Non-root ownership boundary",
  "mode-without-setuid": "Observed mode does not show SUID",
  "non-regular-object": "Observed object is not a regular file",
  "script-like-name": "Script-like or wrapper-like filename",
  "path-anomaly": "Path needs canonicalization",
  "unknown-binary": "Not in the pinned catalogue or reviewed baseline",
  "reviewed-file-role": "Reviewed file role",
  "unexpected-group": "Group differs from the conservative baseline",
  "unexpected-baseline-path": "Familiar name outside its expected package paths",
  "no-execute-bits": "No execute bits in the supplied mode"
};
const investigatedBinaries = {
  at: "A privileged scheduling helper can cross an account boundary. Verify package ownership, access policy, target user, and whether this SUID mode is expected for the installed release.",
  "dmcrypt-get-device": "This distribution helper participates in privileged storage handling. Verify its package, owner, mode, version, and expected local baseline.",
  exim: "A privileged mail service binary has a large, version- and configuration-dependent boundary. Record the exact build, package patches, owner, mode, and active configuration before drawing a conclusion.",
  exim4: "A privileged mail service binary has a large, version- and configuration-dependent boundary. Record the exact build, package patches, owner, mode, and active configuration before drawing a conclusion.",
  "mount.nfs": "This privileged network-filesystem helper may be expected, but its package, owner, mode, mount policy, and environment deserve a host-specific review.",
  procmail: "This legacy mail-processing utility can consume configuration and recipes. Verify why it is SUID, its exact version, package provenance, owner, and writable inputs.",
  pt_chown: "This is a legacy pseudo-terminal ownership helper that is absent from many modern systems. Verify package provenance, necessity, owner, mode, and version.",
  pkexec: "This policy-mediated launcher is version-, policy-, and environment-dependent. Verify the exact package build, vendor patches, owner, mode, policy rules, and invocation boundary without launching it."
};
const baselineBinaries = /* @__PURE__ */ new Set([
  "chfn",
  "chsh",
  "dbus-daemon-launch-helper",
  "expiry",
  "fusermount",
  "fusermount3",
  "gpasswd",
  "mount",
  "newgrp",
  "passwd",
  "ping",
  "ping6",
  "ssh-keysign",
  "su",
  "sudo",
  "umount",
  "unix_chkpwd"
]);
const standardExecutablePrefixes = [
  "/bin/",
  "/sbin/",
  "/lib/",
  "/lib64/",
  "/usr/bin/",
  "/usr/sbin/",
  "/usr/lib/",
  "/usr/lib64/",
  "/usr/libexec/"
];
const scriptLikeSuffixes = [
  ".awk",
  ".bash",
  ".expect",
  ".js",
  ".lua",
  ".php",
  ".pl",
  ".py",
  ".rb",
  ".sh",
  ".tcl",
  ".zsh"
];
const symbolicModePattern = /^[bcdlps-][r-][w-][xsS-][r-][w-][xsS-][r-][w-][xtT-][.+@]?$/;
const numericModePattern = /^[0-7]{3,6}$/;
const objectTypes = {
  "-": "regular file",
  d: "directory",
  l: "symbolic link",
  b: "block device",
  c: "character device",
  p: "FIFO",
  s: "socket"
};
const octalTypes = {
  [32768]: "regular file",
  [16384]: "directory",
  [40960]: "symbolic link",
  [24576]: "block device",
  [8192]: "character device",
  [4096]: "FIFO",
  [49152]: "socket"
};
function normalizedBinaryName(basename) {
  const lower = basename.toLowerCase();
  if (/^python(?:\d+(?:\.\d+)*)?$/.test(lower)) return "python";
  if (/^php(?:\d+(?:\.\d+)*)?$/.test(lower)) return "php";
  if (/^perl(?:\d+(?:\.\d+)*)?$/.test(lower)) return "perl";
  if (/^ruby(?:\d+(?:\.\d+)*)?$/.test(lower)) return "ruby";
  if (/^vim(?:\.basic|\.tiny|diff)?$/.test(lower)) return "vim";
  if (/^node(?:js|\d+(?:\.\d+)*)?$/.test(lower)) return "node";
  return lower;
}
function manualNextStep(normalized, techniques) {
  if (normalized === "base32") {
    return "Resolve the canonical binary and verify owner, SUID mode, package, hash, mount options, and whether this exact build retains its effective identity. If a read boundary must be tested, use a non-sensitive operator-owned canary with equivalent permissions; do not read credentials, private keys, or other secrets.";
  }
  if (techniques.includes("privileged-file-read")) {
    return "Resolve the canonical binary, owner, SUID mode, package, hash, mount options, and effective identity behavior. Validate any proposed read boundary with a non-sensitive operator-owned canary before deciding whether a separately authorized action is warranted.";
  }
  if (techniques.includes("privileged-file-write")) {
    return "Resolve the canonical binary and all destination, link, owner, mode, package, mount, and namespace facts. Model the write against a disposable unprivileged fixture; do not alter a privileged path during classification.";
  }
  if (techniques.includes("command-or-shell") || techniques.includes("interpreter-loader-or-plugin")) {
    return "Verify the canonical binary, owner, SUID mode, package, hash, exact build, arguments, environment, child-process behavior, mount options, and namespace. Do not invoke a shell, interpreter, plugin, or child command during review.";
  }
  return "Verify the canonical path, link chain, owner, SUID mode, package, hash, exact build, configuration, arguments, mount options, namespace, and observed effective-identity behavior before selecting any separate operator action.";
}
function classifyKnownBinary(basename) {
  const lower = basename.toLowerCase();
  const normalized = normalizedBinaryName(basename);
  const exactCatalogueEntry = GTFOBINS_SUID_BY_BINARY.get(lower);
  const catalogueEntry = exactCatalogueEntry ?? GTFOBINS_SUID_BY_BINARY.get(normalized);
  if (catalogueEntry) {
    return {
      priority: "priority",
      techniques: catalogueEntry.techniques,
      confidence: exactCatalogueEntry ? "high" : "medium",
      reason: catalogueEntry.binary === "find" ? "find can launch another program while traversing files. A SUID copy deserves immediate review of its owner, effective-privilege behavior, exact build, and permitted arguments." : catalogueEntry.explanation,
      nextStep: manualNextStep(
        catalogueEntry.binary,
        catalogueEntry.techniques
      )
    };
  }
  if (Object.hasOwn(investigatedBinaries, normalized)) {
    return {
      priority: "investigate",
      techniques: [],
      reason: investigatedBinaries[normalized],
      nextStep: "Confirm the canonical path, package provenance, owner, mode, version, configuration, writable dependencies, mount options, namespace, and whether the helper is expected on this host. Keep any behavioral validation separate and operator-approved."
    };
  }
  if (baselineBinaries.has(normalized)) {
    return {
      priority: "baseline",
      techniques: [],
      reason: "This name often appears in a normal SUID baseline, but that is not a safety verdict. Verify package provenance, owner, mode, version, and whether it belongs at this path on this host.",
      nextStep: "Compare the canonical path, package, owner, mode, hash, and version with the approved host baseline. Escalate unexpected provenance or behavior to manual review; do not treat the label as proof of safety."
    };
  }
  return void 0;
}
function metadataFromSymbolicMode(mode) {
  const normalized = mode.slice(0, 10);
  return {
    objectType: objectTypes[normalized[0]],
    hasExecute: [normalized[3], normalized[6], normalized[9]].some(
      (bit) => bit === "x" || bit === "s" || bit === "t"
    ),
    hasSetuid: normalized[3] === "s" || normalized[3] === "S",
    hasSetgid: normalized[6] === "s" || normalized[6] === "S",
    groupOrOtherWritable: normalized[5] === "w" || normalized[8] === "w",
    extendedAcl: mode.endsWith("+"),
    regularFile: normalized[0] === "-"
  };
}
function metadataFromNumericMode(mode) {
  const bits = Number.parseInt(mode, 8);
  const objectType = octalTypes[bits & 61440];
  return {
    objectType,
    regularFile: objectType ? objectType === "regular file" : void 0,
    hasExecute: (bits & 73) !== 0,
    hasSetuid: (bits & 2048) !== 0,
    hasSetgid: (bits & 1024) !== 0,
    groupOrOtherWritable: (bits & 18) !== 0
  };
}
function parseSuidEvidence(line) {
  if (line.startsWith("/")) {
    return { path: line, format: "absolute-path" };
  }
  const pathMatch = line.match(/(?:^|\s)(\/.*)$/);
  const path = pathMatch?.[1];
  if (!path) return void 0;
  const prefix = line.slice(0, pathMatch.index).trim();
  const tokens = prefix.split(/\s+/).filter(Boolean);
  const modeIndex = tokens.findIndex(
    (token) => symbolicModePattern.test(token)
  );
  if (modeIndex === 0 || modeIndex === 2) {
    const mode = tokens[modeIndex];
    const linkCountPresent = /^\d+$/.test(tokens[modeIndex + 1] ?? "");
    const ownerIndex = modeIndex + (linkCountPresent ? 2 : 1);
    const sizeIndex = ownerIndex + 2;
    if (!tokens[ownerIndex] || !tokens[ownerIndex + 1] || !/^\d+$/.test(tokens[sizeIndex] ?? ""))
      return void 0;
    if (modeIndex === 2 && !tokens.slice(0, 2).every((token) => /^\d+$/.test(token)))
      return void 0;
    const sizeBytes = /^\d+$/.test(tokens[sizeIndex] ?? "") ? tokens[sizeIndex] : void 0;
    const modified = sizeBytes ? tokens.slice(sizeIndex + 1, sizeIndex + 4).join(" ") || void 0 : void 0;
    const findLsMetadata = modeIndex >= 2 && /^\d+$/.test(tokens[modeIndex - 2] ?? "") && /^\d+$/.test(tokens[modeIndex - 1] ?? "");
    const metadata = metadataFromSymbolicMode(mode);
    const link = metadata.objectType === "symbolic link" ? path.match(/^(.*?) -> (.+)$/) : null;
    return {
      path: link?.[1] ?? path,
      linkTarget: link?.[2],
      mode,
      owner: tokens[ownerIndex],
      group: tokens[ownerIndex + 1],
      inode: findLsMetadata ? tokens[modeIndex - 2] : void 0,
      blockCount: findLsMetadata ? tokens[modeIndex - 1] : void 0,
      linkCount: linkCountPresent ? tokens[modeIndex + 1] : void 0,
      sizeBytes,
      modified,
      format: findLsMetadata ? "find-ls" : "long-listing",
      ...metadata
    };
  }
  if (tokens.length === 3 && numericModePattern.test(tokens[0] ?? "")) {
    const mode = tokens[0];
    const bits = Number.parseInt(mode, 8);
    if (bits > 65535 || (bits & 61440) !== 0 && !octalTypes[bits & 61440])
      return void 0;
    const metadata = metadataFromNumericMode(mode);
    return {
      path,
      mode,
      owner: tokens[1],
      group: tokens[2],
      format: "numeric-mode",
      ...metadata
    };
  }
  return void 0;
}
function isStandardExecutablePath(path) {
  if (hasPathAnomaly(path)) return false;
  const innerPath = path.match(/^\/snap\/(?:core\d*|snapd)\/\d+(\/.*)$/)?.[1] ?? path;
  return standardExecutablePrefixes.some(
    (prefix) => innerPath.startsWith(prefix)
  );
}
function isRootOwner(owner) {
  return owner.toLowerCase() === "root" || owner === "0";
}
function hasPathAnomaly(path) {
  return path.includes("/../") || path.endsWith("/..") || path.includes("/./") || path.slice(1).includes("//");
}
function reviewParsedEvidence(evidence, original, lineNumber) {
  const normalizedPath = evidence.path.replace(/\/+$/, "");
  const basename = normalizedPath.split("/").at(-1);
  const lowerBasename = basename.toLowerCase();
  const normalized = normalizedBinaryName(basename);
  const knownRule = classifyKnownBinary(basename);
  const reviewedRole = FILE_ROLE_BY_NAME.get(normalized);
  const isExactCatalogueMatch = GTFOBINS_SUID_BY_BINARY.has(lowerBasename);
  const isCatalogueMatch = isExactCatalogueMatch || GTFOBINS_SUID_BY_BINARY.has(normalized);
  const isBaselineName = baselineBinaries.has(normalized);
  const isStandardPath = isStandardExecutablePath(normalizedPath);
  const signals = [];
  const packagePath = normalizedPath.match(/^\/snap\/(?:core\d*|snapd)\/\d+(\/.*)$/)?.[1] ?? normalizedPath;
  const expectedPaths = Object.hasOwn(BASELINE_PATHS, normalized) ? BASELINE_PATHS[normalized] : void 0;
  if (reviewedRole) signals.push("reviewed-file-role");
  if (expectedPaths && !expectedPaths.includes(packagePath))
    signals.push("unexpected-baseline-path");
  if (isBaselineName && evidence.group && !baselineGroups(normalized).includes(evidence.group))
    signals.push("unexpected-group");
  if (evidence.hasExecute === false) signals.push("no-execute-bits");
  if (isCatalogueMatch) signals.push("catalogue-match");
  if (isCatalogueMatch && !isExactCatalogueMatch) signals.push("runtime-alias");
  if (!evidence.mode) signals.push("missing-file-metadata");
  if (evidence.groupOrOtherWritable) signals.push("group-or-other-writable");
  if (evidence.extendedAcl) signals.push("extended-acl-present");
  if (Number.parseInt(evidence.linkCount ?? "0", 10) > 1)
    signals.push("multiple-hard-links");
  if (!isStandardPath) signals.push("non-standard-location");
  if (evidence.owner && !isRootOwner(evidence.owner))
    signals.push("non-root-owner");
  if (evidence.hasSetuid === false && !evidence.hasSetgid)
    signals.push("mode-without-setuid");
  if (evidence.regularFile === false) signals.push("non-regular-object");
  if (scriptLikeSuffixes.some((suffix) => normalized.endsWith(suffix)))
    signals.push("script-like-name");
  if (hasPathAnomaly(normalizedPath)) signals.push("path-anomaly");
  if (!knownRule && !reviewedRole) signals.push("unknown-binary");
  let priority = knownRule?.priority ?? "investigate";
  let reason = reviewedRole?.explanation ?? knownRule?.reason ?? "This executable is not in the pinned GTFOBins-name catalogue, reviewed service/legacy set, or common packaged baseline. Unknown SUID files remain review findings because custom wrappers, renamed copies, local builds, and newly documented binaries cannot be covered by a static name list.";
  let nextStep = knownRule?.nextStep ?? "Without executing the file, canonicalize the path and record its file type, owner, mode, ACL, package or build provenance, hash, mount and namespace. For an ELF file, inspect headers and dynamic dependencies with non-executing tooling; for a script or wrapper, review its interpreter, imports, child processes, environment, and writable dependencies. Then decide on a separate operator-approved validation.";
  if (evidence.hasSetgid && !evidence.hasSetuid) {
    reason = reviewedRole?.explanation ?? "The supplied mode shows SGID without SUID. Review group membership, package provenance, and expected permissions. SUID catalogue behavior does not establish SGID behavior.";
  }
  if (!knownRule && !reviewedRole && evidence.hasSetuid === true && evidence.regularFile !== false && !isStandardPath) {
    priority = "priority";
    reason += " The supplied metadata confirms the SUID bit on an unknown regular file outside the conservative system executable paths, so it belongs ahead of expected-looking packaged entries.";
  }
  if (evidence.hasSetuid === false && !evidence.hasSetgid || evidence.regularFile === false) {
    priority = "investigate";
    reason = evidence.regularFile === false ? "The supplied mode describes a non-regular object. A SUID technique for an executable file must not be inferred from this name or listing." : "The supplied mode does not show the SUID bit. The file may have changed, the source section may be wrong, or this may not be a SUID finding; do not apply a SUID technique from its name alone.";
    nextStep = "Re-check the canonical object and mount from the same access context, then record its type, current owner, and complete mode. If it is not a regular SUID file, move it out of this branch and assess any separate writable-object or privileged-consumer evidence on its own merits.";
  }
  if (isBaselineName && (!isStandardPath || signals.includes("non-root-owner") || signals.includes("extended-acl-present") || signals.includes("multiple-hard-links") || signals.includes("unexpected-group") || signals.includes("unexpected-baseline-path") || signals.includes("no-execute-bits"))) {
    priority = "investigate";
    reason += " Its local structural evidence does not fit the conservative packaged-system baseline, so the familiar basename must not suppress review.";
  }
  if (signals.includes("script-like-name")) {
    reason += " The filename looks script- or wrapper-like. Linux commonly ignores SUID on interpreted scripts, but the file is still anomalous and its interpreter or privileged consumer may define a different boundary.";
  }
  if (signals.includes("non-root-owner")) {
    reason += ` The observed owner is ${evidence.owner}; any retained effective identity would cross toward that account, not automatically to root.`;
  }
  if (signals.includes("extended-acl-present")) {
    reason += " The mode includes an extended-ACL marker; visible Unix bits alone are insufficient, so effective ACL entries must be reviewed before accepting a baseline comparison.";
  }
  if (signals.includes("multiple-hard-links")) {
    reason += ` The listing reports ${evidence.linkCount} hard-link names. The reviewed path may not be the only name for this inode, and inode values alone are not unique across mounted devices.`;
  }
  if (evidence.groupOrOtherWritable && evidence.regularFile !== false) {
    priority = "priority";
    reason += " The observed mode permits group or other writes, creating an executable-integrity boundary that deserves priority review regardless of the basename.";
    nextStep = "Do not modify the file. Canonicalize it, identify the exact writable class and current membership or ACL, confirm owner and mount, record package/source and hash, and determine whether a privileged identity executes or resolves this object. Use only a disposable unprivileged fixture for any later behavior model.";
  }
  if (signals.includes("path-anomaly")) {
    reason += " The pasted path contains traversal or redundant components, so classification must be rebound to its canonical file before relying on ownership or provenance.";
  }
  if (signals.includes("multiple-hard-links")) {
    nextStep += " Confirm the containing device plus inode and account for every authorized hard-link name before relying on path, package, or provenance conclusions.";
  }
  if (evidence.hasSetgid && evidence.regularFile !== false) {
    reason += ` The SGID bit is set; the recorded group is ${evidence.group ?? "unknown"}. Confirm whether the installed build retains that group identity and whether this mode is expected for its package.`;
    if (!evidence.hasSetuid) {
      priority = !isStandardPath || evidence.groupOrOtherWritable ? "priority" : "investigate";
      if (!evidence.groupOrOtherWritable)
        nextStep = "Record file type, package or build provenance, current group, ACLs, hash, mount options, and exact version using non-executing inspection. Confirm this group permission against the host baseline.";
    }
  }
  if ((evidence.hasSetuid || evidence.hasSetgid) && evidence.regularFile !== false && !isStandardPath) {
    priority = "priority";
    if (knownRule || reviewedRole)
      reason += " The special permission bits appear outside the conservative system executable paths. A familiar filename does not establish expected installation or package provenance.";
  }
  if (normalized === "unix_chkpwd" && evidence.hasSetgid && !evidence.hasSetuid && evidence.group === "shadow" && evidence.owner && isRootOwner(evidence.owner) && evidence.regularFile === true && evidence.hasExecute && expectedPaths?.includes(packagePath) && !signals.some(
    (signal) => [
      "group-or-other-writable",
      "extended-acl-present",
      "multiple-hard-links",
      "path-anomaly"
    ].includes(signal)
  )) {
    priority = "baseline";
    reason += " This observed path/owner/group/mode combination fits a conservative PAM helper baseline; verify the distribution package before accepting it.";
  }
  if (signals.includes("unexpected-group"))
    reason += ` The recorded group ${evidence.group} differs from the conservative comparison groups; verify the distribution package and group mapping.`;
  if (signals.includes("unexpected-baseline-path"))
    reason += " The filename is familiar, but its path differs from the conservative package paths. A renamed or relocated file needs independent identity verification.";
  if (evidence.hasExecute === false) {
    if (!evidence.groupOrOtherWritable) priority = "investigate";
    reason += " The supplied mode has no execute bits. Special bits alone do not establish an executable identity transition; record whether the mode or file type is unexpected.";
  }
  if (evidence.objectType === "directory" && evidence.hasSetgid) {
    priority = "investigate";
    reason = "The supplied object is an SGID directory. Its group bit concerns group inheritance for created entries, not execution as that group. Review directory ownership and access permissions.";
    nextStep = "Compare directory group, access ACLs, default ACLs, and intended collaboration policy without creating or modifying entries.";
  }
  if (evidence.objectType === "symbolic link") {
    priority = "investigate";
    reason += " The link target is not verified by this listing. Resolve the target separately and retain its own mode, owner, and file type; link permissions must not be transferred to it.";
  }
  return {
    lineNumber,
    original,
    path: evidence.path,
    basename,
    mode: evidence.mode,
    owner: evidence.owner,
    group: evidence.group,
    inode: evidence.inode,
    blockCount: evidence.blockCount,
    linkCount: evidence.linkCount,
    sizeBytes: evidence.sizeBytes,
    modified: evidence.modified,
    evidenceFormat: evidence.format,
    objectType: evidence.objectType,
    linkTarget: evidence.linkTarget,
    reviewedRole,
    hasSetuid: evidence.hasSetuid,
    hasSetgid: evidence.hasSetgid,
    priority,
    techniques: evidence.hasSetuid === false || evidence.regularFile === false || evidence.hasExecute === false || signals.includes("script-like-name") ? [] : knownRule?.techniques ?? [],
    signals,
    confidence: knownRule?.confidence,
    reason,
    nextStep
  };
}
function reviewSuidOutput(input) {
  const sourceLines = input.split(/\r?\n/);
  const populated = sourceLines.map((line, index) => ({ original: line.trim(), lineNumber: index + 1 })).filter(({ original }) => original.length > 0);
  const emptyCounts = {
    priority: 0,
    investigate: 0,
    baseline: 0,
    unclassified: 0
  };
  if (input.length > SUID_REVIEW_MAX_CHARACTERS) {
    return {
      lines: [],
      counts: emptyCounts,
      findLsCount: 0,
      metadataRichCount: 0,
      error: `Keep the pasted output at or below ${SUID_REVIEW_MAX_CHARACTERS.toLocaleString()} characters.`
    };
  }
  if (populated.length > SUID_REVIEW_MAX_LINES) {
    return {
      lines: [],
      counts: emptyCounts,
      findLsCount: 0,
      metadataRichCount: 0,
      error: `Keep the pasted output at or below ${SUID_REVIEW_MAX_LINES} non-empty lines.`
    };
  }
  const lines = populated.map(({ original, lineNumber }) => {
    const evidence = parseSuidEvidence(original);
    if (!evidence || evidence.path === "/") {
      return {
        lineNumber,
        original,
        priority: "unclassified",
        techniques: [],
        signals: [],
        reason: /(?:^|\s)find(?:\s|:)|[$#]\s/.test(original) ? "Command or diagnostic text was not treated as a file record. This line is retained for reference." : "Incomplete or unsupported file record. Supply an absolute path alone, a valid long listing, or numeric mode, owner, group, and path.",
        nextStep: "Correct or isolate the source line, then identify one canonical absolute executable path before assigning any security meaning."
      };
    }
    return reviewParsedEvidence(evidence, original, lineNumber);
  });
  const counts = lines.reduce(
    (current, line) => ({
      ...current,
      [line.priority]: current[line.priority] + 1
    }),
    { ...emptyCounts }
  );
  const order = {
    priority: 0,
    investigate: 1,
    unclassified: 2,
    baseline: 3
  };
  const priorityEvidenceOrder = (line) => {
    if (line.signals.includes("non-standard-location")) return 0;
    if (line.signals.includes("group-or-other-writable")) return 1;
    return 2;
  };
  return {
    lines: [...lines].sort(
      (left, right) => order[left.priority] - order[right.priority] || priorityEvidenceOrder(left) - priorityEvidenceOrder(right) || left.lineNumber - right.lineNumber
    ),
    counts,
    findLsCount: lines.filter((line) => line.evidenceFormat === "find-ls").length,
    metadataRichCount: lines.filter(
      (line) => line.evidenceFormat && line.evidenceFormat !== "absolute-path"
    ).length
  };
}
export {
  SUID_REVIEW_MAX_CHARACTERS,
  SUID_REVIEW_MAX_LINES,
  SUID_REVIEW_SIGNAL_LABELS,
  SUID_RULESET_REVIEWED_ON,
  reviewSuidOutput
};
