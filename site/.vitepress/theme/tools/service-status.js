export function serviceReviewStatus(result) {
  const total = result.records.length;
  const noun = total === 1 ? "record" : "records";
  const audit = result.format === "audit-json"
    ? ` Audit coverage: ${result.coverage.completeRecords} complete, ${result.coverage.partialRecords} partial.`
    : "";
  return `Review complete. ${total} ${noun}: ${result.counts.priority} priority, ${result.counts.investigate} investigate, ${result.counts.context} context, ${result.counts.unclassified} unclassified, ${result.counts.baseline} baseline-looking.${audit}`;
}
