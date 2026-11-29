import assert from "node:assert/strict";
import test from "node:test";

import {
  reviewServiceOutput,
  SERVICE_REVIEW_MAX_CHARACTERS,
} from "../site/.vitepress/theme/tools/service-review.js";
import { serviceReviewStatus } from "../site/.vitepress/theme/tools/service-status.js";

test("reviews PowerShell JSON without depending on property casing", () => {
  const result = reviewServiceOutput(JSON.stringify([
    {
      name: "Updater",
      state: "Running",
      startname: "LocalSystem",
      pathname: "C:\\Users\\Public\\updater.exe -service",
      startmode: "Auto",
    },
    {
      Name: "EventLog",
      State: "Running",
      StartName: "NT AUTHORITY\\LocalService",
      PathName: "C:\\Windows\\System32\\svchost.exe -k LocalServiceNetworkRestricted",
    },
  ]));

  assert.equal(result.format, "json");
  assert.equal(result.records[0].name, "Updater");
  assert.equal(result.records[0].priority, "priority");
  assert.ok(result.records[0].signals.some((signal) => signal.id === "user-writable-location"));
  assert.equal(result.records[1].priority, "baseline");
});

test("parses ConvertTo-Csv output with commas and escaped quotes", () => {
  const result = reviewServiceOutput([
    '"Name","State","StartName","PathName"',
    '"OddSvc","Running","LocalSystem","\\\\server\\share\\service.exe --label ""north, east"""',
  ].join("\n"));

  assert.equal(result.format, "csv");
  assert.equal(result.records[0].pathName, '\\\\server\\share\\service.exe --label "north, east"');
  assert.ok(result.records[0].signals.some((signal) => signal.id === "network-path"));
  assert.equal(result.records[0].priority, "investigate");
});

test("parses the aligned table shape and marks ellipsized commands as unclassified", () => {
  const result = reviewServiceOutput(`
Name              State   StartName                   PathName
----              -----   ---------                   --------
AppHostSvc        Running localSystem                 C:\\Windows\\system32\\svchost.exe -k apphost
CentralAdminAgent Stopped LocalSystem                 "C:\\Program Files (x86)\\fiScanner\\Scann...
LSM               Running
`);

  assert.equal(result.format, "table");
  assert.equal(result.records.length, 3);
  const truncated = result.records.find((record) => record.name === "CentralAdminAgent");
  assert.equal(truncated.priority, "unclassified");
  assert.ok(truncated.signals.some((signal) => signal.id === "truncated-path"));
  const missing = result.records.find((record) => record.name === "LSM");
  assert.ok(missing.signals.some((signal) => signal.id === "missing-path"));
});

test("separates a path weakness from maliciousness and weights LocalSystem exposure", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Name: "VendorAgent",
    State: "Running",
    StartName: "LocalSystem",
    PathName: "C:\\Program Files\\Vendor Agent\\agent.exe --service",
  }));

  assert.equal(result.records[0].priority, "investigate");
  assert.ok(result.records[0].signals.some((signal) => signal.id === "unquoted-path"));
  assert.match(
    result.records[0].signals.find((signal) => signal.id === "unquoted-path").detail,
    /not proof of malware/i,
  );
});

test("prioritizes encoded shell commands and unexpected built-in images", () => {
  const result = reviewServiceOutput(JSON.stringify([
    {
      Name: "JobRunner",
      State: "Running",
      StartName: "LocalSystem",
      PathName: '"C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe" -EncodedCommand SQBFAFgA',
    },
    {
      Name: "Spooler",
      State: "Running",
      StartName: "LocalSystem",
      PathName: "C:\\Windows\\System32\\notspooler.exe",
    },
  ]));

  assert.equal(result.records[0].priority, "priority");
  assert.equal(result.records[1].priority, "priority");
  assert.ok(result.records.flatMap((record) => record.signals).some((signal) => signal.id === "encoded-or-download-command"));
  assert.ok(result.records.flatMap((record) => record.signals).some((signal) => signal.id === "unexpected-system-service-image"));
});

test("does not trust a familiar Windows filename outside its canonical directory", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Name: "EventLog",
    State: "Running",
    StartName: "NT AUTHORITY\\LocalService",
    PathName: "C:\\Windows\\Tasks\\svchost.exe -k LocalServiceNetworkRestricted",
  }));

  assert.equal(result.records[0].priority, "priority");
  assert.ok(result.records[0].signals.some((signal) => signal.id === "unexpected-system-service-image"));
});

test("flags unexpanded user and temporary environment paths", () => {
  const result = reviewServiceOutput(JSON.stringify([
    {
      Name: "TempRunner",
      State: "Running",
      StartName: "LocalSystem",
      PathName: "%TEMP%\\svc.exe",
    },
    {
      Name: "ProfileRunner",
      State: "Running",
      StartName: "LocalSystem",
      PathName: "%USERPROFILE%\\svc.exe",
    },
  ]));

  assert.equal(result.records[0].priority, "priority");
  assert.equal(result.records[1].priority, "priority");
  assert.ok(result.records.every((record) => record.signals.some((signal) => signal.id === "relative-path")));
  assert.ok(result.records.every((record) => record.signals.some((signal) => signal.id === "user-writable-location")));
  const temporary = result.records.find((record) => record.name === "TempRunner");
  assert.ok(temporary.signals.some((signal) => signal.id === "temporary-location"));
});

test("treats a stopped defense service as a baseline question, not a verdict", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Name: "WinDefend",
    State: "Stopped",
    StartName: "LocalSystem",
    PathName: '"C:\\ProgramData\\Microsoft\\Windows Defender\\Platform\\MsMpEng.exe"',
  }));

  assert.equal(result.records[0].priority, "investigate");
  const signal = result.records[0].signals.find((entry) => entry.id === "defense-service-stopped");
  assert.match(signal.detail, /another security product may explain/i);
});

test("reviews enriched audit JSON and prioritizes current-token control paths", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Schema: "oscp-service-audit",
    SchemaVersion: 2,
    ComputerName: "LAB-WS01",
    Token: { Name: "LAB\\student", Sid: "S-1-5-21-1000" },
    Services: [
      {
        Name: "VendorAgent",
        State: "Running",
        StartMode: "Auto",
        StartName: "LocalSystem",
        PathName: '"C:\\Program Files\\Vendor\\agent.exe" --service',
        Binary: {
          ExpandedPath: "C:\\Program Files\\Vendor\\agent.exe",
          Exists: true,
          SignatureStatus: "Valid",
          Signer: "CN=Vendor Ltd",
          CanReplace: true,
          FileAcl: { CanWrite: true, Owner: "BUILTIN\\Administrators" },
          ParentAcl: { CanCreateFiles: true },
        },
        Registry: {
          ImagePath: '"C:\\Program Files\\Vendor\\agent.exe" --service',
          Acl: { CanWrite: true },
          ParametersAcl: null,
        },
        ServiceSecurity: {
          CanChangeConfig: true,
          CanWriteSecurity: false,
          CanStart: true,
          CanStop: true,
          CurrentUserRights: ["SERVICE_CHANGE_CONFIG", "SERVICE_START", "SERVICE_STOP"],
        },
        UnquotedCandidates: [],
        AuditErrors: [],
        AuditComplete: true,
      },
    ],
    Drivers: [],
    CollectorErrors: [],
  }));

  assert.equal(result.format, "audit-json");
  assert.equal(result.auditMetadata.computerName, "LAB-WS01");
  assert.deepEqual(result.coverage, {
    enrichedRecords: 1,
    completeRecords: 1,
    partialRecords: 0,
    services: 1,
    drivers: 0,
    collectorErrors: 0,
  });
  assert.equal(result.records[0].priority, "priority");
  assert.ok(result.records[0].signals.some((signal) => signal.id === "binary-writable"));
  assert.ok(result.records[0].signals.some((signal) => signal.id === "service-change-config"));
  assert.ok(result.records[0].signals.some((signal) => signal.id === "service-registry-writable"));
});

test("separates a merely unquoted path from a writable candidate", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Schema: "oscp-service-audit",
    SchemaVersion: 2,
    Services: [
      {
        Name: "Vendor Agent",
        StartName: "LocalSystem",
        PathName: "C:\\Program Files\\Vendor Agent\\agent.exe --service",
        Binary: {
          ExpandedPath: "C:\\Program Files\\Vendor Agent\\agent.exe",
          Exists: true,
          SignatureStatus: "Valid",
          Signer: "CN=Vendor Ltd",
          CanReplace: false,
          FileAcl: { CanWrite: false },
          ParentAcl: { CanCreateFiles: false },
        },
        Registry: { ImagePath: "C:\\Program Files\\Vendor Agent\\agent.exe --service", Acl: { CanWrite: false } },
        ServiceSecurity: { CanChangeConfig: false, CanWriteSecurity: false, CanStart: false, CanStop: false },
        UnquotedCandidates: [
          { Path: "C:\\Program.exe", Exists: false, CanCreateOrReplace: true },
          { Path: "C:\\Program Files\\Vendor.exe", Exists: false, CanCreateOrReplace: false },
        ],
        AuditErrors: [],
        AuditComplete: true,
      },
    ],
    Drivers: [],
  }));

  const record = result.records[0];
  assert.equal(record.priority, "priority");
  assert.ok(record.signals.some((signal) => signal.id === "unquoted-path"));
  const exploitable = record.signals.find((signal) => signal.id === "unquoted-path-exploitable");
  assert.match(exploitable.detail, /C:\\Program\.exe/);
});

test("detects writable hosted service DLLs and preserves driver coverage", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Schema: "oscp-service-audit",
    SchemaVersion: 2,
    Services: [],
    Drivers: [
      {
        Name: "ExampleDriver",
        StartName: "LocalSystem",
        PathName: "C:\\Windows\\System32\\drivers\\example.sys",
        Binary: {
          ExpandedPath: "C:\\Windows\\System32\\drivers\\example.sys",
          Exists: true,
          SignatureStatus: "Valid",
          Signer: "CN=Microsoft Windows",
          CanReplace: false,
          FileAcl: { CanWrite: false },
          ParentAcl: { CanCreateFiles: false },
        },
        ServiceDll: {
          ExpandedPath: "C:\\ProgramData\\Vendor\\service.dll",
          Exists: true,
          SignatureStatus: "NotSigned",
          CanReplace: true,
          FileAcl: { CanWrite: true },
          ParentAcl: { CanCreateFiles: true },
        },
        Registry: { ImagePath: "C:\\Windows\\System32\\drivers\\example.sys", Acl: { CanWrite: false } },
        ServiceSecurity: { CanChangeConfig: false, CanWriteSecurity: false, CanStart: false, CanStop: false },
        AuditErrors: [],
        AuditComplete: true,
      },
    ],
  }));

  assert.equal(result.coverage.drivers, 1);
  assert.equal(result.records[0].kind, "Driver");
  assert.equal(result.records[0].priority, "priority");
  assert.ok(result.records[0].signals.some((signal) => signal.id === "service-dll-writable"));
});

test("does not call a partial Microsoft audit baseline-looking", () => {
  const result = reviewServiceOutput(JSON.stringify({
    Schema: "oscp-service-audit",
    SchemaVersion: 2,
    Services: [
      {
        Name: "EventLog",
        StartName: "NT AUTHORITY\\LocalService",
        PathName: "C:\\Windows\\System32\\svchost.exe -k LocalServiceNetworkRestricted",
        Binary: {
          ExpandedPath: "C:\\Windows\\System32\\svchost.exe",
          Exists: true,
          SignatureStatus: "Valid",
          Signer: "CN=Microsoft Windows",
          CanReplace: false,
          FileAcl: { CanWrite: false },
          ParentAcl: { CanCreateFiles: false },
        },
        Registry: { ImagePath: "C:\\Windows\\System32\\svchost.exe -k LocalServiceNetworkRestricted", Acl: { CanWrite: false } },
        ServiceSecurity: { CanChangeConfig: false, CanWriteSecurity: false, CanStart: false, CanStop: false },
        AuditErrors: ["Service security: Access denied"],
        AuditComplete: false,
      },
    ],
    Drivers: [],
  }));

  assert.equal(result.records[0].priority, "unclassified");
  assert.equal(result.coverage.partialRecords, 1);
  assert.ok(result.records[0].signals.some((signal) => signal.id === "audit-incomplete"));
});

test("rejects malformed and oversized input", () => {
  assert.match(reviewServiceOutput("not a service table").error, /No supported service table/);
  assert.match(reviewServiceOutput("x".repeat(SERVICE_REVIEW_MAX_CHARACTERS + 1)).error, /exceeds/);
});

test("status copy is bounded and includes every bucket", () => {
  const status = serviceReviewStatus({
    records: [{}, {}],
    counts: { priority: 1, investigate: 0, context: 0, unclassified: 1, baseline: 0 },
  });
  assert.equal(status, "Review complete. 2 records: 1 priority, 0 investigate, 0 context, 1 unclassified, 0 baseline-looking.");
  assert.ok(status.length < 140);
});
