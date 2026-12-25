import { FileBlob, SpreadsheetFile } from '@oai/artifact-tool';
const input = await FileBlob.load('C:/Users/joelw/Documents/checklist/progress/Personal OffSec_Master_Tracker.xlsm');
const workbook = await SpreadsheetFile.importXlsx(input);
const result = await workbook.help('worksheet.dataValidations', { include: 'index,examples,notes', maxChars: 12000 });
console.log(result.ndjson);
