import fs from "node:fs/promises";
import path from "node:path";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const inputPath = "C:/Users/joelw/Documents/checklist/progress/Personal OffSec_Master_Tracker.xlsm";
const outputDir = "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/source_renders";

await fs.mkdir(outputDir, { recursive: true });
const input = await FileBlob.load(inputPath);
const workbook = await SpreadsheetFile.importXlsx(input);

const overview = await workbook.inspect({
  kind: "workbook,sheet,table,definedName,drawing",
  maxChars: 16000,
  tableMaxRows: 12,
  tableMaxCols: 20,
  tableMaxCellChars: 120,
});
console.log("WORKBOOK_OVERVIEW");
console.log(overview.ndjson);

const sheets = workbook.worksheets.items;
for (const sheet of sheets) {
  const used = sheet.getUsedRange();
  const address = used?.address ?? "A1";
  console.log(`SHEET ${sheet.name} USED ${address}`);
  const detail = await workbook.inspect({
    kind: "table,formula,computedStyle,region",
    sheetId: sheet.name,
    range: address,
    include: "values,formulas",
    maxChars: 28000,
    tableMaxRows: 250,
    tableMaxCols: 30,
    tableMaxCellChars: 180,
    options: { maxResults: 500 },
  });
  console.log(detail.ndjson);

  const preview = await workbook.render({
    sheetName: sheet.name,
    autoCrop: "all",
    scale: 1.25,
    format: "png",
  });
  const safeName = sheet.name.replace(/[\\/:*?"<>|]/g, "_");
  await fs.writeFile(path.join(outputDir, `${safeName}.png`), new Uint8Array(await preview.arrayBuffer()));
}
