<script setup>
import { computed, ref } from "vue";

import {
  reviewServiceOutput,
  SERVICE_REVIEW_MAX_CHARACTERS,
} from "../tools/service-review.js";
import { serviceReviewStatus } from "../tools/service-status.js";
import { useToolsSession } from "../tools/tools-session.js";
import ServiceReviewFinding from "./ServiceReviewFinding.vue";

defineEmits(["back"]);

const session = useToolsSession();
const { persistenceAvailable } = session;
const draft = session.state.services;
const input = computed({
  get: () => draft.input,
  set: (value) => {
    draft.input = value;
  },
});
const result = ref(null);
const statusMessage = ref("");

const collectionCommand = `Get-CimInstance Win32_Service |
  Select-Object Name, State, StartName, PathName`;

const priorityLabels = {
  priority: "Priority review",
  investigate: "Investigate",
  context: "Context check",
  unclassified: "Unclassified",
  baseline: "Baseline-looking",
};

const findings = computed(() =>
  result.value?.records.filter((record) => record.priority !== "baseline") ?? [],
);
const baseline = computed(() =>
  result.value?.records.filter((record) => record.priority === "baseline") ?? [],
);

function applyReview() {
  result.value = reviewServiceOutput(input.value);
  statusMessage.value = result.value.error ? "" : serviceReviewStatus(result.value);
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
  <section class="service-tool" aria-labelledby="tools-dialog-title">
    <button type="button" class="tools-back" data-tool-entry @click="$emit('back')">
      <svg viewBox="0 0 16 16" aria-hidden="true">
        <path d="M10.5 3 5.5 8l5 5" />
      </svg>
      All tools
    </button>

    <div class="service-tool-intro">
      <h2 id="tools-dialog-title">Windows service review</h2>
      <p>
        Rank pasted service rows for manual review. The result uses only the supplied name, state,
        account, and command line; it does not prove that a service is malicious or exploitable.
      </p>
    </div>

    <details class="service-collection">
      <summary>Collect service records</summary>
      <p>Run this command on the reviewed Windows host, then paste the complete table below.</p>
      <pre><code>{{ collectionCommand }}</code></pre>
      <p>
        A narrow console can replace long command lines with ellipses. Those rows remain
        unclassified until you confirm the full value on the host.
      </p>
    </details>

    <p class="service-review-status" role="status" aria-live="polite" aria-atomic="true">
      {{ statusMessage }}
    </p>

    <form class="service-tool-form" @submit.prevent="review">
      <label class="service-input-label" for="windows-service-output">Service table output</label>
      <textarea
        id="windows-service-output"
        v-model="input"
        rows="12"
        :maxlength="SERVICE_REVIEW_MAX_CHARACTERS + 1"
        aria-label="Windows service inventory"
        placeholder="Name    State    StartName    PathName"
        spellcheck="false"
        @input="onInput"
      />
      <p class="tool-session-note">
        <span v-if="persistenceAvailable">Saved in this browser tab until you clear it or close the tab.</span>
        <span v-else>Browser session storage is unavailable. This draft remains only in the current page.</span>
      </p>
      <div class="service-tool-actions">
        <button type="submit" class="service-review-submit" :disabled="!input.trim()">
          Review services
        </button>
        <button type="button" class="service-review-clear" :disabled="!input && !result" @click="clear">
          Clear
        </button>
      </div>
    </form>

    <p v-if="result?.error" class="service-tool-alert" role="alert">
      {{ result.error }}
    </p>

    <div v-if="result && !result.error" class="service-results">
      <div class="service-summary" aria-label="Review summary">
        <span v-for="(label, priority) in priorityLabels" :key="priority">
          <strong>{{ result.counts[priority] }}</strong> {{ label }}
        </span>
        <span><strong>{{ result.format.toUpperCase() }}</strong> input</span>
      </div>

      <p v-if="result.limitedEvidenceCount" class="service-evidence-note">
        {{ result.limitedEvidenceCount }}
        {{ result.limitedEvidenceCount === 1 ? "record has" : "records have" }} a
        missing, truncated, or malformed command line. Treat it as unknown rather than safe.
      </p>

      <p v-if="result.records.length === 0" class="service-empty">
        No service records were found.
      </p>

      <ol v-else class="service-findings">
        <ServiceReviewFinding
          v-for="(record, index) in findings"
          :key="`${record.name}-${record.sourceLine ?? 'record'}-${index}`"
          :record="record"
        />
      </ol>

      <details v-if="baseline.length" class="service-baseline">
        <summary>Baseline-looking: {{ baseline.length }} records</summary>
        <p>
          These rows raised no table-visible rule. This is a sorting aid, not a known-good verdict;
          a trusted host baseline still outranks it.
        </p>
        <ol class="service-findings">
          <ServiceReviewFinding
            v-for="(record, index) in baseline"
            :key="`${record.name}-${record.sourceLine ?? 'record'}-${index}`"
            :record="record"
          />
        </ol>
      </details>
    </div>
  </section>
</template>
