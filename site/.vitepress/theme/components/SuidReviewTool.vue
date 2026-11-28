<script setup>
import { computed, ref } from "vue";

import { groupSuidRows } from "../tools/suid-groups.js";
import {
  reviewSuidOutput,
  SUID_REVIEW_MAX_CHARACTERS,
} from "../tools/suid-review.js";
import { suidReviewStatus } from "../tools/suid-status.js";
import SuidReviewFinding from "./SuidReviewFinding.vue";

defineEmits(["back"]);

const input = ref("");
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

function review() {
  result.value = reviewSuidOutput(input.value);
  statusMessage.value = result.value.error ? "" : suidReviewStatus(result.value);
}

function clear() {
  input.value = "";
  result.value = null;
  statusMessage.value = "";
}

function onInput() {
  result.value = null;
  statusMessage.value = "";
}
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
      <p>
        Paste a SUID or SGID file search. The review stays in this browser and
        sorts structural anomalies above baseline-looking records.
      </p>
      <details class="suid-method-note">
        <summary>When to use this review</summary>
        <p>
          Run it after gaining a Linux foothold, alongside sudo and file
          capability review. Prefer separate <code>find -ls</code> inventories
          for permission masks <code>-4000</code> and <code>-2000</code>.
          Review every Priority and Investigate row. Baseline-looking means
          compare with the host package baseline, not safe.
        </p>
      </details>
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
      <label for="suid-search-output">SUID search output or metadata-rich listing</label>
      <p id="suid-input-help" class="suid-input-help">
        GNU <code>find -ls</code> output retains mode, ownership, link, size,
        timestamp, and pathname context. Maximum 500 non-empty lines.
      </p>
      <textarea
        id="suid-search-output"
        v-model="input"
        rows="10"
        :maxlength="SUID_REVIEW_MAX_CHARACTERS + 1"
        aria-describedby="suid-input-help"
        placeholder="12345 48 -rwsr-xr-x 1 root root 47520 Aug 14 00:00 /usr/bin/example"
        spellcheck="false"
        @input="onInput"
      />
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
