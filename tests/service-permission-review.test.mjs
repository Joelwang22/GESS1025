import assert from "node:assert/strict";
import test from "node:test";

import {
  buildServicePermissionCommand,
  reviewServicePermissionEvidence,
  SERVICE_PERMISSION_SCHEMA_VERSION,
} from "../site/.vitepress/theme/tools/service-permission-review.js";
import { servicePermissionStatus } from "../site/.vitepress/theme/tools/service-permission-status.js";

const USER_SID = "S-1-5-21-1-2-3-1001";
const AUTHENTICATED_USERS_SID = "S-1-5-11";
const expectedRecord = {
  name: "bd",
  executable: "C:\\bd\\bd.exe",
  startName: "LocalSystem",
};

function permissionEvidence({
  startName = "LocalSystem",
  groupSids = [AUTHENTICATED_USERS_SID],
  file = {},
  parent = {},
  service = {},
  errors = [],
} = {}) {
  return {
    schemaVersion: 1,
    service: {
      name: "bd",
      state: "Running",
      startMode: "Auto",
      startName,
      pathName: '"C:\\bd\\bd.exe"',
      executable: "C:\\bd\\bd.exe",
      ...service,
    },
    token: { userSid: USER_SID, groupSids },
    file: {
      path: "C:\\bd\\bd.exe",
      exists: true,
      ownerSid: "S-1-5-18",
      isReparsePoint: false,
      rules: [],
      error: null,
      ...file,
    },
    parent: {
      path: "C:\\bd",
      exists: true,
      ownerSid: "S-1-5-18",
      isReparsePoint: false,
      rules: [],
      error: null,
      ...parent,
    },
    errors,
  };
}

function rule(rightsValue, type = "Allow", sid = AUTHENTICATED_USERS_SID) {
  return {
    sid,
    type,
    rightsValue,
    isInherited: true,
    inheritanceFlags: "None",
    propagationFlags: "None",
  };
}

function check(result, id) {
  return result.checks.find((entry) => entry.id === id);
}

test("builds a read-only service permission evidence command", () => {
  const command = buildServicePermissionCommand({
    name: "bd",
    state: "Running",
    startMode: "",
    startName: "LocalSystem",
    pathName: '"C:\\bd\\bd.exe"',
    executable: "C:\\bd\\bd.exe",
  });

  assert.equal(SERVICE_PERMISSION_SCHEMA_VERSION, 1);
  assert.match(command, /schemaVersion\s*=\s*1/);
  assert.match(command, /StartMode/);
  assert.match(command, /WindowsIdentity/);
  assert.match(command, /groupSids/);
  assert.match(command, /Get-Acl -LiteralPath/);
  assert.match(command, /rightsValue/);
  assert.match(command, /\[int64\].*FileSystemRights/);
  assert.match(command, /ConvertTo-Json -Depth 8/);
  assert.doesNotMatch(
    command,
    /\b(?:New-Item|Set-Content|Add-Content|Copy-Item|Move-Item|Remove-Item|Start-Process|Invoke-Expression|Start-Service|Stop-Service|Restart-Service)\b/,
  );
});

test("quotes hostile service names and paths in the evidence command", () => {
  const command = buildServicePermissionCommand({
    name: "svc'$(Get-Process);Stop-Service",
    executable: "C:\\odd'$(Get-Process);Stop-Service\\svc.exe",
  });

  assert.match(command, /\$serviceName\s*=\s*'svc''\$\(Get-Process\);Stop-Service'/);
  assert.match(
    command,
    /\$executablePath\s*=\s*'C:\\odd''\$\(Get-Process\);Stop-Service\\svc\.exe'/,
  );
  assert.doesNotMatch(command, /\$serviceName\s*=\s*"/);
  assert.doesNotMatch(command, /\$executablePath\s*=\s*"/);
});

test("permission evidence recognizes direct modification, deletion, and parent replacement", () => {
  const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
    file: { rules: [rule(0x0002 | 0x00010000)] },
    parent: { rules: [rule(0x0002 | 0x0040)] },
  })), expectedRecord);

  assert.equal(result.status, "candidate");
  assert.equal(check(result, "direct-file-modification").outcome, "indicated");
  assert.equal(check(result, "file-deletion").outcome, "indicated");
  assert.equal(check(result, "parent-replacement").outcome, "indicated");
});

test("permission evidence treats Modify and FullControl masks as capabilities", () => {
  for (const rightsValue of [197055, 2032127]) {
    const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
      file: { rules: [rule(rightsValue)] },
    })), expectedRecord);

    assert.equal(check(result, "direct-file-modification").outcome, "indicated");
    assert.equal(check(result, "file-deletion").outcome, "indicated");
  }
});

test("matching deny permission evidence blocks an allow and remains uncertain", () => {
  const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
    file: { rules: [rule(0x0002, "Allow"), rule(0x0002, "Deny", USER_SID)] },
  })), expectedRecord);

  assert.equal(result.status, "uncertain");
  assert.equal(check(result, "direct-file-modification").outcome, "blocked");
});

test("permission evidence does not mistake non-overwrite rights for modification", () => {
  for (const rightsValue of [0x0001, 0x0004, 0x0010, 0x0080, 0x0100, 0x00020000, 0x00040000, 0x00080000]) {
    const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
      file: { rules: [rule(rightsValue)] },
    })), expectedRecord);

    assert.notEqual(check(result, "direct-file-modification").outcome, "indicated");
  }
});

test("permission evidence ignores ACLs for SIDs outside the supplied token", () => {
  const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
    file: { rules: [rule(2032127, "Allow", "S-1-5-21-9-9-9-9999")] },
  })), expectedRecord);

  assert.equal(result.status, "not-indicated");
  assert.equal(check(result, "direct-file-modification").outcome, "absent");
});

test("permission evidence remains uncertain when token or path collection is incomplete", () => {
  const cases = [
    permissionEvidence({ groupSids: null }),
    permissionEvidence({ file: { exists: false } }),
    permissionEvidence({ file: { isReparsePoint: true } }),
    permissionEvidence({ file: { error: "access denied" } }),
    permissionEvidence({ errors: ["service: unavailable"] }),
  ];

  for (const evidence of cases) {
    const result = reviewServicePermissionEvidence(JSON.stringify(evidence), expectedRecord);
    assert.equal(result.status, "uncertain");
    assert.ok(result.warnings.length > 0);
  }
});

test("permission evidence rejects malformed, unsupported, and mismatched input", () => {
  assert.match(reviewServicePermissionEvidence("not json", expectedRecord).error, /JSON/i);
  assert.match(
    reviewServicePermissionEvidence(JSON.stringify({ ...permissionEvidence(), schemaVersion: 2 }), expectedRecord).error,
    /schema/i,
  );
  assert.match(
    reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({ service: { name: "other" } })), expectedRecord).error,
    /service/i,
  );
  assert.match(
    reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({ file: { path: "C:\\other\\svc.exe" } })), expectedRecord).error,
    /path/i,
  );
  assert.match(
    reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
      service: { pathName: '"C:\\other\\svc.exe" --service' },
    })), expectedRecord).error,
    /live service path/i,
  );
});

test("permission evidence rejects malformed collection-state fields", () => {
  const cases = [
    permissionEvidence({ errors: "collection failed" }),
    permissionEvidence({ file: { exists: "true" } }),
    permissionEvidence({ file: { isReparsePoint: "false" } }),
    permissionEvidence({ file: { error: { message: "denied" } } }),
  ];

  for (const evidence of cases) {
    const result = reviewServicePermissionEvidence(JSON.stringify(evidence), expectedRecord);
    assert.match(result.error, /invalid|malformed/i);
  }
});

test("permission evidence matches Windows paths without case or slash sensitivity", () => {
  const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
    service: { executable: "c:/BD/bd.exe" },
    file: { path: "c:/BD/bd.exe", rules: [rule(0x0002)] },
    parent: { path: "c:/BD" },
  })), expectedRecord);

  assert.equal(result.status, "candidate");
});

test("permission evidence does not promote a non-LocalSystem consumer", () => {
  const result = reviewServicePermissionEvidence(JSON.stringify(permissionEvidence({
    startName: "NT AUTHORITY\\LocalService",
    file: { rules: [rule(0x0002)] },
  })), { ...expectedRecord, startName: "NT AUTHORITY\\LocalService" });

  assert.equal(result.status, "not-indicated");
  assert.ok(result.warnings.some((warning) => /LocalSystem/i.test(warning)));
});

test("permission evidence status messages are bounded and distinguish each outcome", () => {
  const messages = {
    candidate: servicePermissionStatus({ status: "candidate" }),
    uncertain: servicePermissionStatus({ status: "uncertain" }),
    "not-indicated": servicePermissionStatus({ status: "not-indicated" }),
  };

  assert.match(messages.candidate, /candidate/i);
  assert.match(messages.uncertain, /uncertain/i);
  assert.match(messages["not-indicated"], /not indicated/i);
  assert.ok(Object.values(messages).every((message) => message.length < 140));
});

