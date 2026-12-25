import fs from 'node:fs/promises';
import path from 'node:path';
import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const sourcePath = 'C:/Users/joelw/Documents/checklist/progress/Personal OffSec_Master_Tracker.xlsm';
const workRoot = 'C:/Users/joelw/Documents/checklist/work/oscp_tracker_update';
const outputDir = 'C:/Users/joelw/Documents/checklist/outputs/oscp_tracker_update_20261127';
const outputPath = `${outputDir}/Personal OffSec_Master_Tracker_OSCP_review_styled.xlsx`;
const renderDir = `${workRoot}/final_renders`;

await fs.mkdir(outputDir, { recursive: true });
await fs.mkdir(renderDir, { recursive: true });

const dataset = JSON.parse(await fs.readFile(`${workRoot}/prepared_dataset.json`, 'utf8'));
const input = await FileBlob.load(sourcePath);
const workbook = await SpreadsheetFile.importXlsx(input);

const master = workbook.worksheets.getItem('Master Tracker');
const dashboard = workbook.worksheets.getItem('Dashboard');
const guide = workbook.worksheets.getItem('Guide');
const active = dataset.activeRows;
const activeLast = active.length + 1;

const masterHeaders = ['Order','Access','Difficulty rating','Box / Lab','Track','Status','Progress %','Writeup URL','Topics tested'];
const masterMatrix = [masterHeaders, ...active.map((row) => masterHeaders.map((header) => {
  const value = row[header];
  return value === '' || value == null ? null : value;
}))];

master.tables.getItem('MasterOSCPTable').delete();
master.getRange('A1:Z500').dataValidation.clear();
master.getRange('A1:Z500').conditionalFormats.deleteAll();
master.getRange('A1:Z500').clear({ applyTo: 'all' });
master.getRangeByIndexes(0, 0, masterMatrix.length, masterHeaders.length).values = masterMatrix;

master.getRange('G2').formulas = [[`=IF(F2="Completed",1,IF(F2="PrivEsc",0.75,IF(F2="Foothold",0.5,IF(F2="Enumeration",0.25,IF(F2="Revisit",0.25,0)))))`]];
master.getRange(`G2:G${activeLast}`).fillDown();
master.getRange(`B2:B${activeLast}`).dataValidation = {
  rule: { type: 'list', values: ['FREE','PAID','PEN-200'] },
};
master.getRange(`C2:C${activeLast}`).dataValidation = {
  rule: { type: 'list', values: ['Easy','Intermediate','Hard','Very Hard','unrated','PEN-200'] },
};
master.getRange(`E2:E${activeLast}`).dataValidation = {
  rule: { type: 'list', values: ['Core 103','Extended','Limited'] },
};
master.getRange(`F2:F${activeLast}`).dataValidation = {
  rule: { type: 'list', values: ['Not Started','TODO','Enumeration','Foothold','PrivEsc','Completed','Revisit'] },
};

const masterTable = master.tables.add(`A1:I${activeLast}`, true, 'MasterOSCPTable');
masterTable.style = 'TableStyleMedium2';
masterTable.showBandedRows = true;
masterTable.showFilterButton = true;

master.freezePanes.unfreeze();
master.freezePanes.freezeRows(1);
master.freezePanes.freezeColumns(4);
master.getRange(`G2:G${activeLast}`).format.numberFormat = '0%';
master.getRange(`A1:I${activeLast}`).format.verticalAlignment = 'center';
master.getRange(`I2:I${activeLast}`).format.wrapText = true;
master.getRange(`A1:A${activeLast}`).format.columnWidth = 8;
master.getRange(`B1:B${activeLast}`).format.columnWidth = 21;
master.getRange(`C1:C${activeLast}`).format.columnWidth = 18;
master.getRange(`D1:D${activeLast}`).format.columnWidth = 22;
master.getRange(`E1:E${activeLast}`).format.columnWidth = 14;
master.getRange(`F1:F${activeLast}`).format.columnWidth = 16;
master.getRange(`G1:G${activeLast}`).format.columnWidth = 12;
master.getRange(`H1:H${activeLast}`).format.columnWidth = 52;
master.getRange(`I1:I${activeLast}`).format.columnWidth = 52;
master.getRange(`A1:I1`).format.rowHeight = 28;
master.getRange(`A2:I${activeLast}`).format.rowHeight = 34;

// Export table styles are not consistently rendered by every Excel-compatible app.
// Apply the header and row banding directly so the tracker keeps its appearance.
master.getRange(`A1:I1`).format = {
  fill: '#1F4E78',
  font: { name: 'Arial', size: 10, color: '#FFFFFF', bold: true },
  horizontalAlignment: 'center',
  verticalAlignment: 'center',
  borders: { preset: 'all', style: 'thin', color: '#FFFFFF' },
};
master.getRange(`A2:I${activeLast}`).format.font = { name: 'Arial', size: 10, color: '#1F1F1F' };
for (let row = 2; row <= activeLast; row++) {
  master.getRange(`A${row}:I${row}`).format.fill = row % 2 === 0 ? '#DDEBF7' : '#F7FBFE';
}
master.getRange(`A2:A${activeLast}`).format.horizontalAlignment = 'center';
master.getRange(`G2:G${activeLast}`).format.horizontalAlignment = 'center';

master.getRange(`B2:B${activeLast}`).conditionalFormats.add('containsText', {
  text: 'FREE', format: { fill: '#E2F0D9', font: { color: '#2E7D32', bold: true } },
});
master.getRange(`B2:B${activeLast}`).conditionalFormats.add('containsText', {
  text: 'PAID', format: { fill: '#DDEBF7', font: { color: '#1F4E78', bold: true } },
});
master.getRange(`B2:B${activeLast}`).conditionalFormats.add('containsText', {
  text: 'PEN-200', format: { fill: '#E4DFEC', font: { color: '#7030A0', bold: true } },
});

master.getRange(`C2:C${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Easy', format: { fill: '#E2F0D9', font: { color: '#2E7D32' } },
});
master.getRange(`C2:C${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Intermediate', format: { fill: '#FFF2CC', font: { color: '#7F6000' } },
});
master.getRange(`C2:C${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Hard', format: { fill: '#FCE4D6', font: { color: '#C65911' } },
});
master.getRange(`C2:C${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Very Hard', format: { fill: '#F4CCCC', font: { color: '#9C0006', bold: true } },
});
master.getRange(`C2:C${activeLast}`).conditionalFormats.add('containsText', {
  text: 'unrated', format: { fill: '#E7E6E6', font: { color: '#666666', italic: true } },
});
master.getRange(`C2:C${activeLast}`).conditionalFormats.add('containsText', {
  text: 'PEN-200', format: { fill: '#E4DFEC', font: { color: '#7030A0', bold: true } },
});

master.getRange(`E2:E${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Core 103', format: { fill: '#FCE4D6', font: { color: '#C65911', bold: true } },
});
master.getRange(`E2:E${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Extended', format: { fill: '#EAF3F8', font: { color: '#44546A' } },
});
master.getRange(`E2:E${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Limited', format: { fill: '#F4CCCC', font: { color: '#9C0006', bold: true } },
});

master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Completed', format: { fill: '#E2F0D9', font: { color: '#2E7D32', bold: true } },
});
master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Not Started', format: { fill: '#E7E6E6', font: { color: '#666666' } },
});
master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'TODO', format: { fill: '#FFF2CC', font: { color: '#7F6000', bold: true } },
});
master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Enumeration', format: { fill: '#FFF2CC', font: { color: '#7F6000', bold: true } },
});
master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Foothold', format: { fill: '#FCE4D6', font: { color: '#C65911', bold: true } },
});
master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'PrivEsc', format: { fill: '#E4DFEC', font: { color: '#7030A0', bold: true } },
});
master.getRange(`F2:F${activeLast}`).conditionalFormats.add('containsText', {
  text: 'Revisit', format: { fill: '#FCE4D6', font: { color: '#C65911', bold: true } },
});
master.getRange(`G2:G${activeLast}`).conditionalFormats.add('dataBar', {
  color: '#5B9BD5', thresholds: ['min', 'max'], gradient: true,
});

dashboard.getRange('A1').values = [['OffSec OSCP Prep Tracker']];
dashboard.getRange('A4:A11').values = [[
  'All boxes / labs'],['Completed'],['In progress'],['Not started'],['Overall progress'],['Core 103 completed'],['Writeups linked'],['Community rated'
]];
dashboard.getRange('B4').formulas = [[`=COUNTA('Master Tracker'!D2:D${activeLast})`]];
dashboard.getRange('B5').formulas = [[`=COUNTIF('Master Tracker'!F2:F${activeLast},"Completed")`]];
dashboard.getRange('B6').formulas = [[`=COUNTIF('Master Tracker'!F2:F${activeLast},"Enumeration")+COUNTIF('Master Tracker'!F2:F${activeLast},"Foothold")+COUNTIF('Master Tracker'!F2:F${activeLast},"PrivEsc")+COUNTIF('Master Tracker'!F2:F${activeLast},"Revisit")`]];
dashboard.getRange('B7').formulas = [[`=COUNTIF('Master Tracker'!F2:F${activeLast},"Not Started")+COUNTIF('Master Tracker'!F2:F${activeLast},"TODO")`]];
dashboard.getRange('B8').formulas = [[`=AVERAGE('Master Tracker'!G2:G${activeLast})`]];
dashboard.getRange('B9').formulas = [[`=COUNTIFS('Master Tracker'!E2:E${activeLast},"Core 103",'Master Tracker'!F2:F${activeLast},"Completed")`]];
dashboard.getRange('B10').formulas = [[`=COUNTIF('Master Tracker'!H2:H${activeLast},"<>")`]];
dashboard.getRange('B11').formulas = [[`=COUNTIF('Master Tracker'!C2:C${activeLast},"Easy")+COUNTIF('Master Tracker'!C2:C${activeLast},"Intermediate")+COUNTIF('Master Tracker'!C2:C${activeLast},"Hard")+COUNTIF('Master Tracker'!C2:C${activeLast},"Very Hard")`]];
dashboard.getRange('B4:B7').format.numberFormat = '0';
dashboard.getRange('B8').format.numberFormat = '0.0%';
dashboard.getRange('B9:B11').format.numberFormat = '0';

const readiness = ['Core 103 complete','Medtech complete','Relia complete','Skylark complete','OSCP A complete','OSCP B complete','OSCP C complete'];
dashboard.getRange('F4:G11').clear({ applyTo: 'contents' });
dashboard.getRange('F4').values = [['Readiness indicators']];
dashboard.getRange('F5:F11').values = readiness.map((value) => [value]);
dashboard.getRange('G5').formulas = [[`=IF(COUNTIFS('Master Tracker'!E2:E${activeLast},"Core 103",'Master Tracker'!F2:F${activeLast},"Completed")=103,"YES","NO")`]];
for (let row = 6; row <= 11; row++) {
  const lab = readiness[row - 5];
  dashboard.getRange(`G${row}`).formulas = [[`=IF(COUNTIFS('Master Tracker'!D2:D${activeLast},"${lab.replace(' complete','')}",'Master Tracker'!F2:F${activeLast},"Completed")>0,"YES","NO")`]];
}

const difficultyLabels = ['Easy','Intermediate','Hard','Very Hard','unrated','PEN-200'];
dashboard.getRange('A14:D21').clear({ applyTo: 'contents' });
dashboard.getRange('A14:D14').values = [['Difficulty rating','Total','Completed','Completion %']];
dashboard.getRange('A15:A20').values = difficultyLabels.map((value) => [value]);
for (let row = 15; row <= 20; row++) {
  dashboard.getRange(`B${row}`).formulas = [[`=COUNTIF('Master Tracker'!C2:C${activeLast},A${row})`]];
  dashboard.getRange(`C${row}`).formulas = [[`=COUNTIFS('Master Tracker'!C2:C${activeLast},A${row},'Master Tracker'!F2:F${activeLast},"Completed")`]];
  dashboard.getRange(`D${row}`).formulas = [[`=IF(B${row}=0,0,C${row}/B${row})`]];
}
dashboard.getRange('D15:D20').format.numberFormat = '0.0%';

const accessLabels = ['FREE','PAID','PEN-200'];
dashboard.getRange('A24:D27').clear({ applyTo: 'contents' });
dashboard.getRange('A24:D24').values = [['Access','Total','Completed','Completion %']];
dashboard.getRange('A25:A27').values = accessLabels.map((value) => [value]);
for (let row = 25; row <= 27; row++) {
  dashboard.getRange(`B${row}`).formulas = [[`=COUNTIF('Master Tracker'!B2:B${activeLast},A${row})`]];
  dashboard.getRange(`C${row}`).formulas = [[`=COUNTIFS('Master Tracker'!B2:B${activeLast},A${row},'Master Tracker'!F2:F${activeLast},"Completed")`]];
  dashboard.getRange(`D${row}`).formulas = [[`=IF(B${row}=0,0,C${row}/B${row})`]];
}
dashboard.getRange('D25:D27').format.numberFormat = '0.0%';
if (dashboard.charts.items.length > 0) {
  dashboard.charts.items[0].title = 'Completion by Difficulty';
}

guide.getRange('A1').values = [['How to use the OSCP tracker']];
guide.getRange('A4:B11').clear({ applyTo: 'contents' });
guide.getRange('A4:B10').values = [
  ['Field','How to use it'],
  ['Track','Core 103 combines the maintained 2026 recommendations with useful labs retained from the older Core 59. Extended adds breadth. Limited labs are lower priority because their main route conflicts with current exam scope or tool rules.'],
  ['Status','Move through Not Started, Enumeration, Foothold, PrivEsc, and Completed. Use Revisit when paused.'],
  ['Progress %','Calculated automatically from Status.'],
  ['Writeup URL','Your own links only. Existing URL cells were preserved; new cells are blank.'],
  ['Difficulty rating','OffSec Community Rating where available. unrated means the field is absent; PEN-200 identifies course challenge sets.'],
  ['Topics tested','Your own study notes only. Existing entries were preserved; new cells are blank.'],
];
guide.getRange('D4:F11').clear({ applyTo: 'contents' });
guide.getRange('D4:F7').values = [
  ['Difficulty label','Source','Meaning'],
  ['Easy / Intermediate','OffSec Community Rating','Community-assigned difficulty.'],
  ['Hard / Very Hard','OffSec Community Rating','Community-assigned difficulty.'],
  ['unrated / PEN-200','OffSec catalogue','No exposed community rating / course challenge set.'],
];
guide.getRange('A14:B20').clear({ applyTo: 'contents' });
guide.getRange('A14:B20').values = [
  ['Access label','Meaning'],
  ['FREE','Current free Proving Grounds Play list.'],
  ['PAID','Requires PG Practice or an eligible OffSec subscription.'],
  ['PEN-200','Requires active PEN-200 course lab access.'],
  ['Core 103','77 current recommendations plus 26 retained legacy-core labs.'],
  ['Extended','Available practice outside the focused shortlist.'],
  ['Limited','Lower priority because the main route is restricted or outside current PEN-200 scope.'],
];
guide.getRange('D14:F20').clear({ applyTo: 'contents' });
guide.getRange('D14:F20').values = [
  ['Reference','URL',''],
  ['OSCP+ exam guide','https://help.offsec.com/hc/en-us/articles/360040165632-OSCP-Exam-Guide',''],
  ['OSCP+ knowledge domains','https://help.offsec.com/hc/en-us/articles/37192004980628-Authoritative-References-List-OSCP',''],
  ['Maintained OSCP-like list','https://docs.google.com/spreadsheets/d/18weuz_Eeynr6sXFQ87Cd5F0slOj9Z6rt/edit',''],
  ['PG access information','https://help.offsec.com/hc/en-us/articles/6877756887700-Accessing-PG-Play-and-PG-Practice-Lab-Machines',''],
  ['Community difficulty fork','https://docs.google.com/spreadsheets/d/13YoNQuY6HC5ot-lZiX2tY9pR5mvwnp3xV6lHs78DlqQ/',''],
  ['Public PG writeups','https://github.com/Cajac/ProvingGrounds-Writeups',''],
];
guide.getRange('A23:F29').clear({ applyTo: 'contents' });
guide.getRange('A23:B29').values = [
  ['Machine(s)','Exam caveat and recommended use'],
  ['Pebbles','Limited: SQLMap. The available route uses SQLMap for confirmation and an OS shell. SQLMap is prohibited on the exam. Practice the injection manually or leave it until after the core set.'],
  ['Pathway, Bossline','Limited: cloud. The maintained PG shortlist labels their AWS material as outside the exam, and cloud is absent from the current OSCP+ knowledge domains. Treat these as optional cloud practice.'],
  ['Hutch, Resourced','Core 103. The maintained shortlist keeps their AD work but flags the privilege-escalation portion as outside scope. Use them for AD enumeration, foothold, and lateral movement.'],
  ['Internal, Squid','Core 103. The available walkthroughs use Meterpreter. Metasploit and Meterpreter are restricted to one exam target, not fully banned. Redo them with a standard reverse shell where practical.'],
  ['SunsetNoontide','Extended. The available walkthrough uses a Metasploit exploit module. Use a manual exploit path if you attempt it.'],
  ['All other Extended labs','Not shortlisted. They may teach in-scope skills, but the evidence does not justify calling them core or out of scope. Use them after the core plan or for a specific weak area.'],
];
guide.getRange('A1:F29').format.verticalAlignment = 'center';
guide.getRange('B4:B10').format.wrapText = true;
guide.getRange('F4:F11').format.wrapText = true;
guide.getRange('A23:B29').format.wrapText = true;
guide.getRange('A23:B23').format = {
  fill: '#1F4E78',
  font: { color: '#FFFFFF', bold: true },
};
guide.getRange('A1:A29').format.columnWidth = 24;
guide.getRange('B1:B29').format.columnWidth = 62;
guide.getRange('C1:C29').format.columnWidth = 3;
guide.getRange('D1:D29').format.columnWidth = 32;
guide.getRange('E1:E29').format.columnWidth = 55;
guide.getRange('F1:F29').format.columnWidth = 44;
guide.getRange('A5:F10').format.rowHeight = 46;
guide.getRange('A5:F5').format.rowHeight = 76;
guide.getRange('A24:B29').format.rowHeight = 58;

workbook.recalculate();

const keyInspection = await workbook.inspect({
  kind: 'table,formula,region',
  sheetId: 'Master Tracker',
  range: `A1:I12`,
  include: 'values,formulas',
  maxChars: 18000,
  tableMaxRows: 15,
  tableMaxCols: 12,
  options: { maxResults: 100 },
});
console.log('KEY_INSPECTION');
console.log(keyInspection.ndjson);

const formulaErrors = await workbook.inspect({
  kind: 'match',
  searchTerm: '#REF!|#DIV/0!|#VALUE!|#NAME\\?|#N/A',
  options: { useRegex: true, maxResults: 100 },
  summary: 'final formula error scan',
});
console.log('FORMULA_ERRORS');
console.log(formulaErrors.ndjson);

for (const sheetName of ['Dashboard','Master Tracker','Guide']) {
  const preview = await workbook.render({ sheetName, autoCrop: 'all', scale: 1.15, format: 'png' });
  await fs.writeFile(path.join(renderDir, `${sheetName.replace(/[\\/:*?"<>|]/g, '_')}.png`), new Uint8Array(await preview.arrayBuffer()));
}

const output = await SpreadsheetFile.exportXlsx(workbook);
await output.save(outputPath);

const reopened = await SpreadsheetFile.importXlsx(await FileBlob.load(outputPath));
const reopenedInspection = await reopened.inspect({
  kind: 'table,formula,region',
  sheetId: 'Dashboard',
  range: 'A1:G27',
  include: 'values,formulas',
  maxChars: 16000,
  tableMaxRows: 30,
  tableMaxCols: 8,
  options: { maxResults: 120 },
});
console.log('REOPENED_DASHBOARD');
console.log(reopenedInspection.ndjson);
const reopenedMaster = reopened.worksheets.getItem('Master Tracker');
console.log('REOPENED_MASTER_FEATURES');
console.log(JSON.stringify({
  tables: reopenedMaster.tables.items.map((table) => ({
    name: table.name,
    address: table.getRange().address,
    style: table.style,
    bandedRows: table.showBandedRows,
    filterButtons: table.showFilterButton,
  })),
  dataValidationCount: reopenedMaster.dataValidations.items?.length ?? null,
  conditionalFormattingCount: reopenedMaster.conditionalFormattings.items?.length ?? null,
}));
console.log(JSON.stringify({ outputPath, trackerCount: active.length, activeLast }));
