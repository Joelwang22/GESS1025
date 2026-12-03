export const SERVICE_PERMISSION_SCHEMA_VERSION = 1;
export const SERVICE_PERMISSION_MAX_CHARACTERS = 250_000;

const WRITE_DATA = 0x0002;
const DELETE_CHILD = 0x0040;
const DELETE = 0x00010000;
const HIGH_PRIVILEGE_ACCOUNTS = new Set([
  "localsystem",
  "local system",
  "nt authority\\system",
  ".\\system",
]);

function powerShellSingleQuoted(value) {
  return `'${String(value ?? "").replaceAll("'", "''")}'`;
}

export function buildServicePermissionCommand(record) {
  const serviceName = powerShellSingleQuoted(record?.name);
  const executablePath = powerShellSingleQuoted(record?.executable);

  return `$ErrorActionPreference = 'Stop'
$serviceName = ${serviceName}
$executablePath = ${executablePath}
$errors = [System.Collections.Generic.List[string]]::new()

function Convert-AccessRule {
  param($Rule)
  try {
    $sid = $Rule.IdentityReference.Translate([Security.Principal.SecurityIdentifier]).Value
  }
  catch {
    $sid = $Rule.IdentityReference.Value
    $errors.Add("sid translation: $($_.Exception.Message)")
  }
  [pscustomobject]@{
    sid = $sid
    type = [string]$Rule.AccessControlType
    rightsValue = [int64]$Rule.FileSystemRights
    isInherited = [bool]$Rule.IsInherited
    inheritanceFlags = [string]$Rule.InheritanceFlags
    propagationFlags = [string]$Rule.PropagationFlags
  }
}

function Get-PathEvidence {
  param([string]$LiteralPath)
  $result = [ordered]@{
    path = $LiteralPath
    exists = $false
    ownerSid = $null
    isReparsePoint = $false
    rules = @()
    error = $null
  }
  try {
    $item = Get-Item -LiteralPath $LiteralPath -Force -ErrorAction Stop
    $acl = Get-Acl -LiteralPath $LiteralPath -ErrorAction Stop
    $result.path = $item.FullName
    $result.exists = $true
    $result.isReparsePoint = [bool]($item.Attributes -band [IO.FileAttributes]::ReparsePoint)
    try {
      $result.ownerSid = ([Security.Principal.NTAccount]$acl.Owner).Translate([Security.Principal.SecurityIdentifier]).Value
    }
    catch {
      $result.ownerSid = $acl.Owner
      $errors.Add("owner translation: $($_.Exception.Message)")
    }
    $result.rules = @($acl.Access | ForEach-Object { Convert-AccessRule $_ })
  }
  catch {
    $result.error = $_.Exception.Message
  }
  [pscustomobject]$result
}

$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$userSid = $identity.User.Value
$groupSids = @($identity.Groups | ForEach-Object { $_.Value })
$escapedServiceName = $serviceName.Replace("'", "''")
$service = $null
try {
  $service = Get-CimInstance Win32_Service -Filter "Name='$escapedServiceName'" -ErrorAction Stop
}
catch {
  $errors.Add("service: $($_.Exception.Message)")
}
$parentPath = [IO.Path]::GetDirectoryName($executablePath)
$result = [ordered]@{
  schemaVersion = ${SERVICE_PERMISSION_SCHEMA_VERSION}
  service = [ordered]@{
    name = $(if ($service) { $service.Name } else { $serviceName })
    state = $(if ($service) { $service.State } else { $null })
    startMode = $(if ($service) { $service.StartMode } else { $null })
    startName = $(if ($service) { $service.StartName } else { $null })
    pathName = $(if ($service) { $service.PathName } else { $null })
    executable = $executablePath
  }
  token = [ordered]@{
    userSid = $userSid
    groupSids = $groupSids
  }
  file = Get-PathEvidence -LiteralPath $executablePath
  parent = Get-PathEvidence -LiteralPath $parentPath
  errors = @($errors)
}
[pscustomobject]$result | ConvertTo-Json -Depth 8`;
}

function normalizeWindowsPath(value) {
  let path = String(value ?? "").trim();
  if (path.startsWith('"') && path.endsWith('"')) path = path.slice(1, -1);
  path = path.replaceAll("/", "\\").replace(/\\+/g, "\\").toLowerCase();
  if (path.length > 3) path = path.replace(/\\+$/, "");
  return path;
}

function parentWindowsPath(value) {
  const path = normalizeWindowsPath(value);
  const separator = path.lastIndexOf("\\");
  return separator > 2 ? path.slice(0, separator) : path.slice(0, separator + 1);
}

function executableFromServicePath(value) {
  const command = String(value ?? "").trim();
  if (!command) return "";
  if (command.startsWith('"')) {
    const closingQuote = command.indexOf('"', 1);
    return closingQuote > 1 ? command.slice(1, closingQuote) : "";
  }
  const match = command.match(/^(.+?\.(?:exe|com|bat|cmd))(?=\s|$)/i);
  return match?.[1] ?? "";
}

function normalizeAccount(value) {
  return String(value ?? "").trim().toLowerCase().replaceAll("/", "\\");
}

function boundedText(value, maximum = 180) {
  const text = String(value ?? "").trim().replace(/\s+/g, " ");
  return text.length > maximum ? `${text.slice(0, maximum - 1)}…` : text;
}

function invalid(message) {
  return { error: message };
}

function validatePathEvidence(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return `${label} evidence is missing.`;
  }
  if (!Array.isArray(value.rules)) return `${label} ACL rules are missing.`;
  if (typeof value.exists !== "boolean" || typeof value.isReparsePoint !== "boolean") {
    return `${label} contains invalid collection-state fields.`;
  }
  if (value.error !== null && typeof value.error !== "string") {
    return `${label} contains an invalid collection error.`;
  }
  for (const rule of value.rules) {
    if (
      !rule ||
      typeof rule !== "object" ||
      typeof rule.sid !== "string" ||
      !/^(?:allow|deny)$/i.test(String(rule.type ?? "")) ||
      !Number.isSafeInteger(Number(rule.rightsValue))
    ) return `${label} contains an invalid ACL rule.`;
  }
  return "";
}

function capability(object, tokenSids, mask) {
  if (!object || object.exists !== true || object.error || object.isReparsePoint === true) {
    return "unknown";
  }
  let allowed = 0;
  let denied = 0;
  for (const rule of object.rules) {
    if (!tokenSids.has(rule.sid.toLowerCase())) continue;
    const rights = Number(rule.rightsValue);
    if (String(rule.type).toLowerCase() === "deny") denied |= rights;
    else allowed |= rights;
  }
  if ((denied & mask) !== 0) return "blocked";
  return (allowed & mask) === mask ? "indicated" : "absent";
}

function check(id, outcome, detail) {
  return { id, outcome, detail };
}

export function reviewServicePermissionEvidence(input, expectedRecord) {
  if (typeof input !== "string" || !input.trim()) {
    return invalid("Paste permission evidence JSON first.");
  }
  if (input.length > SERVICE_PERMISSION_MAX_CHARACTERS) {
    return invalid(`Permission evidence exceeds ${SERVICE_PERMISSION_MAX_CHARACTERS.toLocaleString("en-US")} characters.`);
  }

  let evidence;
  try {
    evidence = JSON.parse(input);
  }
  catch {
    return invalid("Permission evidence must be valid JSON.");
  }
  if (!evidence || typeof evidence !== "object" || Array.isArray(evidence)) {
    return invalid("Permission evidence JSON must contain one object.");
  }
  if (evidence.schemaVersion !== SERVICE_PERMISSION_SCHEMA_VERSION) {
    return invalid(`Unsupported permission evidence schema. Expected version ${SERVICE_PERMISSION_SCHEMA_VERSION}.`);
  }
  if (!evidence.service || typeof evidence.service !== "object") {
    return invalid("Permission evidence is missing service facts.");
  }
  if (String(evidence.service.name ?? "").toLowerCase() !== String(expectedRecord?.name ?? "").toLowerCase()) {
    return invalid("Permission evidence belongs to a different service.");
  }
  if (!Array.isArray(evidence.errors) || evidence.errors.some((message) => typeof message !== "string")) {
    return invalid("Permission evidence contains malformed collection errors.");
  }

  const expectedPath = normalizeWindowsPath(expectedRecord?.executable);
  const servicePath = normalizeWindowsPath(evidence.service.executable);
  const liveServicePath = normalizeWindowsPath(executableFromServicePath(evidence.service.pathName));
  const filePath = normalizeWindowsPath(evidence.file?.path);
  const parentPath = normalizeWindowsPath(evidence.parent?.path);
  if (!expectedPath || servicePath !== expectedPath || filePath !== expectedPath) {
    return invalid("Permission evidence executable path does not match the reviewed service.");
  }
  if (liveServicePath !== expectedPath) {
    return invalid("Permission evidence live service path does not match the reviewed executable.");
  }
  if (parentPath !== parentWindowsPath(expectedPath)) {
    return invalid("Permission evidence parent path does not match the reviewed executable.");
  }

  const fileValidation = validatePathEvidence(evidence.file, "File");
  if (fileValidation) return invalid(fileValidation);
  const parentValidation = validatePathEvidence(evidence.parent, "Parent directory");
  if (parentValidation) return invalid(parentValidation);
  if (!evidence.token || typeof evidence.token.userSid !== "string") {
    return invalid("Permission evidence is missing the current user SID.");
  }

  const warnings = [];
  let incomplete = false;
  const groupSids = evidence.token.groupSids;
  if (!Array.isArray(groupSids) || groupSids.some((sid) => typeof sid !== "string")) {
    incomplete = true;
    warnings.push("Token group SIDs are missing or malformed, so group-based access cannot be confirmed.");
  }
  const tokenSids = new Set([
    evidence.token.userSid,
    ...(Array.isArray(groupSids) ? groupSids : []),
  ].map((sid) => sid.toLowerCase()));

  for (const [label, object] of [["File", evidence.file], ["Parent directory", evidence.parent]]) {
    if (object.exists !== true) {
      incomplete = true;
      warnings.push(`${label} existence was not confirmed.`);
    }
    if (object.isReparsePoint === true) {
      incomplete = true;
      warnings.push(`${label} is a reparse point; resolve its target before relying on this ACL.`);
    }
    if (object.error) {
      incomplete = true;
      warnings.push(`${label} collection error: ${boundedText(object.error)}`);
    }
  }
  for (const message of evidence.errors) {
    incomplete = true;
    warnings.push(`Collection error: ${boundedText(message)}`);
  }

  const directFile = capability(evidence.file, tokenSids, WRITE_DATA);
  const fileDeletion = capability(evidence.file, tokenSids, DELETE);
  const parentCreate = capability(evidence.parent, tokenSids, WRITE_DATA);
  const parentDeleteChild = capability(evidence.parent, tokenSids, DELETE_CHILD);
  let parentReplacement;
  if (parentCreate === "blocked" || (fileDeletion === "blocked" && parentDeleteChild === "blocked")) {
    parentReplacement = "blocked";
  }
  else if (parentCreate === "indicated" && [fileDeletion, parentDeleteChild].includes("indicated")) {
    parentReplacement = "indicated";
  }
  else if ([parentCreate, fileDeletion, parentDeleteChild].includes("unknown")) {
    parentReplacement = "unknown";
  }
  else parentReplacement = "absent";

  const checks = [
    check("direct-file-modification", directFile, "WriteData on the executable for the supplied user or group SIDs."),
    check("file-deletion", fileDeletion, "Delete on the executable for the supplied user or group SIDs."),
    check("parent-replacement", parentReplacement, "CreateFiles on the parent plus a supported file-removal right."),
  ];

  const privileged = HIGH_PRIVILEGE_ACCOUNTS.has(normalizeAccount(evidence.service.startName));
  if (!privileged) {
    warnings.push("The supplied service evidence does not show a LocalSystem consumer.");
  }
  const blocked = checks.some((entry) => entry.outcome === "blocked");
  const indicated = checks.some((entry) => entry.outcome === "indicated");
  const status = blocked || incomplete
    ? "uncertain"
    : privileged && indicated
      ? "candidate"
      : "not-indicated";

  return {
    status,
    service: evidence.service,
    checks,
    warnings,
  };
}
