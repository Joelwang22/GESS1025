import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';

const input = await FileBlob.load('C:/Users/joelw/Documents/checklist/progress/Personal OffSec_Master_Tracker.xlsm');
const workbook = await SpreadsheetFile.importXlsx(input);

for (const sheet of workbook.worksheets.items) {
  console.log(`SHEET ${sheet.name}`);
  console.log('TABLES', sheet.tables.items.map((table) => ({ name: table.name, address: table.getRange().address, style: table.style, bandedRows: table.showBandedRows, filter: table.showFilterButton })));
}

for (const target of [
  ['Master Tracker', 'A1:R8'],
  ['Dashboard', 'A1:G27'],
  ['Guide', 'A1:F18'],
]) {
  const [sheetName, range] = target;
  const detail = await workbook.inspect({
    kind: 'table,formula,region',
    sheetId: sheetName,
    range,
    include: 'values,formulas',
    maxChars: 20000,
    tableMaxRows: 30,
    tableMaxCols: 20,
    options: { maxResults: 200 },
  });
  console.log(`INSPECT ${sheetName} ${range}`);
  console.log(detail.ndjson);
}
