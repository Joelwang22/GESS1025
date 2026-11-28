export function suidReviewStatus(result) {
  const total = result.lines.length;
  const { priority, investigate, unclassified, baseline } = result.counts;
  return `Review complete. ${total} ${total === 1 ? "record" : "records"}: ${priority} priority, ${investigate} investigate, ${unclassified} unclassified, ${baseline} baseline-looking.`;
}
