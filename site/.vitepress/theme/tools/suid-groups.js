function groupSuidRows(lines) {
  const groups = /* @__PURE__ */ new Map();
  for (const line of lines) {
    const snap = line.path?.match(/^\/snap\/([^/]+)\/\d+(\/.*)$/);
    const key = snap ? JSON.stringify([
      snap[1],
      snap[2],
      line.priority,
      line.mode,
      line.owner,
      line.group,
      line.signals
    ]) : `line:${line.lineNumber}`;
    const group = groups.get(key);
    if (group) group.push(line);
    else groups.set(key, [line]);
  }
  return [...groups.values()];
}
export {
  groupSuidRows
};
