<script setup>
function openReviewer(event) {
  window.dispatchEvent(
    new CustomEvent("checklist:open-tool", {
      detail: {
        tool: "suid",
        returnFocus: event.currentTarget,
      },
    }),
  );
}
</script>

<template>
  <button
    type="button"
    class="suid-review-shortcut"
    aria-haspopup="dialog"
    aria-controls="tools-dialog"
    @click="openReviewer"
  >
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3.5 3.5h8v11h-8zM6 6.5h3M6 9.5h3M13 11l2.5 2.5M13 11a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
    </svg>
    <span>Review SUID / SGID output</span>
  </button>
</template>
