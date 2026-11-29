export const SERVICE_REVIEW_MAX_CHARACTERS = 8_000_000;
export const SERVICE_REVIEW_MAX_RECORDS = 2_000;

export const SERVICE_REVIEW_SIGNAL_LABELS = {
  "user-writable-location": "Executable is in a user-writable location",
  "temporary-location": "Executable is in a temporary directory",
  "network-path": "Executable is loaded from a network path",
  "relative-path": "Executable path is relative or unresolved",
  "unquoted-path": "Privileged service has an unquoted path with spaces",
  "script-host": "Service starts a shell, script host, or proxy binary",
  "encoded-or-download-command": "Command line contains encoded or download behavior",
  "script-payload": "Service command points to a script",
  "path-traversal": "Path contains traversal components",
  "unexpected-system-service-image": "Built-in service name points to an unexpected image",
  "defense-service-stopped": "Security service is stopped",
  "privileged-third-party": "Third-party service runs as LocalSystem",
  "custom-account": "Service uses a named account",
  "missing-path": "No service command line was supplied",
  "truncated-path": "PowerShell truncated the service command line",
  "unbalanced-quote": "Service command line has an unbalanced quote",
  "binary-missing": "Configured service image is missing",
  "binary-writable": "Current token can replace the service image",
  "binary-directory-writable": "Current token can create files beside the service image",
  "service-change-config": "Current token can reconfigure the service",
  "service-security-writable": "Current token can change the service security descriptor",
  "service-control": "Current token can start and stop the service",
  "service-registry-writable": "Current token can change the service registry configuration",
  "service-dll-missing": "Hosted service DLL is missing",
  "service-dll-writable": "Current token can replace the hosted service DLL",
  "service-dll-directory-writable": "Current token can create files beside the hosted service DLL",
  "unquoted-path-exploitable": "An unquoted-path candidate is writable",
  "invalid-signature": "Service image has an invalid or untrusted signature",
  "unsigned-privileged-image": "Privileged service image is unsigned",
  "registry-image-mismatch": "CIM and registry image paths disagree",
  "failure-command": "Service failure handling starts another command",
  "interactive-service": "Privileged service can interact with the desktop",
  "audit-incomplete": "Collector could not read part of this service",
};

const HIGH_PRIVILEGE_ACCOUNTS = new Set([
  "localsystem",
  "local system",
  "nt authority\\system",
  ".\\system",
]);

const SERVICE_ACCOUNTS = new Set([
  ...HIGH_PRIVILEGE_ACCOUNTS,
  "nt authority\\localservice",
  "nt authority\\local service",
  "localservice",
  "nt authority\\networkservice",
  "nt authority\\network service",
  "networkservice",
]);

const DEFENSE_SERVICES = new Set([
  "sense",
  "securityhealthservice",
  "windefend",
  "wdnissvc",
  "wscsvc",
]);

const EXPECTED_SYSTEM_IMAGES = new Map([
  ["eventlog", new Set(["svchost.exe"])],
  ["msiserver", new Set(["msiexec.exe"])],
  ["rpcss", new Set(["svchost.exe"])],
  ["schedule", new Set(["svchost.exe"])],
  ["spooler", new Set(["spoolsv.exe"])],
  ["trustedinstaller", new Set(["trustedinstaller.exe"])],
  ["vss", new Set(["vssvc.exe"])],
  ["w32time", new Set(["svchost.exe"])],
  ["winmgmt", new Set(["svchost.exe"])],
  ["wsearch", new Set(["searchindexer.exe"])],
]);

const PROXY_OR_SCRIPT_HOSTS = new Set([
  "cmd.exe",
  "cscript.exe",
  "mshta.exe",
  "powershell.exe",
  "pwsh.exe",
  "regsvr32.exe",
  "rundll32.exe",
  "wscript.exe",
]);

const BASELINE_WINDOWS_IMAGES = new Set([
  "alg.exe",
  "dllhost.exe",
  "fxssvc.exe",
  "lsass.exe",
  "msdtc.exe",
  "msiexec.exe",
  "searchindexer.exe",
  "sgrmbroker.exe",
  "snmptrap.exe",
  "spoolsv.exe",
  "sppsvc.exe",
  "svchost.exe",
  "trustedinstaller.exe",
  "vds.exe",
  "vssvc.exe",
  "wmiapsrv.exe",
]);

const SCRIPT_SUFFIX = /\.(?:bat|cmd|hta|js|jse|ps1|vbs|vbe|wsf)(?:\s|$)/i;
const DOWNLOAD_BEHAVIOR = /(?:-enc(?:odedcommand)?\b|frombase64string\b|downloadstring\b|invoke-webrequest\b|\biwr\b|\bcurl(?:\.exe)?\b|https?:\/\/)/i;
const USER_WRITABLE_LOCATION = /^(?:[a-z]:\\users\\|[a-z]:\\documents and settings\\|%(?:appdata|localappdata|userprofile|public|temp|tmp)%\\)/i;
const TEMPORARY_LOCATION = /(?:^|\\)(?:temp|tmp)(?:\\|$)|^%(?:temp|tmp)%\\/i;
const STANDARD_PROGRAM_LOCATION = /^(?:[a-z]:\\program files(?: \(x86\))?\\|[a-z]:\\windows\\)/i;

function normalizeAccount(value) {
  return String(value ?? "").trim().toLowerCase().replaceAll("/", "\\");
}

function property(record, names) {
  const entries = Object.entries(record ?? {});
  for (const name of names) {
    const match = entries.find(([key]) => key.toLowerCase() === name.toLowerCase());
    if (match) return match[1];
  }
  return "";
}

function objectProperty(record, names) {
  const value = property(record, names);
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}

function arrayValue(value) {
  if (Array.isArray(value)) return value;
  if (value === "" || value === null || value === undefined) return [];
  return [value];
}

function booleanValue(value) {
  return value === true || String(value).toLowerCase() === "true";
}

function normalizeRecord(record, sourceLine = null) {
  const registry = objectProperty(record, ["Registry"]);
  const binary = objectProperty(record, ["Binary"]);
  const serviceDll = objectProperty(record, ["ServiceDll", "HostedDll"]);
  const serviceSecurity = objectProperty(record, ["ServiceSecurity", "Security"]);
  const unquotedCandidates = arrayValue(property(record, ["UnquotedCandidates"])).filter(
    (candidate) => candidate && typeof candidate === "object",
  );
  const auditErrors = arrayValue(property(record, ["AuditErrors", "Errors"]))
    .map((error) => String(error ?? "").trim())
    .filter(Boolean);
  const auditEnriched = Boolean(
    registry || binary || serviceDll || serviceSecurity || unquotedCandidates.length || auditErrors.length,
  );

  return {
    kind: String(property(record, ["Kind"]) || "Service").trim(),
    name: String(property(record, ["Name"]) ?? "").trim(),
    displayName: String(property(record, ["DisplayName", "Display Name"]) ?? "").trim(),
    description: String(property(record, ["Description"]) ?? "").trim(),
    state: String(property(record, ["State"]) ?? "").trim(),
    startMode: String(property(record, ["StartMode", "Start Mode"]) ?? "").trim(),
    startName: String(property(record, ["StartName", "Start Name", "Log On As"]) ?? "").trim(),
    pathName: String(property(record, ["PathName", "Path Name", "Binary Path Name"]) ?? "").trim(),
    processId: String(property(record, ["ProcessId", "Process ID", "PID"]) ?? "").trim(),
    serviceType: String(property(record, ["ServiceType", "Service Type"]) ?? "").trim(),
    desktopInteract: booleanValue(property(record, ["DesktopInteract"])),
    registry,
    binary,
    serviceDll,
    serviceSecurity,
    unquotedCandidates,
    auditErrors,
    auditComplete: auditEnriched && booleanValue(property(record, ["AuditComplete"])),
    auditEnriched,
    sourceLine,
  };
}

function parseJson(input) {
  const trimmed = input.trim();
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && !Array.isArray(parsed) && typeof parsed === "object") {
      const services = arrayValue(property(parsed, ["Services"]));
      const drivers = arrayValue(property(parsed, ["Drivers"]));
      const schema = String(property(parsed, ["Schema"]) ?? "");
      if (schema === "oscp-service-audit" || services.length || drivers.length) {
        const records = [
          ...services.map((record) => ({ Kind: "Service", ...record })),
          ...drivers.map((record) => ({ Kind: "Driver", ...record })),
        ];
        if (!records.every((record) => record && typeof record === "object" && !Array.isArray(record))) {
          return { error: "The audit JSON contains an invalid service or driver record." };
        }
        return {
          format: "audit-json",
          records: records.map((record) => normalizeRecord(record)),
          auditMetadata: {
            schema,
            schemaVersion: String(property(parsed, ["SchemaVersion"]) ?? ""),
            collectedAtUtc: String(property(parsed, ["CollectedAtUtc"]) ?? ""),
            computerName: String(property(parsed, ["ComputerName"]) ?? ""),
            token: objectProperty(parsed, ["Token"]),
            hashesSkipped: booleanValue(property(parsed, ["HashesSkipped"])),
            driversSkipped: booleanValue(property(parsed, ["DriversSkipped"])),
            collectorErrors: arrayValue(property(parsed, ["CollectorErrors"]))
              .map((error) => String(error ?? "").trim())
              .filter(Boolean),
          },
        };
      }
    }
    const records = Array.isArray(parsed) ? parsed : [parsed];
    if (!records.every((record) => record && typeof record === "object" && !Array.isArray(record))) {
      return { error: "The JSON must contain service objects." };
    }
    return { format: "json", records: records.map((record) => normalizeRecord(record)) };
  } catch {
    return { error: "The input starts like JSON but could not be parsed. Paste complete ConvertTo-Json output." };
  }
}

function parseCsvRows(input) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];
    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
      } else {
        field += character;
      }
    } else if (character === '"') {
      quoted = true;
    } else if (character === ",") {
      row.push(field);
      field = "";
    } else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  row.push(field.replace(/\r$/, ""));
  if (row.some((value) => value.length)) rows.push(row);
  return { rows, quoted };
}

function parseCsv(input) {
  const firstLine = input.split(/\r?\n/, 1)[0] ?? "";
  if (!firstLine.includes(",") || !/\bName\b/i.test(firstLine)) return null;
  const { rows, quoted } = parseCsvRows(input);
  if (quoted) return { error: "The CSV ends inside a quoted field. Paste the complete export." };
  const headers = rows.shift()?.map((header) => header.replace(/^\uFEFF/, "").trim()) ?? [];
  if (!headers.some((header) => header.toLowerCase() === "name")) return null;
  const records = rows
    .filter((row) => row.some((value) => value.trim()))
    .map((row, index) => normalizeRecord(Object.fromEntries(headers.map((header, column) => [header, row[column] ?? ""])), index + 2));
  return { format: "csv", records };
}

function parseTable(input) {
  const lines = input.split(/\r?\n/);
  const headerIndex = lines.findIndex(
    (line, index) =>
      /\bName\b/.test(line) &&
      /\bState\b/.test(line) &&
      /\bStartName\b/.test(line) &&
      /\bPathName\b/.test(line) &&
      /^\s*-{2,}/.test(lines[index + 1] ?? ""),
  );
  if (headerIndex === -1) {
    return { error: "No supported service table, CSV, or JSON records were found." };
  }
  const header = lines[headerIndex];
  const columns = [...header.matchAll(/\S+/g)].map((match) => ({ name: match[0], start: match.index }));
  const records = [];
  for (let index = headerIndex + 2; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim()) continue;
    const record = {};
    for (let column = 0; column < columns.length; column += 1) {
      const start = columns[column].start;
      const end = columns[column + 1]?.start ?? line.length;
      record[columns[column].name] = line.slice(start, end).trim();
    }
    if (record.Name) records.push(normalizeRecord(record, index + 1));
  }
  return { format: "table", records };
}

function executableFromCommand(command) {
  const value = command.trim();
  if (!value) return { executable: "", unbalancedQuote: false };
  if (value.startsWith('"')) {
    const endQuote = value.indexOf('"', 1);
    return endQuote === -1
      ? { executable: value.slice(1), unbalancedQuote: true }
      : { executable: value.slice(1, endQuote), unbalancedQuote: false };
  }
  const executableMatch = value.match(/^(.+?\.(?:exe|com|bat|cmd|ps1|vbs|vbe|js|jse|hta|dll|sys))(?=\s|$)/i);
  if (executableMatch) return { executable: executableMatch[1], unbalancedQuote: false };
  const firstToken = value.match(/^\S+/)?.[0] ?? value;
  return { executable: firstToken, unbalancedQuote: false };
}

function basename(path) {
  return path.replaceAll("/", "\\").split("\\").filter(Boolean).at(-1)?.toLowerCase() ?? "";
}

function isAbsoluteWindowsPath(path) {
  return /^[a-z]:\\/i.test(path) || /^\\\\/.test(path);
}

function isCanonicalBaselineImage(path, image) {
  if (!BASELINE_WINDOWS_IMAGES.has(image)) return false;
  const normalized = path.replaceAll("/", "\\").toLowerCase();
  if (image === "trustedinstaller.exe") {
    return /^[a-z]:\\windows\\servicing\\trustedinstaller\.exe$/.test(normalized);
  }
  if (image === "wmiapsrv.exe") {
    return /^[a-z]:\\windows\\system32\\wbem\\wmiapsrv\.exe$/.test(normalized);
  }
  return /^[a-z]:\\windows\\system32\\[^\\]+$/.test(normalized) && normalized.endsWith(`\\${image}`);
}

function hasUnquotedSpaceRisk(command, executable) {
  if (!command || command.trimStart().startsWith('"')) return false;
  return /\s/.test(executable) && /^[a-z]:\\/i.test(executable);
}

function nestedText(record, names) {
  return String(property(record, names) ?? "").trim();
}

function nestedBoolean(record, names) {
  return booleanValue(property(record, names));
}

function normalizedCommand(value) {
  return String(value ?? "").trim().replaceAll("/", "\\").replace(/\s+/g, " ").toLowerCase();
}

function isMicrosoftSigned(binary) {
  return (
    nestedText(binary, ["SignatureStatus"]).toLowerCase() === "valid" &&
    /\bmicrosoft\b/i.test(nestedText(binary, ["Signer"]))
  );
}

function writableUnquotedCandidates(record) {
  return record.unquotedCandidates.filter((candidate) =>
    nestedBoolean(candidate, ["CanCreateOrReplace", "Writable"]),
  );
}

function addSignal(signals, id, weight, detail) {
  signals.push({ id, label: SERVICE_REVIEW_SIGNAL_LABELS[id], weight, detail });
}

function classify(record) {
  const signals = [];
  const command = record.pathName.trim();
  const account = normalizeAccount(record.startName);
  const highPrivilege = HIGH_PRIVILEGE_ACCOUNTS.has(account);
  const builtInAccount = SERVICE_ACCOUNTS.has(account);
  const truncated = /\.\.\.$/.test(command) || /\u2026$/.test(command);
  const { executable, unbalancedQuote } = executableFromCommand(command);
  const collectedExecutable = nestedText(record.binary, ["ExpandedPath", "FullName"]);
  const normalizedExecutable = (collectedExecutable || executable).replaceAll("/", "\\");
  const image = basename(normalizedExecutable);
  const lowerCommand = command.toLowerCase();

  if (!command) {
    addSignal(signals, "missing-path", 0, "The service inventory did not include a command line, so its image cannot be assessed.");
  }
  if (truncated) {
    addSignal(signals, "truncated-path", 0, "Format-Table replaced part of the command line with an ellipsis. Recollect as JSON or CSV before judging this row.");
  }
  if (unbalancedQuote) {
    addSignal(signals, "unbalanced-quote", 30, "The command begins with a quote but has no closing quote in the supplied value.");
  }

  const pathEvidenceUsable = command && !truncated && !unbalancedQuote;
  if (pathEvidenceUsable) {
    if (/^\\\\/.test(normalizedExecutable)) {
      addSignal(signals, "network-path", 65, "Windows must retrieve the service image from a UNC path. Confirm why a boot or background service depends on a remote share.");
    } else if (!isAbsoluteWindowsPath(normalizedExecutable)) {
      addSignal(signals, "relative-path", 55, "Windows must resolve this image from environment or working-directory state. Record the resolved file before trusting the service.");
    }
    if (USER_WRITABLE_LOCATION.test(normalizedExecutable)) {
      addSignal(signals, "user-writable-location", 75, "The image sits under a user profile or another commonly user-controlled directory. Check the file and parent-directory ACLs.");
    }
    if (TEMPORARY_LOCATION.test(normalizedExecutable)) {
      addSignal(signals, "temporary-location", 65, "Long-lived services rarely need to execute from a temporary directory. Verify provenance and persistence intent.");
    }
    if (hasUnquotedSpaceRisk(command, normalizedExecutable) && highPrivilege) {
      addSignal(signals, "unquoted-path", 25, "The privileged command is unquoted and its executable path contains spaces. This is not proof of malware or exploitability; the collector must find a writable candidate first.");
    }
    if (PROXY_OR_SCRIPT_HOSTS.has(image)) {
      addSignal(signals, "script-host", 45, "The service starts through a command shell, script host, or proxy binary. Review the complete arguments and every referenced payload.");
    }
    if (DOWNLOAD_BEHAVIOR.test(lowerCommand)) {
      addSignal(signals, "encoded-or-download-command", 80, "The command line contains encoded execution or network retrieval syntax. Capture the full command and investigate its origin.");
    }
    if (SCRIPT_SUFFIX.test(normalizedExecutable) || SCRIPT_SUFFIX.test(command)) {
      addSignal(signals, "script-payload", 45, "The service ultimately points to a script. Review the script, interpreter, imports, and writable dependencies.");
    }
    if (/(?:^|\\)\.\.(?:\\|$)/.test(normalizedExecutable)) {
      addSignal(signals, "path-traversal", 30, "Canonicalize the executable path before comparing it with a package or host baseline.");
    }

    const expectedImages = EXPECTED_SYSTEM_IMAGES.get(record.name.toLowerCase());
    if (expectedImages && image && (!expectedImages.has(image) || !isCanonicalBaselineImage(normalizedExecutable, image))) {
      addSignal(signals, "unexpected-system-service-image", 85, `This built-in service name normally uses ${[...expectedImages].join(" or ")} from its standard Windows system directory, not ${normalizedExecutable}. Confirm the service registry entry and file provenance.`);
    }

    if (
      highPrivilege &&
      STANDARD_PROGRAM_LOCATION.test(normalizedExecutable) &&
      !/^\w:\\windows\\/i.test(normalizedExecutable)
    ) {
      addSignal(signals, "privileged-third-party", 12, "A third-party image runs as LocalSystem. This is common, but it gives the service a large trust boundary.");
    }
  }

  if (record.auditEnriched) {
    const binaryExists = nestedBoolean(record.binary, ["Exists"]);
    const binaryCanReplace = nestedBoolean(record.binary, ["CanReplace"]);
    const binaryFileAcl = objectProperty(record.binary, ["FileAcl"]);
    const binaryParentAcl = objectProperty(record.binary, ["ParentAcl"]);

    if (record.binary && !binaryExists) {
      addSignal(signals, "binary-missing", 65, `The configured image was not found at ${nestedText(record.binary, ["ExpandedPath", "InputPath"]) || "the resolved path"}. Confirm path expansion and whether the service can still be triggered.`);
    }
    if (record.binary && (binaryCanReplace || nestedBoolean(binaryFileAcl, ["CanWrite"]))) {
      addSignal(signals, "binary-writable", 100, "A matching allow ACE gives the current user or one of its groups enough access to write, delete, or replace the configured image. Verify the matching ACE before changing anything.");
    }
    else if (record.binary && nestedBoolean(binaryParentAcl, ["CanCreateFiles"])) {
      addSignal(signals, "binary-directory-writable", 45, "The current token can create files in the image directory. This does not prove binary replacement, but it matters for an evidenced DLL or side-loading path.");
    }

    if (nestedBoolean(record.serviceSecurity, ["CanChangeConfig"])) {
      addSignal(signals, "service-change-config", 100, "The service DACL gives the current token SERVICE_CHANGE_CONFIG, GENERIC_WRITE, or GENERIC_ALL. That can redirect a privileged service when its trigger is available.");
    }
    if (nestedBoolean(record.serviceSecurity, ["CanWriteSecurity"])) {
      addSignal(signals, "service-security-writable", 95, "The service DACL gives the current token WRITE_DAC, WRITE_OWNER, or GENERIC_ALL. The service permissions themselves can be changed.");
    }
    if (
      nestedBoolean(record.serviceSecurity, ["CanStart"]) &&
      nestedBoolean(record.serviceSecurity, ["CanStop"]) &&
      !nestedBoolean(record.serviceSecurity, ["CanChangeConfig"])
    ) {
      addSignal(signals, "service-control", 12, "The current token can start and stop this service. That is useful only when another finding provides a controlled image or configuration path.");
    }

    const registryAcl = objectProperty(record.registry, ["Acl"]);
    const parametersAcl = objectProperty(record.registry, ["ParametersAcl"]);
    if (nestedBoolean(registryAcl, ["CanWrite"]) || nestedBoolean(parametersAcl, ["CanWrite"])) {
      addSignal(signals, "service-registry-writable", 100, "The current token can write the service key or its Parameters key. ImagePath, ServiceDll, or related configuration may be controllable.");
    }

    const serviceDllPath = nestedText(record.serviceDll, ["ExpandedPath", "InputPath"]);
    if (record.serviceDll && !nestedBoolean(record.serviceDll, ["Exists"])) {
      addSignal(signals, "service-dll-missing", 65, `The configured hosted DLL was not found at ${serviceDllPath || "the resolved path"}. Check whether the service host still attempts to load it.`);
    }
    if (
      record.serviceDll &&
      (nestedBoolean(record.serviceDll, ["CanReplace"]) || nestedBoolean(objectProperty(record.serviceDll, ["FileAcl"]), ["CanWrite"]))
    ) {
      addSignal(signals, "service-dll-writable", 100, "The current token can write, delete, or replace the DLL loaded by this service host.");
    }
    else if (record.serviceDll && nestedBoolean(objectProperty(record.serviceDll, ["ParentAcl"]), ["CanCreateFiles"])) {
      addSignal(signals, "service-dll-directory-writable", 55, "The current token can create files beside the hosted DLL. Confirm the exact DLL search behavior before treating this as execution.");
    }

    const writableCandidates = writableUnquotedCandidates(record);
    if (writableCandidates.length) {
      const examples = writableCandidates.slice(0, 3).map((candidate) => nestedText(candidate, ["Path"])).filter(Boolean);
      addSignal(signals, "unquoted-path-exploitable", 100, `The current token can create or replace ${examples.join(", ") || "an earlier executable candidate"}. This turns the unquoted path into a concrete service lead.`);
    }

    const signatureStatus = nestedText(record.binary, ["SignatureStatus"]).toLowerCase();
    if (["hashmismatch", "nottrusted", "unknownerror"].includes(signatureStatus)) {
      addSignal(signals, "invalid-signature", 70, `Authenticode returned ${signatureStatus}. Compare the hash and signer with a trusted copy before using the file.`);
    }
    else if (signatureStatus === "notsigned" && highPrivilege && !/^\w:\\windows\\/i.test(normalizedExecutable)) {
      addSignal(signals, "unsigned-privileged-image", 20, "A non-Windows image running in a privileged service has no Authenticode signature. Many legitimate utilities are unsigned, so confirm its product and hash.");
    }

    const registryImagePath = nestedText(record.registry, ["ImagePath"]);
    if (
      registryImagePath &&
      command &&
      normalizedCommand(registryImagePath) !== normalizedCommand(command)
    ) {
      addSignal(signals, "registry-image-mismatch", 55, "The ImagePath read from the service registry key differs from the CIM PathName. Recollect the service and confirm which configuration the Service Control Manager uses.");
    }

    const failureCommand = nestedText(record.registry, ["FailureCommand"]);
    if (failureCommand) {
      const weight = DOWNLOAD_BEHAVIOR.test(failureCommand) || PROXY_OR_SCRIPT_HOSTS.has(basename(executableFromCommand(failureCommand))) ? 75 : 45;
      addSignal(signals, "failure-command", weight, `The failure configuration starts ${failureCommand}. Check its file, arguments, ACLs, and whether the current token can trigger a failure.`);
    }

    if (record.desktopInteract && highPrivilege) {
      addSignal(signals, "interactive-service", 15, "This privileged service has DesktopInteract enabled. Confirm why it needs an interactive desktop and whether the setting matches the host baseline.");
    }

    if (record.auditErrors.length) {
      addSignal(signals, "audit-incomplete", 0, `${record.auditErrors.length} collection ${record.auditErrors.length === 1 ? "check failed" : "checks failed"}. Treat absent evidence as unknown, not safe.`);
    }
  }

  if (record.state.toLowerCase() === "stopped" && DEFENSE_SERVICES.has(record.name.toLowerCase())) {
    addSignal(signals, "defense-service-stopped", 35, "A Windows security service is stopped. Product policy, passive mode, or another security product may explain this state; compare it with the host baseline.");
  }

  if (record.startName && !builtInAccount) {
    addSignal(signals, "custom-account", 5, "A named local, domain, virtual, or managed account owns this service boundary. Confirm the account is intended and least-privileged.");
  }

  const score = Math.min(100, signals.reduce((total, signal) => total + signal.weight, 0));
  const evidenceLimited = !command || truncated || unbalancedQuote || (record.auditEnriched && !record.auditComplete);
  let priority;
  if (score >= 70) priority = "priority";
  else if (score >= 35) priority = "investigate";
  else if (evidenceLimited) priority = "unclassified";
  else if (score > 0) priority = "context";
  else if (
    isCanonicalBaselineImage(normalizedExecutable, image) ||
    (
      record.auditEnriched &&
      record.auditComplete &&
      isMicrosoftSigned(record.binary) &&
      /^\w:\\windows\\/i.test(normalizedExecutable)
    )
  ) priority = "baseline";
  else priority = "context";

  const escapedName = record.name.replaceAll("'", "''");
  return {
    ...record,
    executable: normalizedExecutable,
    image,
    signals,
    score,
    priority,
    evidenceLimited,
    followUp: record.name
      ? record.auditEnriched
        ? `sc.exe qc "${record.name.replaceAll('"', '""')}"\nsc.exe sdshow "${record.name.replaceAll('"', '""')}"\nGet-Acl -LiteralPath 'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\${escapedName}' | Format-List Owner,AccessToString`
        : `Get-CimInstance Win32_Service -Filter "Name='${escapedName}'" | Format-List Name,DisplayName,State,StartMode,StartName,PathName,ProcessId`
      : "",
  };
}

const PRIORITY_ORDER = { priority: 0, investigate: 1, context: 2, unclassified: 3, baseline: 4 };

export function reviewServiceOutput(input) {
  if (typeof input !== "string" || !input.trim()) {
    return { error: "Paste a Windows service inventory first." };
  }
  if (input.length > SERVICE_REVIEW_MAX_CHARACTERS) {
    return { error: `The inventory exceeds ${SERVICE_REVIEW_MAX_CHARACTERS.toLocaleString("en-US")} characters. Review it in smaller batches.` };
  }

  const parsed = parseJson(input) ?? parseCsv(input) ?? parseTable(input);
  if (parsed.error) return { error: parsed.error };
  if (parsed.records.length > SERVICE_REVIEW_MAX_RECORDS) {
    return { error: `The inventory contains more than ${SERVICE_REVIEW_MAX_RECORDS.toLocaleString("en-US")} records. Review it in smaller batches.` };
  }

  const records = parsed.records
    .filter((record) => record.name || record.pathName)
    .map(classify)
    .sort((left, right) => PRIORITY_ORDER[left.priority] - PRIORITY_ORDER[right.priority] || right.score - left.score || left.name.localeCompare(right.name));

  const counts = { priority: 0, investigate: 0, context: 0, unclassified: 0, baseline: 0 };
  for (const record of records) counts[record.priority] += 1;

  return {
    format: parsed.format,
    records,
    counts,
    limitedEvidenceCount: records.filter((record) => record.evidenceLimited).length,
    auditMetadata: parsed.auditMetadata ?? null,
    coverage: {
      enrichedRecords: records.filter((record) => record.auditEnriched).length,
      completeRecords: records.filter((record) => record.auditComplete).length,
      partialRecords: records.filter((record) => record.auditEnriched && !record.auditComplete).length,
      services: records.filter((record) => record.kind.toLowerCase() !== "driver").length,
      drivers: records.filter((record) => record.kind.toLowerCase() === "driver").length,
      collectorErrors: parsed.auditMetadata?.collectorErrors?.length ?? 0,
    },
  };
}
