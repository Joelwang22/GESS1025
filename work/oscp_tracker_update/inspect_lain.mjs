import fs from "node:fs/promises";
import { FileBlob, SpreadsheetFile } from "@oai/artifact-tool";

const workbooks = [
  ["Lain", "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/Lainkusanagi_OSCP_Like.xlsx"],
  ["DifficultyFork", "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/Lain_Difficulty_Fork.xlsx"],
  ["Combined", "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/Combined_OSCP_Tracker.xlsx"],
];

for (const [label, inputPath] of workbooks) {
  const input = await FileBlob.load(inputPath);
  const workbook = await SpreadsheetFile.importXlsx(input);
  const sheets = await workbook.inspect({ kind: "workbook,sheet,table", maxChars: 16000, tableMaxRows: 18, tableMaxCols: 20 });
  console.log(`WORKBOOK=${label}`);
  console.log(sheets.ndjson);
  const dump = {};
  for (const sheet of workbook.worksheets.items) {
    const used = sheet.getUsedRange();
    dump[sheet.name] = used.values;
    console.log(`SHEET=${sheet.name} USED=${used.address} ROWS=${used.values.length} COLS=${Math.max(...used.values.map((row) => row.length))}`);
  }
  await fs.writeFile(
    `C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/${label.toLowerCase()}_rows.json`,
    JSON.stringify(dump, null, 2),
    "utf8",
  );
}
