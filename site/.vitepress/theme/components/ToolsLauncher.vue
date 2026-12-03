<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

import { visibleFocusableElements } from "../tools/dialog-focus.js";
import { provideToolsSession } from "../tools/tools-session.js";
import ServiceReviewTool from "./ServiceReviewTool.vue";
import SuidReviewTool from "./SuidReviewTool.vue";

const open = ref(false);
const session = provideToolsSession();
const view = computed({
  get: () => session.state.view,
  set: (value) => {
    session.state.view = value;
  },
});
const triggerRef = ref(null);
const dialogRef = ref(null);
let previousOverflow = "";
let returnFocusElement = null;

function focusEntry() {
  nextTick(() => {
    dialogRef.value?.querySelector("[data-tool-entry]")?.focus();
  });
}

function openDialog(nextView = view.value, returnFocus = triggerRef.value) {
  view.value = nextView;
  returnFocusElement = returnFocus;
  if (!open.value) {
    previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
  }
  open.value = true;
  focusEntry();
}

function closeDialog() {
  if (!open.value) return;
  open.value = false;
  document.documentElement.style.overflow = previousOverflow;
  const focusTarget = returnFocusElement ?? triggerRef.value;
  returnFocusElement = null;
  nextTick(() => focusTarget?.focus());
}

function onOpenTool(event) {
  if (!["services", "suid"].includes(event.detail?.tool)) return;
  const returnFocus = event.detail?.returnFocus;
  openDialog(event.detail.tool, returnFocus instanceof HTMLElement ? returnFocus : triggerRef.value);
}

function selectTool(tool) {
  if (!["services", "suid"].includes(tool)) return;
  view.value = tool;
  focusEntry();
}

function showPicker() {
  view.value = "picker";
  focusEntry();
}

function onKeydown(event) {
  if (!open.value) return;
  if (event.key === "Escape") {
    event.preventDefault();
    closeDialog();
    return;
  }
  if (event.key !== "Tab" || !dialogRef.value) return;
  const focusable = visibleFocusableElements(dialogRef.value);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable.at(-1);
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onMounted(() => {
  window.addEventListener("keydown", onKeydown);
  window.addEventListener("checklist:open-tool", onOpenTool);
});

onBeforeUnmount(() => {
  window.removeEventListener("keydown", onKeydown);
  window.removeEventListener("checklist:open-tool", onOpenTool);
  document.documentElement.style.overflow = previousOverflow;
});
</script>

<template>
  <div class="tools-launcher-wrap">
    <button
      ref="triggerRef"
      type="button"
      class="tools-launcher"
      aria-haspopup="dialog"
      aria-controls="tools-dialog"
      :aria-expanded="String(open)"
      @click="open ? closeDialog() : openDialog(view.value)"
    >
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d="M3 5.25h12M3 9h12M3 12.75h12" />
        <circle cx="6" cy="5.25" r="1.4" />
        <circle cx="11.5" cy="9" r="1.4" />
        <circle cx="8" cy="12.75" r="1.4" />
      </svg>
      <span>Tools</span>
    </button>

    <Teleport to="body">
      <div v-if="open" class="tools-backdrop" @click.self="closeDialog()">
        <section
          id="tools-dialog"
          ref="dialogRef"
          class="tools-dialog"
          :class="{ 'tools-dialog-reviewer': view !== 'picker' }"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tools-dialog-title"
        >
          <button
            type="button"
            class="tools-close"
            aria-label="Close tools"
            title="Close (Esc)"
            @click="closeDialog()"
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="m4 4 8 8M12 4l-8 8" />
            </svg>
          </button>

          <div class="tools-dialog-body">
            <div v-if="view === 'picker'" class="tools-picker">
              <header class="tools-picker-head">
                <h2 id="tools-dialog-title">Tools</h2>
                <p>Small local utilities for evidence you already collected.</p>
              </header>
              <button
                type="button"
                class="tools-picker-row"
                data-tool-entry
                @click="selectTool('services')"
              >
                <span class="tools-picker-mark" aria-hidden="true">
                  <svg viewBox="0 0 20 20">
                    <path d="M4 4.5h12v11H4zM7 8h6M7 11h3M14.5 12.5l2 2M14.5 12.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
                  </svg>
                </span>
                <span class="tools-picker-copy">
                  <strong>Windows service review</strong>
                  <span>Rank pasted service records and explain every signal.</span>
                </span>
                <svg class="tools-picker-arrow" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="m6 3 5 5-5 5" />
                </svg>
              </button>
              <button
                type="button"
                class="tools-picker-row"
                @click="selectTool('suid')"
              >
                <span class="tools-picker-mark" aria-hidden="true">
                  <svg viewBox="0 0 20 20">
                    <path d="M4 4.5h12v11H4zM7 8h6M7 11h4" />
                  </svg>
                </span>
                <span class="tools-picker-copy">
                  <strong>SUID / SGID review</strong>
                  <span>Sort pasted Linux file inventory locally.</span>
                </span>
                <svg class="tools-picker-arrow" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="m6 3 5 5-5 5" />
                </svg>
              </button>
            </div>

            <ServiceReviewTool v-else-if="view === 'services'" @back="showPicker" />
            <SuidReviewTool v-else @back="showPicker" />
          </div>
        </section>
      </div>
    </Teleport>
  </div>
</template>
