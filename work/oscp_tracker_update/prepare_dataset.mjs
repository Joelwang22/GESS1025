import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('work/oscp_tracker_update');
const sourceRows = JSON.parse(fs.readFileSync(path.join(root, 'source_rows.json'), 'utf8'));
const forkRows = JSON.parse(fs.readFileSync(path.join(root, 'difficultyfork_rows.json'), 'utf8'))['OSCP List'];
const lainRows = JSON.parse(fs.readFileSync(path.join(root, 'lain_rows.json'), 'utf8'))['OSCP List'];
const repoRoot = path.join(root, 'Cajac-ProvingGrounds-Writeups');

const practiceLinux = [
  'ClamAV','Pelican','Payday','Snookums','Pebbles','Nibbles','Hetemit','ZenPhoto','Nukem','Cockpit',
  'Clue','Extplorer','Postfish','Hawat','Walla','PC','Apex','Sorcerer','Sybaris','Peppo','Hunit','Readys',
  'HAWordy','Bullybox','Marketing','Exfiltrated','Fanatastic','QuackerJack','Wombo','Flu','Roquefort',
  'Levram','Mzeeav','LaVita','Xposedapi','Zipper','Workaholic','Fired','Scrutiny','SPX','Vmdak','Mantis',
  'BitForge','WallpaperHub','Zab','SpiderSociety','Flink','DevArmor','Outdated','Passport','Filebrowser'
];
const practiceWindows = [
  'Kevin','Internal','Algernon','Jacko','Craft','Squid','Nickel','MedJed','Billyboss','Shenzi','AuthBy',
  'Slort','Hepet','DVR4','Mice','Monster','Fish'
];
const practiceNetworks = ['Access','Nagoya','Hokkaido','Vault','Hutch','Resourced'];
const playLinux = ['Amaterasu','Loly','Potato','Stapler','BBScute','Gaara','Blogger','FunboxEasyEnum','GlasgowSmile'];
const playWindows = ['Sams'];
const courseLabs = ['Medtech','Relia','Skylark','OSCP A','OSCP B','OSCP C'];
const maintained = [...practiceLinux, ...practiceWindows, ...practiceNetworks, ...playLinux, ...playWindows, ...courseLabs];

const normalize = (value) => String(value ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');
const canonical = new Map(maintained.map((name) => [normalize(name), name]));
const playSet = new Set([...playLinux, ...playWindows].map(normalize));
const courseSet = new Set(courseLabs.map(normalize));
const unratedDisplaySet = new Set(['DevArmor', 'Flink'].map(normalize));

// The maintained 2026 LainKusanagi PG shortlist is the current community
// recommendation layer. Keep the older Core 59 entries separately so the
// user's original plan remains visible instead of being silently discarded.
const pgSectionStart = lainRows.findIndex((row) => row?.[0] === 'Proving Grounds Practice');
const pgSectionEnd = lainRows.findIndex((row) => row?.[0]?.startsWith('Virtual Hacking Labs'));
const currentCommunityCore = new Set();
for (let index = pgSectionStart + 3; index < pgSectionEnd; index++) {
  const row = lainRows[index] ?? [];
  for (const value of row.slice(0, 2)) {
    if (value) currentCommunityCore.add(normalize(value));
  }
}
for (const name of ['Access', 'Nagoya', 'Vault', 'SkillForge', 'Tux']) {
  currentCommunityCore.add(normalize(name));
}
for (const name of courseLabs) currentCommunityCore.add(normalize(name));

const legacyCore = new Set(
  sourceRows.filter((row) => row.Track === 'Core 59').map((row) => normalize(row['Box / Lab'])),
);
const sqlmapLimited = new Set(['Pebbles'].map(normalize));
const cloudLimited = new Set(['Pathway', 'Bossline'].map(normalize));
for (const key of sqlmapLimited) currentCommunityCore.delete(key);

// Checked against OffSec's public all-content catalogue on 2026-11-28.
// Keep removed labs in the tracker so historical progress is not lost.
const catalogueUnavailable = new Set([
  'Empire-breakout', 'Helpdesk', 'morbo', 'Mistake', 'Nara', 'Rookie',
  'Sams', 'Hokkaido', 'Mice',
].map(normalize));
const catalogueAvailableOverrides = new Set(['Deception'].map(normalize));

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function cleanRating(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return '';
  if (v === 'very easy') return 'Easy';
  if (v === 'medium') return 'Intermediate';
  if (v === 'very hard') return 'Very Hard';
  if (v === 'easy') return 'Easy';
  if (v === 'intermediate') return 'Intermediate';
  if (v === 'hard') return 'Hard';
  if (v === 'unrated') return 'unrated';
  return '';
}

const extraCommunityData = JSON.parse(
  fs.readFileSync(path.join(root, 'community_ratings_extra.json'), 'utf8'),
);
const browserVerifiedData = JSON.parse(
  fs.readFileSync(path.join(root, 'browser_verified_ratings.json'), 'utf8'),
);
const newCatalogueMachines = fs.readFileSync(
  path.join(root, 'new_catalogue_machines.tsv'),
  'utf8',
).trim().split(/\r?\n/).slice(1).map((line) => {
  const [name, id, access, os, rating] = line.split('\t');
  return { name, id: Number(id), access, os, rating };
});
const newCatalogueByName = new Map(
  newCatalogueMachines.map((item) => [normalize(item.name), item]),
);
const combinedCommunityRatings = {
  ...(extraCommunityData.ratings ?? {}),
  ...(browserVerifiedData.ratings ?? {}),
};
const extraCommunityRatings = new Map(
  Object.entries(combinedCommunityRatings).map(([name, item]) => [
    normalize(name),
    cleanRating(item.rating),
  ]),
);

const topicPatterns = [
  ['Active Directory', /active directory|\bad\b|domain controller|domain joined/i],
  ['Kerberos', /kerberos|kerberoast|as-rep/i],
  ['SMB', /\bsmb\b|samba|cifs/i],
  ['LDAP', /\bldap\b/i],
  ['MSSQL', /mssql|sql server/i],
  ['MySQL', /mysql/i],
  ['PostgreSQL', /postgres/i],
  ['Redis', /redis/i],
  ['NFS', /\bnfs\b/i],
  ['SNMP', /\bsnmp\b/i],
  ['FTP', /\bftp\b/i],
  ['SSH', /\bssh\b|openssh/i],
  ['RDP', /\brdp\b|remote desktop/i],
  ['WinRM', /winrm/i],
  ['WordPress', /wordpress|wpscan/i],
  ['Grav CMS', /grav\s*cms/i],
  ['CMS exploitation', /\bcms\b/i],
  ['Web enumeration', /web enumeration|directory (?:discovery|enumeration|brute)|hidden director/i],
  ['SQL injection', /sql injection|\bsqli\b/i],
  ['Command injection', /command injection|os command/i],
  ['File upload', /file upload|upload vulnerability/i],
  ['Directory traversal', /directory traversal|path traversal/i],
  ['LFI', /local file inclusion|\blfi\b/i],
  ['SSTI', /server-side template injection|\bssti\b/i],
  ['Deserialization', /deserial/i],
  ['XXE', /\bxxe\b|xml external entity/i],
  ['Credential brute forcing', /brute forc|password crack/i],
  ['Default credentials', /default credential/i],
  ['Password reuse', /password reuse|credential reuse/i],
  ['Remote code execution', /remote code execution|\brce\b/i],
  ['Reverse shell', /reverse shell/i],
  ['SUID abuse', /\bsuid\b|setuid/i],
  ['sudo abuse', /sudo permission|sudoers|\bsudo\b/i],
  ['Linux capabilities', /capabilit/i],
  ['Cron abuse', /\bcron\b|scheduled job/i],
  ['PATH hijacking', /path hijack/i],
  ['Service abuse', /service abuse|service misconfig/i],
  ['DLL hijacking', /dll hijack/i],
  ['Token impersonation', /token impersonat|seimpersonate/i],
  ['Privilege escalation', /privilege escalation|priv esc|privesc/i],
];

function topicsFrom(text) {
  const topics = [];
  const cves = [...String(text).matchAll(/CVE-\d{4}-\d{4,7}/gi)].map((m) => m[0].toUpperCase());
  for (const cve of cves) if (!topics.includes(cve)) topics.push(cve);
  for (const [label, pattern] of topicPatterns) if (pattern.test(text) && !topics.includes(label)) topics.push(label);
  return topics;
}

const cajac = new Map();
for (const file of walk(repoRoot).filter((p) => p.toLowerCase().endsWith('.md') && path.basename(p).toLowerCase() !== 'readme.md')) {
  const text = fs.readFileSync(file, 'utf8');
  const heading = text.match(/^#\s+(.+)$/m)?.[1]?.trim() || path.basename(file, '.md');
  const description = text.match(/Lab Description:\s*\n([\s\S]*?)\nReleased:/i)?.[1]?.replace(/\s+/g, ' ').trim() || '';
  const machineLink = text.match(/Machine link:\s*\[[^\]]+\]\((https:\/\/portal\.offsec\.com\/machine\/[^)]+)\)/i)?.[1] || '';
  const relative = path.relative(repoRoot, file).split(path.sep).map(encodeURIComponent).join('/');
  cajac.set(normalize(heading), {
    name: heading,
    type: text.match(/^Type:\s*(.+)$/mi)?.[1]?.trim() || '',
    officialDifficulty: text.match(/^Difficulty:\s*(.+)$/mi)?.[1]?.trim() || '',
    rating: cleanRating(text.match(/^Community Rating:\s*(.+)$/mi)?.[1]),
    os: text.match(/^OS:\s*(.+)$/mi)?.[1]?.trim() || '',
    description,
    machineLink,
    topics: topicsFrom(description),
    writeupUrl: `https://github.com/Cajac/ProvingGrounds-Writeups/blob/main/${relative}`,
  });
}

const forkRatings = new Map();
function addForkCell(cell) {
  const m = String(cell ?? '').trim().match(/^(.*?)\s*-\s*(Very Easy|Easy|Intermediate|Medium|Hard|Very Hard)\s*$/i);
  if (m) forkRatings.set(normalize(m[1]), cleanRating(m[2]));
}
for (let i = 48; i <= 94; i++) for (const cell of forkRows[i] ?? []) addForkCell(cell);
for (let i = 99; i <= 106; i++) addForkCell(forkRows[i]?.[0]);

const sourceByName = new Map(sourceRows.map((row) => [normalize(row['Box / Lab']), row]));
const activeKeys = new Set(maintained.map(normalize));
for (const key of cajac.keys()) activeKeys.add(key);
for (const row of sourceRows) if (row['Source URL']) activeKeys.add(normalize(row['Box / Lab']));

function mergeTopics(sourceValue, discovered) {
  const fromSource = String(sourceValue ?? '').split(/[,;]+/).map((v) => v.trim()).filter(Boolean);
  const seen = new Set();
  const merged = [];
  for (const value of [...fromSource, ...discovered]) {
    const key = normalize(value);
    if (key && !seen.has(key)) {
      seen.add(key);
      merged.push(value);
    }
  }
  return merged.slice(0, 9).join(', ');
}

function tierFor(rating, access, fallback) {
  if (access === 'PEN-200') return 'Tier 7 - PEN-200 Challenge Labs';
  const free = access === 'FREE';
  const r = rating || cleanRating(fallback);
  if (r === 'Easy') return free ? 'Tier 1 - Easy PG Play' : 'Tier 2 - Easy PG Practice';
  if (r === 'Intermediate') return free ? 'Tier 3 - Intermediate PG Play' : 'Tier 4 - Intermediate PG Practice';
  if (r === 'Hard' || r === 'Very Hard') return free ? 'Tier 5 - Hard PG Play' : 'Tier 6 - Hard PG Practice';
  return free ? 'Tier 3 - Unrated PG Play' : 'Tier 6 - Unrated PG Practice';
}

function displayRatingFor(key, communityRating) {
  if (courseSet.has(key)) return 'PEN-200';
  if (unratedDisplaySet.has(key)) return 'unrated';
  return communityRating;
}

function cleanAccess(value) {
  const access = String(value ?? '').trim();
  if (/PEN-200/i.test(access)) return 'PEN-200';
  if (/FREE|PG Play/i.test(access)) return 'FREE';
  if (/PAID|PG Practice/i.test(access)) return 'PAID';
  return access;
}

const allActiveNames = new Map();
for (const name of maintained) allActiveNames.set(normalize(name), name);
for (const [key, item] of cajac) if (!allActiveNames.has(key)) allActiveNames.set(key, item.name);
for (const item of newCatalogueMachines) {
  const key = normalize(item.name);
  if (!allActiveNames.has(key)) allActiveNames.set(key, item.name);
}
for (const row of sourceRows) {
  const key = normalize(row['Box / Lab']);
  if (row['Source URL'] && !allActiveNames.has(key)) allActiveNames.set(key, row['Box / Lab']);
}

const activeRows = [];
for (const [key, defaultName] of allActiveNames) {
  if (catalogueUnavailable.has(key)) continue;
  const source = sourceByName.get(key);
  const meta = cajac.get(key);
  const catalogueMeta = newCatalogueByName.get(key);
  const name = canonical.get(key) || source?.['Box / Lab'] || meta?.name || defaultName;
  const access = courseSet.has(key)
    ? 'PEN-200'
    : playSet.has(key)
      ? 'FREE'
      : catalogueMeta?.access || 'PAID';
  const communityRating = cleanRating(catalogueMeta?.rating)
    || extraCommunityRatings.get(key)
    || meta?.rating
    || forkRatings.get(key)
    || '';
  const rating = displayRatingFor(key, communityRating);
  const topics = mergeTopics(source?.['Hours Spent'], meta?.topics || []);
  const activePriorStatus = source?.Status === 'Not available' ? 'Not Started' : (source?.Status || 'Not Started');
  const status = activePriorStatus === 'Completed' ? 'Completed' : activePriorStatus;
  const progress = typeof source?.['Progress %'] === 'number' ? source['Progress %'] : status === 'Completed' ? 1 : 0;
  activeRows.push({
    'Order': 0,
    'Tier': tierFor(rating, access, source?.Difficulty),
    'Box / Lab': name,
    'Access': access,
    'Track': source?.Track || 'Extended',
    'Official OffSec Plan?': source?.['Official OffSec Plan?'] || (courseSet.has(key) ? 'Yes' : 'No'),
    'Status': status,
    'Progress %': progress,
    'Writeup URL': meta?.writeupUrl || '',
    'Difficulty rating': rating,
    'Topics tested': topics,
    '_oldOrder': source?.Order ?? 10000,
    '_maintained': canonical.has(key),
    '_machineLink': meta?.machineLink || source?.['Source URL'] || '',
  });
}

const tierRank = new Map([
  ['Tier 1 - Easy PG Play', 1], ['Tier 2 - Easy PG Practice', 2],
  ['Tier 3 - Intermediate PG Play', 3], ['Tier 3 - Unrated PG Play', 3],
  ['Tier 4 - Intermediate PG Practice', 4], ['Tier 5 - Hard PG Play', 5],
  ['Tier 6 - Hard PG Practice', 6], ['Tier 6 - Unrated PG Practice', 6],
  ['Tier 7 - PEN-200 Challenge Labs', 7],
]);
activeRows.sort((a, b) => (tierRank.get(a.Tier) - tierRank.get(b.Tier)) || (a._oldOrder - b._oldOrder) || a['Box / Lab'].localeCompare(b['Box / Lab']));
activeRows.forEach((row, index) => { row.Order = index + 1; });

const activeByName = new Map(activeRows.map((row) => [normalize(row['Box / Lab']), row]));
const outputRows = [];

// Keep every available original tracker entry in the main sheet. Current metadata
// may update its access, tier, status, and difficulty label, but user-entered
// URL/topic cells come only from the source workbook.
for (const source of sourceRows) {
  const key = normalize(source['Box / Lab']);
  if (catalogueUnavailable.has(key)) continue;
  const current = activeByName.get(key);
  const access = current?.Access || cleanAccess(source.Access);
  const communityRating = current?.['Difficulty rating'] || extraCommunityRatings.get(key) || forkRatings.get(key) || '';
  const rating = displayRatingFor(key, communityRating);
  const priorStatus = current?.Status || source.Status || 'Not Started';
  const status = priorStatus === 'Completed'
    ? 'Completed'
    : catalogueAvailableOverrides.has(key) && priorStatus === 'Not available'
      ? 'Not Started'
      : priorStatus;
  outputRows.push({
    'Order': 0,
    'Tier': tierFor(rating, access, source.Difficulty),
    'Box / Lab': source['Box / Lab'],
    'Access': access,
    'Track': source.Track || current?.Track || 'Extended',
    'Official OffSec Plan?': source['Official OffSec Plan?'] || current?.['Official OffSec Plan?'] || 'No',
    'Status': status,
    'Progress %': typeof source['Progress %'] === 'number' ? source['Progress %'] : status === 'Completed' ? 1 : 0,
    'Writeup URL': source['Source URL'] || '',
    'Difficulty rating': rating,
    'Topics tested': String(source['Hours Spent'] || '').trim(),
    '_oldOrder': source.Order ?? 10000,
  });
}

// Add current labs absent from the original workbook. Their user-owned fields
// intentionally start blank.
for (const row of activeRows) {
  if (sourceByName.has(normalize(row['Box / Lab']))) continue;
  outputRows.push({
    ...row,
    'Writeup URL': '',
    'Topics tested': '',
    '_oldOrder': 10000 + row.Order,
  });
}

// Classify every available lab without claiming that any public list can
// predict exact exam content. "Current core" follows the maintained PG
// shortlist plus the official PEN-200 challenge sets. "Legacy core" retains
// the user's older shortlist. Confirmed restricted or out-of-scope routes are
// kept visible but removed from the core plan.
for (const row of outputRows) {
  const key = normalize(row['Box / Lab']);
  if (currentCommunityCore.has(key)) {
    row.Track = 'Core 103';
    row['OSCP fit'] = 'Current core';
  } else if (sqlmapLimited.has(key)) {
    row.Track = 'Limited';
    row['OSCP fit'] = 'Limited: SQLMap';
  } else if (cloudLimited.has(key)) {
    row.Track = 'Limited';
    row['OSCP fit'] = 'Limited: cloud';
  } else if (legacyCore.has(key)) {
    row.Track = 'Core 103';
    row['OSCP fit'] = 'Legacy core';
  } else {
    row.Track = 'Extended';
    row['OSCP fit'] = 'Not shortlisted';
  }
}

outputRows.sort((a, b) => (tierRank.get(a.Tier) - tierRank.get(b.Tier)) || (a._oldOrder - b._oldOrder) || a['Box / Lab'].localeCompare(b['Box / Lab']));
outputRows.forEach((row, index) => {
  row.Order = index + 1;
  delete row._oldOrder;
  delete row._maintained;
  delete row._machineLink;
});

const legacyRows = [];
const research = Object.fromEntries([...cajac.entries()].map(([key, value]) => [key, value]));
for (const [name, item] of Object.entries(combinedCommunityRatings)) {
  const key = normalize(name);
  research[key] = {
    ...(research[key] ?? {}),
    name,
    rating: cleanRating(item.rating),
    ratingSource: item.source,
  };
}
fs.writeFileSync(path.join(root, 'prepared_dataset.json'), JSON.stringify({ activeRows: outputRows, legacyRows }, null, 2));
fs.writeFileSync(path.join(root, 'research_map.json'), JSON.stringify(research, null, 2));
fs.writeFileSync(path.join(root, 'dataset_summary.json'), JSON.stringify({
  sourceCount: sourceRows.length,
  activeCount: outputRows.length,
  legacyCount: legacyRows.length,
  newActiveCount: outputRows.filter((row) => !sourceByName.has(normalize(row['Box / Lab']))).length,
  ratedCount: outputRows.filter((row) => ['Easy', 'Intermediate', 'Hard', 'Very Hard'].includes(row['Difficulty rating'])).length,
  difficultyLabelCount: outputRows.filter((row) => row['Difficulty rating']).length,
  writeupCount: outputRows.filter((row) => row['Writeup URL']).length,
  topicsCount: outputRows.filter((row) => row['Topics tested']).length,
  completedCount: outputRows.filter((row) => row.Status === 'Completed').length,
  coreCount: outputRows.filter((row) => row.Track === 'Core 103').length,
  currentCoreCount: outputRows.filter((row) => row['OSCP fit'] === 'Current core').length,
  legacyCoreCount: outputRows.filter((row) => row['OSCP fit'] === 'Legacy core').length,
  coreCompletedCount: outputRows.filter((row) => row.Track === 'Core 103' && row.Status === 'Completed').length,
  limitedCount: outputRows.filter((row) => row.Track === 'Limited').length,
}, null, 2));

console.log(fs.readFileSync(path.join(root, 'dataset_summary.json'), 'utf8'));
