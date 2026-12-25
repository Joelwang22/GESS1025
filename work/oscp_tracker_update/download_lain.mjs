import fs from "node:fs/promises";

const downloads = [
  {
    url: "https://docs.google.com/spreadsheets/d/18weuz_Eeynr6sXFQ87Cd5F0slOj9Z6rt/export?format=xlsx&gid=487240997",
    outputPath: "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/Lainkusanagi_OSCP_Like.xlsx",
  },
  {
    url: "https://docs.google.com/spreadsheets/d/13YoNQuY6HC5ot-lZiX2tY9pR5mvwnp3xV6lHs78DlqQ/export?format=xlsx",
    outputPath: "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/Lain_Difficulty_Fork.xlsx",
  },
  {
    url: "https://docs.google.com/spreadsheets/d/1nzEN0G6GzneWCfs6qte6Qqv-i8cV_j6po-tFlZAOx1k/export?format=xlsx",
    outputPath: "C:/Users/joelw/Documents/checklist/work/oscp_tracker_update/Combined_OSCP_Tracker.xlsx",
  },
];

for (const { url, outputPath } of downloads) {
  const response = await fetch(url, { redirect: "follow" });
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  await fs.writeFile(outputPath, bytes);
  console.log(`${outputPath}\n${bytes.byteLength}`);
}
