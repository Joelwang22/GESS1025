import { buildServicePermissionCommand } from "./service-permission-review.js";

export const SERVICE_REVIEW_MAX_CHARACTERS = 250_000;
export const SERVICE_REVIEW_MAX_RECORDS = 2_000;

export const SERVICE_REVIEW_SIGNAL_LABELS = {
  "user-writable-location": "Image is under a user profile or Public directory",
  "programdata-location": "Image is under ProgramData",
  "temporary-location": "Image is in a temporary directory",
  "persistence-prone-location": "Image is in an unusual persistence-prone directory",
  "network-path": "Image is loaded from a network path",
  "device-path": "Image uses a device or extended-length path",
  "relative-path": "Image path is relative",
  "environment-path": "Image path contains an unexpanded environment variable",
  "path-traversal": "Image path contains traversal components",
  "alternate-data-stream": "Image path names an alternate data stream",
  "unicode-control": "Command line contains a Unicode direction control",
  "double-extension": "Image name uses a misleading double extension",
  "non-service-payload": "Command points to a document or archive",
  "masquerading-image": "Image name resembles a Windows binary",
  "unquoted-path": "Privileged service has an unquoted path with spaces",
  "script-host": "Service starts a shell, script host, or proxy binary",
  "encoded-or-download-command": "Command line contains encoded or download behavior",
  "script-payload": "Service command points to a script",
  "hidden-window": "Command requests hidden or minimized execution",
  "policy-bypass": "Command relaxes PowerShell execution policy",
  "inline-command": "Shell or interpreter receives an inline command",
  "command-chaining": "Command line uses chaining, pipes, or redirection",
  "unexpected-system-service-image": "Built-in service name points to an unexpected image",
  "windows-image-outside-system-directory": "Windows image name appears outside its canonical directory",
  "unexpected-system-service-account": "Built-in service uses an unexpected account class",
  "defense-service-stopped": "Security service is stopped",
  "privileged-nonbaseline-image": "Non-baseline service image runs as LocalSystem",
  "local-user-account": "Service uses a local user account",
  "domain-user-account": "Service uses a domain user account",
  "interactive-user-account": "Service identity resembles an interactive user",
  "managed-service-account": "Service uses a managed service account",
  "virtual-service-account": "Service uses a virtual service account",
  "duplicate-service-name": "Inventory contains a duplicate service name",
  "duplicate-command-line": "Multiple services use the same command line",
  "missing-path": "No service command line was supplied",
  "truncated-path": "PowerShell truncated the service command line",
  "unbalanced-quote": "Service command line has an unbalanced quote",
};

const HIGH_PRIVILEGE_ACCOUNTS = new Set([
  "localsystem",
  "local system",
  "nt authority\\system",
  ".\\system",
]);

const DEFENSE_SERVICES = new Set([
  "sense",
  "securityhealthservice",
  "windefend",
  "wdnissvc",
  "wscsvc",
]);

const EXPECTED_SYSTEM_IMAGES = new Map([
  ["appvclient", new Set(["appvclient.exe"])],
  ["comsysapp", new Set(["dllhost.exe"])],
  ["efs", new Set(["lsass.exe"])],
  ["eventlog", new Set(["svchost.exe"])],
  ["fax", new Set(["fxssvc.exe"])],
  ["keyiso", new Set(["lsass.exe"])],
  ["msdtc", new Set(["msdtc.exe"])],
  ["msiserver", new Set(["msiexec.exe"])],
  ["netlogon", new Set(["lsass.exe"])],
  ["rpclocator", new Set(["locator.exe"])],
  ["rpcss", new Set(["svchost.exe"])],
  ["samss", new Set(["lsass.exe"])],
  ["schedule", new Set(["svchost.exe"])],
  ["sensordataservice", new Set(["sensordataservice.exe"])],
  ["sgrmbroker", new Set(["sgrmbroker.exe"])],
  ["snmptrap", new Set(["snmptrap.exe"])],
  ["spectrum", new Set(["spectrum.exe"])],
  ["spooler", new Set(["spoolsv.exe"])],
  ["ssh-agent", new Set(["ssh-agent.exe"])],
  ["trustedinstaller", new Set(["trustedinstaller.exe"])],
  ["vaultsvc", new Set(["lsass.exe"])],
  ["vds", new Set(["vds.exe"])],
  ["vss", new Set(["vssvc.exe"])],
  ["w32time", new Set(["svchost.exe"])],
  ["wbengine", new Set(["wbengine.exe"])],
  ["winmgmt", new Set(["svchost.exe"])],
  ["wsearch", new Set(["searchindexer.exe"])],
  ["wmiapsrv", new Set(["wmiapsrv.exe"])],
]);

const SVCHOST_SERVICES = new Set(`
ajrouter apphostsvc appidsvc appinfo appmgmt appreadiness appxsvc assignedaccessmanagersvc
audioendpointbuilder audiosrv autotimesvc axinstsv bdesvc bfe bits brokerinfrastructure btagservice
bthavctpsvc bthserv camsvc cdpsvc certpropsvc clipsvc coremessagingregistrar cryptsvc cscservice
dcomlaunch defragsvc deviceassociationservice deviceinstall devquerybroker dhcp diagsvc diagtrack
dispbrokerdesktopsvc displayenhancementservice dmenrollmentsvc dmwappushservice dnscache dosvc dot3svc
dps dsmsvc dssvc dusmsvc eaphost embeddedmode entappsvc eventlog eventsystem fdphost fdrespub fhsvc
fontcache frameserver gpsvc graphicsperfsvc hidserv hvhost icssvc ikeext installservice iphlpsvc
ipxlatcfgsvc ktmrm lanmanserver lanmanworkstation lfsvc licensemanager lltdsvc lmhosts lxpsvc mapsbroker
mixedrealityopenxrsvc mpssvc msiscsi naturalauthentication ncasvc ncbservice ncdautosetup netman
netprofm nettcpportsharing ngcctnrsvc ngcsvc nlasvc nsi p2pimsvc p2psvc pcasvc peerdistsvc phonesvc
pla plugplay pnrpsvc policyagent power printnotify profsvc pushtoinstall rasauto rasman remoteaccess
remoteregistry retaildemo rmsvc rpceptmapper rpcss scardsvr scdeviceenum schedule scpolicysvc sdrsvc
seclogon semgrsvc sens sensordervice sensorservice sensrsvc sessionenv sharedaccess sharedrealitysvc
shellhwdetection shpamsvc smphost smsrouter stateRepository stisvc storsvc svsvc swprv sysmain
systemeventsbroker tabletinputservice tapisrv termservice themes timebrokersvc tokenbroker trkwks
troubleshootingsvc tzautoupdate umrdpservice usermanager usosvc vacsvc vmicguestinterface vmicheartbeat
vmickvpexchange vmicrdv vmicshutdown vmictimesync vmicvmsession vmicvss vmvss w3logsvc w3svc
waamedicsvc walletservice was wbiosrvc wcmsvc wdiservicehost wdisystemhost webclient wecsvc wephostsvc
wercplsupport wersvc wfdsconmgrsvc wiarpc winhttpautoproxysvc winmgmt winrm wisvc wlansvc wlidsvc
wlpasvc wmansvc workfolderssvc wpcmonsvc wpdbusenum wpnservice wscsvc wuauserv wwansvc xblauthmanager
xblgamesave xboxgipsvc xboxnetapisvc
`.trim().split(/\s+/));

for (const service of SVCHOST_SERVICES) {
  const normalizedService = service.toLowerCase();
  if (!EXPECTED_SYSTEM_IMAGES.has(normalizedService)) {
    EXPECTED_SYSTEM_IMAGES.set(normalizedService, new Set(["svchost.exe"]));
  }
}

const EXPECTED_SYSTEM_ACCOUNT_CLASSES = new Map([
  ["eventlog", new Set(["localservice"])],
  ["keyiso", new Set(["system"])],
  ["msiserver", new Set(["system"])],
  ["rpcss", new Set(["networkservice"])],
  ["samss", new Set(["system"])],
  ["schedule", new Set(["system"])],
  ["spooler", new Set(["system"])],
  ["vss", new Set(["system"])],
  ["w32time", new Set(["localservice"])],
  ["winmgmt", new Set(["system"])],
  ["wsearch", new Set(["system"])],
]);

const PROXY_OR_SCRIPT_HOSTS = new Set([
  "bash.exe",
  "cmd.exe",
  "cscript.exe",
  "mshta.exe",
  "node.exe",
  "perl.exe",
  "powershell.exe",
  "pwsh.exe",
  "python.exe",
  "python3.exe",
  "regsvr32.exe",
  "ruby.exe",
  "rundll32.exe",
  "sh.exe",
  "wscript.exe",
]);

const BASELINE_WINDOWS_IMAGES = new Set([
  "alg.exe",
  "appvclient.exe",
  "dllhost.exe",
  "fxssvc.exe",
  "lsass.exe",
  "locator.exe",
  "msdtc.exe",
  "msiexec.exe",
  "sensordataservice.exe",
  "searchindexer.exe",
  "sgrmbroker.exe",
  "snmptrap.exe",
  "spectrum.exe",
  "spoolsv.exe",
  "sppsvc.exe",
  "ssh-agent.exe",
  "svchost.exe",
  "trustedinstaller.exe",
  "vds.exe",
  "vssvc.exe",
  "wbengine.exe",
  "wmiapsrv.exe",
]);

const MASQUERADING_IMAGES = new Set([
  "expl0rer.exe",
  "lsasss.exe",
  "lssas.exe",
  "rundl132.exe",
  "scvhost.exe",
  "svch0st.exe",
  "svhost.exe",
]);

const EXECUTABLE_SUFFIXES = "exe|com|scr|bat|cmd|ps1|vbs|vbe|js|jse|hta|dll|sys|doc|docx|xls|xlsx|ppt|pptx|pdf|txt|zip|rar|7z";
const SCRIPT_SUFFIX = /\.(?:bat|cmd|hta|js|jse|ps1|vbs|vbe|wsf)(?:\s|$)/i;
const NON_SERVICE_SUFFIX = /\.(?:doc|docx|xls|xlsx|ppt|pptx|pdf|txt|jpg|jpeg|png|gif|zip|rar|7z)$/i;
const DOUBLE_EXTENSION = /\.(?:docx?|xlsx?|pptx?|pdf|txt|jpe?g|png|gif|zip|rar|7z)\.(?:exe|com|scr|bat|cmd|ps1|vbs|js)$/i;
const DOWNLOAD_BEHAVIOR = /(?:-enc(?:odedcommand)?\b|frombase64string\b|downloadstring\b|invoke-webrequest\b|\biwr\b)/i;
const DOWNLOAD_TOOLS = new Set(["curl.exe", "wget.exe"]);
const USER_WRITABLE_LOCATION = /^(?:[a-z]:\\users\\|[a-z]:\\documents and settings\\|%(?:appdata|localappdata|userprofile|public|temp|tmp)%\\)/i;
const PROGRAMDATA_LOCATION = /^(?:[a-z]:\\programdata\\|%programdata%\\)/i;
const TEMPORARY_LOCATION = /(?:^|\\)(?:temp|tmp)(?:\\|$)|^%(?:temp|tmp)%\\/i;
const PERSISTENCE_PRONE_LOCATION = /(?:^|\\)(?:\$recycle\.bin|windows\\tasks|system32\\spool|inetpub\\wwwroot|xampp\\htdocs|wamp(?:64)?\\www)(?:\\|$)/i;
const ENVIRONMENT_PATH = /%[^%]+%|^\$env:/i;
const DEVICE_PATH = /^(?:\\\\[.?]\\|\\device\\)/i;
const UNICODE_DIRECTION_CONTROL = /[\u202A-\u202E\u2066-\u2069]/;
function normalizeAccount(value) {
  return String(value ?? "").trim().toLowerCase().replaceAll("/", "\\");
}

function accountClass(account) {
  if (HIGH_PRIVILEGE_ACCOUNTS.has(account)) return "system";
  if (["nt authority\\localservice", "nt authority\\local service", "localservice"].includes(account)) {
    return "localservice";
  }
  if (["nt authority\\networkservice", "nt authority\\network service", "networkservice"].includes(account)) {
    return "networkservice";
  }
  if (account.startsWith("nt service\\")) return "virtual";
  if (/\\[^\\]+\$$/.test(account)) return "managed";
  if (account.startsWith(".\\") || account.startsWith("localhost\\") || !account.includes("\\")) {
    return account ? "local" : "unknown";
  }
  return "domain";
}

function resemblesInteractiveUser(account) {
  const leaf = account.split("\\").at(-1) ?? "";
  return (
    ["local", "domain"].includes(accountClass(account)) &&
    !leaf.endsWith("$") &&
    !/^(?:svc|service|sql|web|app|backup|build|deploy|agent|daemon)(?:[._-]|$)/i.test(leaf)
  );
}

function property(record, names) {
  const entries = Object.entries(record ?? {});
  for (const name of names) {
    const match = entries.find(([key]) => key.toLowerCase() === name.toLowerCase());
    if (match) return match[1];
  }
  return "";
}

function normalizeRecord(record, sourceLine = null) {
  return {
    name: String(property(record, ["Name"]) ?? "").trim(),
    state: String(property(record, ["State"]) ?? "").trim(),
    startMode: String(property(record, ["StartMode", "Start Mode"]) ?? "").trim(),
    startName: String(property(record, ["StartName", "Start Name", "Log On As"]) ?? "").trim(),
    pathName: String(property(record, ["PathName", "Path Name", "Binary Path Name"]) ?? "").trim(),
    sourceLine,
  };
}

function parseJson(input) {
  const trimmed = input.trim();
  if (!trimmed.startsWith("[") && !trimmed.startsWith("{")) return null;
  try {
    const parsed = JSON.parse(trimmed);
    const records = Array.isArray(parsed) ? parsed : [parsed];
    if (!records.every((record) => record && typeof record === "object" && !Array.isArray(record))) {
      return { error: "The JSON must contain service objects." };
    }
    return { format: "json", records: records.map((record) => normalizeRecord(record)) };
  }
  catch {
    return { error: "The input starts like JSON but could not be parsed." };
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
      }
      else if (character === '"') quoted = false;
      else field += character;
    }
    else if (character === '"') quoted = true;
    else if (character === ",") {
      row.push(field);
      field = "";
    }
    else if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
    }
    else field += character;
  }
  row.push(field.replace(/\r$/, ""));
  if (row.some((value) => value.length)) rows.push(row);
  return { rows, quoted };
}

function parseCsv(input) {
  const firstLine = input.split(/\r?\n/, 1)[0] ?? "";
  if (!firstLine.includes(",") || !/\bName\b/i.test(firstLine)) return null;
  const { rows, quoted } = parseCsvRows(input);
  if (quoted) return { error: "The CSV ends inside a quoted field." };
  const headers = rows.shift()?.map((header) => header.replace(/^\uFEFF/, "").trim()) ?? [];
  if (!headers.some((header) => header.toLowerCase() === "name")) return null;
  const records = rows
    .filter((row) => row.some((value) => value.trim()))
    .map((row, index) => normalizeRecord(
      Object.fromEntries(headers.map((header, column) => [header, row[column] ?? ""])),
      index + 2,
    ));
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

  const columns = [...lines[headerIndex].matchAll(/\S+/g)]
    .map((match) => ({ name: match[0], start: match.index }));
  const records = [];
  for (let index = headerIndex + 2; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || /^PS [A-Z]:\\/i.test(line)) continue;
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
  const match = value.match(new RegExp(`^(.+?\\.(?:${EXECUTABLE_SUFFIXES}))(?=\\s|$)`, "i"));
  if (match) return { executable: match[1], unbalancedQuote: false };
  return { executable: value.match(/^\S+/)?.[0] ?? value, unbalancedQuote: false };
}

function hasUnbalancedDoubleQuotes(value) {
  let insideQuote = false;
  for (let index = 0; index < value.length; index += 1) {
    if (value[index] !== '"') continue;
    let backslashes = 0;
    for (let cursor = index - 1; cursor >= 0 && value[cursor] === "\\"; cursor -= 1) {
      backslashes += 1;
    }
    if (backslashes % 2 === 0) insideQuote = !insideQuote;
  }
  return insideQuote;
}

function basename(path) {
  return path.replaceAll("/", "\\").split("\\").filter(Boolean).at(-1)?.toLowerCase() ?? "";
}

function isAbsoluteWindowsPath(path) {
  return /^[a-z]:\\/i.test(path) || /^\\\\/.test(path) || /^\\device\\/i.test(path);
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
  if (image === "ssh-agent.exe") {
    return /^[a-z]:\\windows\\system32\\openssh\\ssh-agent\.exe$/.test(normalized);
  }
  return /^[a-z]:\\windows\\system32\\[^\\]+$/.test(normalized) && normalized.endsWith(`\\${image}`);
}

function hasUnquotedSpaceRisk(command, executable) {
  if (!command || command.trimStart().startsWith('"') || !/^[a-z]:\\/i.test(command)) return false;
  if (/\s/.test(executable)) return true;
  const firstSpace = command.search(/\s/);
  if (firstSpace === -1) return false;
  const remainder = command.slice(firstSpace + 1).trimStart();
  return (
    !remainder.startsWith("-") &&
    !/^(?:[a-z]:\\|\\\\)/i.test(remainder) &&
    remainder.includes("\\")
  );
}

function hasAlternateDataStream(path) {
  const withoutDrive = path.replace(/^(?:\\\\\?\\)?[a-z]:/i, "");
  return /:[^\\/]+$/.test(withoutDrive);
}

function addSignal(signals, id, weight, detail) {
  if (!signals.some((signal) => signal.id === id)) {
    signals.push({ id, label: SERVICE_REVIEW_SIGNAL_LABELS[id], weight, detail });
  }
}

function normalizedCommand(value) {
  return String(value ?? "")
    .trim()
    .replaceAll("/", "\\")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function argumentsAfterExecutable(command, executable) {
  const trimmed = command.trim();
  if (trimmed.startsWith('"')) {
    const closingQuote = trimmed.indexOf('"', 1);
    return closingQuote === -1 ? "" : trimmed.slice(closingQuote + 1).trim();
  }
  if (executable && trimmed.toLowerCase().startsWith(executable.toLowerCase())) {
    return trimmed.slice(executable.length).trim();
  }
  return trimmed.replace(/^\S+\s*/, "");
}

function tokenizeArguments(value) {
  return [...value.matchAll(/"([^"]*)"|'([^']*)'|(\S+)/g)]
    .map((match) => match[1] ?? match[2] ?? match[3]);
}

function hasInlineInterpreterCommand(image, command, executable) {
  const tokens = tokenizeArguments(argumentsAfterExecutable(command, executable));
  const indexOfAny = (values) => tokens.findIndex((token) => values.has(token.toLowerCase()));

  if (image === "cmd.exe") return indexOfAny(new Set(["/c", "/k"])) >= 0;
  if (["powershell.exe", "pwsh.exe"].includes(image)) {
    const inlineIndex = indexOfAny(new Set(["-c", "-command"]));
    const fileIndex = indexOfAny(new Set(["-f", "-file"]));
    return inlineIndex >= 0 && (fileIndex === -1 || inlineIndex < fileIndex);
  }

  const inlineFlags = ["python.exe", "python3.exe", "bash.exe", "sh.exe"].includes(image)
    ? new Set(["-c"])
    : ["node.exe", "perl.exe", "ruby.exe"].includes(image)
      ? new Set(["-e", "--eval"])
      : null;
  if (!inlineFlags) return false;
  const inlineIndex = indexOfAny(inlineFlags);
  return inlineIndex >= 0 && tokens.slice(0, inlineIndex).every((token) => token.startsWith("-"));
}

function hasDownloadBehavior(command, image) {
  if (DOWNLOAD_BEHAVIOR.test(command) || DOWNLOAD_TOOLS.has(image)) return true;
  return PROXY_OR_SCRIPT_HOSTS.has(image) && /\b(?:curl|wget)(?:\.exe)?\b/i.test(command);
}

function rankRecord(record) {
  const account = normalizeAccount(record.startName);
  const highPrivilege = HIGH_PRIVILEGE_ACCOUNTS.has(account);
  let score = record.signals.reduce((total, signal) => total + signal.weight, 0);
  if (!record.evidenceLimited && record.signals.some((signal) => signal.weight > 0)) {
    if (highPrivilege) score += 8;
    if (record.state.toLowerCase() === "running") score += 4;
    if (/^(?:auto|automatic|automatic \(delayed start\))$/i.test(record.startMode)) score += 4;
  }
  score = Math.min(100, score);

  let priority;
  if (record.evidenceLimited) priority = "unclassified";
  else if (score >= 70) priority = "priority";
  else if (score >= 35) priority = "investigate";
  else if (score > 0) priority = "context";
  else if (isExpectedSystemServiceImage(record)) priority = "baseline";
  else priority = "context";

  return { ...record, score, priority };
}

function isExpectedSystemServiceImage(record) {
  const expectedImages = EXPECTED_SYSTEM_IMAGES.get(record.name.toLowerCase());
  return Boolean(
    expectedImages?.has(record.image) &&
    isCanonicalBaselineImage(record.executable, record.image),
  );
}

function powerShellSingleQuoted(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function classify(record) {
  const signals = [];
  const command = record.pathName.trim();
  const account = normalizeAccount(record.startName);
  const highPrivilege = HIGH_PRIVILEGE_ACCOUNTS.has(account);
  const truncated = /(?:\.\.\.|\u2026)$/.test(command);
  const parsed = executableFromCommand(command);
  const unbalancedQuote = !truncated && hasUnbalancedDoubleQuotes(command);
  const executable = parsed.executable.replaceAll("/", "\\");
  const image = basename(executable);
  const lowerCommand = command.toLowerCase();

  if (!command) {
    addSignal(signals, "missing-path", 0, "The table did not include a command line, so the image is unknown.");
  }
  if (truncated) {
    addSignal(signals, "truncated-path", 0, "PowerShell replaced part of the command line with an ellipsis. Confirm the full PathName before judging this row.");
  }
  if (unbalancedQuote) {
    addSignal(signals, "unbalanced-quote", 0, "The supplied command begins with a quote but has no closing quote. Confirm the complete PathName.");
  }

  const pathEvidenceUsable = Boolean(command) && !truncated && !unbalancedQuote;
  if (pathEvidenceUsable) {
    if (DEVICE_PATH.test(executable)) {
      addSignal(signals, "device-path", 45, "Device and extended-length paths bypass ordinary path presentation. Resolve the exact target and compare it with the installed product.");
    }
    else if (/^\\\\/.test(executable)) {
      addSignal(signals, "network-path", 55, "The service image is retrieved from a UNC share. Confirm the share, availability, and intended trust boundary.");
    }
    else if (ENVIRONMENT_PATH.test(executable)) {
      addSignal(signals, "environment-path", 40, "The table contains an unexpanded environment variable. Resolve it in the service context before comparing the path.");
    }
    else if (!isAbsoluteWindowsPath(executable)) {
      addSignal(signals, "relative-path", 45, "Windows must resolve this image from search or working-directory state. Confirm the full resolved path.");
    }

    if (USER_WRITABLE_LOCATION.test(executable)) {
      addSignal(signals, "user-writable-location", 70, "The image is under a user profile or Public directory. Confirm the intended owner and installation source.");
    }
    if (PROGRAMDATA_LOCATION.test(executable)) {
      addSignal(signals, "programdata-location", 25, "ProgramData is commonly used by legitimate software and persistence alike. Attribute the file to an installed product.");
    }
    if (TEMPORARY_LOCATION.test(executable)) {
      addSignal(signals, "temporary-location", 60, "Long-lived services rarely need to execute from a temporary directory. Confirm provenance and persistence intent.");
    }
    if (PERSISTENCE_PRONE_LOCATION.test(executable)) {
      addSignal(signals, "persistence-prone-location", 60, "The image is under a recycle, task, spool, or web-content directory that is unusual for a service image.");
    }
    const hasTraversal = /(?:^|\\)\.{1,2}(?:\\|$)/.test(executable);
    if (hasTraversal) {
      addSignal(signals, "path-traversal", 35, "Canonicalize the image path before comparing it with a package or host baseline.");
    }
    if (hasAlternateDataStream(executable)) {
      addSignal(signals, "alternate-data-stream", 70, "The image appears to name a file stream rather than an ordinary file path. Confirm the resolved target.");
    }
    if (UNICODE_DIRECTION_CONTROL.test(command)) {
      addSignal(signals, "unicode-control", 80, "A direction-control character can disguise the displayed filename. Inspect the raw value and file name carefully.");
    }
    if (DOUBLE_EXTENSION.test(image)) {
      addSignal(signals, "double-extension", 60, "The executable name places a document or archive extension before its executable suffix.");
    }
    if (NON_SERVICE_SUFFIX.test(image)) {
      addSignal(signals, "non-service-payload", 55, "The configured target is a document, image, or archive rather than a normal service image.");
    }
    if (MASQUERADING_IMAGES.has(image)) {
      addSignal(signals, "masquerading-image", 75, "The image name closely imitates a familiar Windows binary. Verify the exact spelling and origin.");
    }
    if (hasUnquotedSpaceRisk(command, executable) && highPrivilege) {
      addSignal(signals, "unquoted-path", 35, "The LocalSystem command is unquoted and its image path contains spaces. The table alone does not establish exploitability; inspect the resolved path separately.");
    }
    if (PROXY_OR_SCRIPT_HOSTS.has(image)) {
      addSignal(signals, "script-host", 40, "The service starts through a shell, script host, or proxy binary. Review the full arguments and referenced payload.");
    }
    if (hasDownloadBehavior(command, image)) {
      addSignal(signals, "encoded-or-download-command", 75, "The command contains encoded execution or network retrieval syntax. Capture and attribute the complete command.");
    }
    if (SCRIPT_SUFFIX.test(executable) || SCRIPT_SUFFIX.test(command)) {
      addSignal(signals, "script-payload", 45, "The service points to a script. Review the script and every referenced dependency.");
    }
    if (/(?:-(?:windowstyle|w)\s+hidden\b|\/min\b)/i.test(command)) {
      addSignal(signals, "hidden-window", 25, "The command explicitly requests hidden or minimized execution.");
    }
    if (/(?:-(?:executionpolicy|ep)\s+(?:bypass|unrestricted)\b)/i.test(command)) {
      addSignal(signals, "policy-bypass", 35, "The command relaxes PowerShell execution policy for this launch.");
    }
    if (hasInlineInterpreterCommand(image, command, executable)) {
      addSignal(signals, "inline-command", 35, "A shell or interpreter receives command text directly on its command line.");
    }
    if (/(?:&&|\|\||\s\|\s|(?:^|\s)[<>]{1,2}(?:\s|$))/.test(command)) {
      addSignal(signals, "command-chaining", 45, "The command line chains commands, pipes output, or redirects data. Review the complete execution sequence.");
    }

    const canonicalComparable = /^[a-z]:\\/i.test(executable) && !ENVIRONMENT_PATH.test(executable) && !hasTraversal;
    if (canonicalComparable) {
      const expectedImages = EXPECTED_SYSTEM_IMAGES.get(record.name.toLowerCase());
      if (expectedImages && image && (!expectedImages.has(image) || !isCanonicalBaselineImage(executable, image))) {
        addSignal(signals, "unexpected-system-service-image", 85, `This built-in service normally uses ${[...expectedImages].join(" or ")} from its standard Windows directory, not ${executable}.`);
      }
      if (BASELINE_WINDOWS_IMAGES.has(image) && !isCanonicalBaselineImage(executable, image)) {
        addSignal(signals, "windows-image-outside-system-directory", 85, `${image} is a familiar Windows image name, but this path is outside its canonical Windows directory.`);
      }
    }

    if (
      highPrivilege &&
      /^[a-z]:\\/i.test(executable) &&
      !isExpectedSystemServiceImage({ ...record, executable, image })
    ) {
      addSignal(
        signals,
        "privileged-nonbaseline-image",
        25,
        "A non-baseline local image runs as LocalSystem. Its location does not establish write access; confirm the exact service and filesystem permissions.",
      );
    }
  }

  if (record.state.toLowerCase() === "stopped" && DEFENSE_SERVICES.has(record.name.toLowerCase())) {
    addSignal(signals, "defense-service-stopped", 30, "A Windows security service is stopped. Product policy, passive mode, or another security product may explain this state.");
  }

  const identityClass = accountClass(account);
  if (identityClass === "local") {
    addSignal(signals, "local-user-account", 15, "The service logs on with a local user account. Confirm why it needs an interactive-style identity instead of a service identity.");
  }
  else if (identityClass === "domain") {
    addSignal(signals, "domain-user-account", 12, "The service logs on with a domain user account. Confirm its scope, delegation, and intended host access.");
  }
  else if (identityClass === "managed") {
    addSignal(signals, "managed-service-account", 3, "The trailing dollar sign is consistent with a managed service account. Confirm the account is assigned to this service.");
  }
  else if (identityClass === "virtual") {
    addSignal(signals, "virtual-service-account", 1, "The NT SERVICE identity is a per-service virtual account. Confirm that it matches the service name and installation.");
  }
  if (resemblesInteractiveUser(account)) {
    addSignal(signals, "interactive-user-account", 20, "The account name resembles an ordinary user rather than a dedicated service identity.");
  }

  const expectedAccountClasses = EXPECTED_SYSTEM_ACCOUNT_CLASSES.get(record.name.toLowerCase());
  if (record.startName && expectedAccountClasses && !expectedAccountClasses.has(identityClass)) {
    addSignal(signals, "unexpected-system-service-account", 80, `This built-in service normally uses ${[...expectedAccountClasses].join(" or ")} account context, not ${record.startName}.`);
  }

  const evidenceLimited = !command || truncated || unbalancedQuote;
  const wqlFilter = `Name='${record.name.replaceAll("'", "''")}'`;
  const permissionCommand = signals.some((signal) => signal.id === "privileged-nonbaseline-image")
    ? buildServicePermissionCommand({ ...record, executable })
    : "";
  return rankRecord({
    ...record,
    executable,
    image,
    signals,
    evidenceLimited,
    permissionCommand,
    followUp: record.name
      ? `Get-CimInstance Win32_Service -Filter ${powerShellSingleQuoted(wqlFilter)} | Format-List Name, State, StartName, PathName`
      : "",
  });
}

function annotateInventory(records) {
  const nameGroups = new Map();
  const commandGroups = new Map();

  for (const record of records) {
    const normalizedName = record.name.trim().toLowerCase();
    if (normalizedName) {
      const group = nameGroups.get(normalizedName) ?? [];
      group.push(record);
      nameGroups.set(normalizedName, group);
    }

    const command = normalizedCommand(record.pathName);
    if (
      command &&
      !record.evidenceLimited &&
      !isExpectedSystemServiceImage(record)
    ) {
      const group = commandGroups.get(command) ?? [];
      group.push(record);
      commandGroups.set(command, group);
    }
  }

  for (const group of nameGroups.values()) {
    if (group.length < 2) continue;
    for (const record of group) {
      addSignal(record.signals, "duplicate-service-name", 80, `${group.length} pasted rows use this service name. Preserve every row and confirm the authoritative registration.`);
    }
  }

  for (const group of commandGroups.values()) {
    if (group.length < 2) continue;
    for (const record of group) {
      addSignal(record.signals, "duplicate-command-line", 30, `${group.length} services use this exact normalized command line. Confirm whether they belong to one installed product.`);
    }
  }

  return records.map(rankRecord);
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

  const classified = parsed.records
    .filter((record) => record.name || record.pathName)
    .map(classify);
  const records = annotateInventory(classified)
    .sort((left, right) =>
      PRIORITY_ORDER[left.priority] - PRIORITY_ORDER[right.priority] ||
      right.score - left.score ||
      left.name.localeCompare(right.name),
    );

  const counts = { priority: 0, investigate: 0, context: 0, unclassified: 0, baseline: 0 };
  for (const record of records) counts[record.priority] += 1;

  return {
    format: parsed.format,
    records,
    counts,
    limitedEvidenceCount: records.filter((record) => record.evidenceLimited).length,
  };
}
