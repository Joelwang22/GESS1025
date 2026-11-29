<script setup>
function openReviewer(event) {
  window.dispatchEvent(
    new CustomEvent("checklist:open-tool", {
      detail: {
        tool: "services",
        returnFocus: event.currentTarget,
      },
    }),
  );
}
</script>

<template>
  <button
    type="button"
    class="service-review-shortcut"
    aria-haspopup="dialog"
    aria-controls="tools-dialog"
    @click="openReviewer"
  >
    <svg viewBox="0 0 18 18" aria-hidden="true">
      <path d="M3 3.5h9v11H3zM5.5 6.5h4M5.5 9.5h3M12.5 12l2.5 2.5M12.5 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
    </svg>
    <span>Review Windows service output</span>
  </button>
</template>
