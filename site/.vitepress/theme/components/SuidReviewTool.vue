<script setup>
import { computed, ref } from "vue";

import { groupSuidRows } from "../tools/suid-groups.js";
import {
  reviewSuidOutput,
  SUID_REVIEW_MAX_CHARACTERS,
} from "../tools/suid-review.js";
import { suidReviewStatus } from "../tools/suid-status.js";
import { useToolsSession } from "../tools/tools-session.js";
import SuidReviewFinding from "./SuidReviewFinding.vue";

defineEmits(["back"]);

const session = useToolsSession();
const { persistenceAvailable } = session;
const draft = session.state.suid;
const input = computed({
  get: () => draft.input,
  set: (value) => {
    draft.input = value;
  },
});
const result = ref(null);
const statusMessage = ref("");

const priorityLabels = {
  priority: "Priority review",
  investigate: "Investigate",
  baseline: "Baseline-looking",
  unclassified: "Unclassified",
};

const reviewGroups = computed(() =>
  result.value
    ? groupSuidRows(result.value.lines.filter((line) => line.priority !== "baseline"))
    : [],
);
const baselineGroups = computed(() =>
  result.value
    ? groupSuidRows(result.value.lines.filter((line) => line.priority === "baseline"))
    : [],
);

function applyReview() {
  result.value = reviewSuidOutput(input.value);
  statusMessage.value = result.value.error ? "" : suidReviewStatus(result.value);
}

function review() {
  draft.reviewed = true;
  applyReview();
}

function clear() {
  input.value = "";
  draft.reviewed = false;
  result.value = null;
  statusMessage.value = "";
}

function onInput() {
  draft.reviewed = false;
  result.value = null;
  statusMessage.value = "";
}

if (draft.reviewed && input.value.trim()) applyReview();
</script>

<template>
  <section class="suid-tool" aria-labelledby="tools-dialog-title">
    <button type="button" class="tools-back" data-tool-entry @click="$emit('back')">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M10.5 3 5.5 8l5 5" />
      </svg>
      All tools
    </button>

    <div class="suid-tool-intro">
      <h2 id="tools-dialog-title">SUID / SGID review</h2>
    </div>

    <p
      class="suid-review-status"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {{ statusMessage }}
    </p>

    <form class="suid-tool-form" @submit.prevent="review">
      <textarea
        id="suid-search-output"
        v-model="input"
        rows="10"
        :maxlength="SUID_REVIEW_MAX_CHARACTERS + 1"
        aria-label="SUID or SGID inventory"
        placeholder="12345 48 -rwsr-xr-x 1 root root 47520 Aug 14 00:00 /usr/bin/example"
        spellcheck="false"
        @input="onInput"
      />
      <p class="tool-session-note">
        <span v-if="persistenceAvailable">Saved in this browser tab until you clear it or close the tab.</span>
        <span v-else>Browser session storage is unavailable. This draft remains only in the current page.</span>
      </p>
      <div class="suid-tool-actions">
        <button type="submit" class="suid-review-submit" :disabled="!input.trim()">
          Review lines
        </button>
        <button type="button" class="suid-review-clear" :disabled="!input && !result" @click="clear">
          Clear
        </button>
      </div>
    </form>

    <p v-if="result?.error" class="suid-tool-alert" role="alert">
      {{ result.error }}
    </p>

    <div v-if="result && !result.error" class="suid-results">
      <div class="suid-summary" aria-label="Review summary">
        <span v-for="(label, priority) in priorityLabels" :key="priority">
          <strong>{{ result.counts[priority] }}</strong> {{ label }}
        </span>
        <span v-if="result.metadataRichCount">
          <strong>{{ result.metadataRichCount }}</strong>
          {{ result.metadataRichCount === 1 ? "metadata-rich row" : "metadata-rich rows" }}
        </span>
        <span v-if="result.findLsCount">
          <strong>{{ result.findLsCount }}</strong> GNU find -ls
          {{ result.findLsCount === 1 ? "record" : "records" }}
        </span>
      </div>

      <p v-if="result.lines.length === 0" class="suid-empty">
        No non-empty lines were provided.
      </p>

      <ol v-else class="suid-findings">
        <template v-for="group in reviewGroups" :key="group[0].lineNumber">
          <SuidReviewFinding v-if="group.length === 1" :line="group[0]" />
          <li v-else class="suid-finding" :data-priority="group[0].priority">
            <details class="suid-snap-group">
              <summary>{{ group[0].basename }}: {{ group.length }} Snap records</summary>
              <p>
                Grouped by package path and review evidence. Revisions remain
                separate records; matching names do not establish identical files.
              </p>
              <ol class="suid-findings suid-findings-nested">
                <SuidReviewFinding
                  v-for="line in group"
                  :key="line.lineNumber"
                  :line="line"
                />
              </ol>
            </details>
          </li>
        </template>
      </ol>

      <details v-if="result.counts.baseline" class="suid-baseline">
        <summary>Baseline-looking: {{ result.counts.baseline }} records</summary>
        <p>
          Common names and locations only. Verify the installed package,
          permissions, and provenance before accepting a host baseline.
        </p>
        <ol class="suid-findings">
          <template v-for="group in baselineGroups" :key="group[0].lineNumber">
            <SuidReviewFinding v-if="group.length === 1" :line="group[0]" />
            <li v-else class="suid-finding" data-priority="baseline">
              <details class="suid-snap-group">
                <summary>{{ group[0].basename }}: {{ group.length }} Snap records</summary>
                <p>Each revision remains a separate source record.</p>
                <ol class="suid-findings suid-findings-nested">
                  <SuidReviewFinding
                    v-for="line in group"
                    :key="line.lineNumber"
                    :line="line"
                  />
                </ol>
              </details>
            </li>
          </template>
        </ol>
      </details>
    </div>
  </section>
</template>
