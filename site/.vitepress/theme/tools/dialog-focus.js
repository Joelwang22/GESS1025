const DIALOG_FOCUSABLE_SELECTOR = [
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "summary",
  "[href]",
  '[tabindex]:not([tabindex="-1"])',
].join(", ");

export function visibleFocusableElements(root) {
  if (!root?.querySelectorAll) return [];
  return [...root.querySelectorAll(DIALOG_FOCUSABLE_SELECTOR)].filter(
    (element) =>
      typeof element.getClientRects === "function" &&
      element.getClientRects().length > 0,
  );
}
