import fs from "node:fs/promises";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const inputPath = "C:/Users/joelw/Documents/checklist/progress/Personal OffSec_Master_Tracker.xlsm";
const outputPath = "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/source_rows.json";

const input = await FileBlob.load(inputPath);
const workbook = await SpreadsheetFile.importXlsx(input);
const sheet = workbook.worksheets.getItem("Master Tracker");
const rows = sheet.getRange("A1:R220").values;
const [headers, ...data] = rows;
const records = data.map((row) => Object.fromEntries(headers.map((header, index) => [header, row[index] ?? null])));
await fs.writeFile(outputPath, JSON.stringify(records, null, 2), "utf8");
console.log(JSON.stringify(records.map((row) => row["Box / Lab"])));
