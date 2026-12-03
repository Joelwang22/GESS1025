<script setup>
import { ref, useId } from "vue";

import {
  reviewServicePermissionEvidence,
  SERVICE_PERMISSION_MAX_CHARACTERS,
} from "../tools/service-permission-review.js";
import { servicePermissionStatus } from "../tools/service-permission-status.js";
import {
  createPermissionDraftKey,
  useToolsSession,
} from "../tools/tools-session.js";

const { record } = defineProps({
  record: { type: Object, required: true },
});

const evidenceId = `service-permission-${useId()}`;
const session = useToolsSession();
const { persistenceAvailable } = session;
const draftKey = createPermissionDraftKey(record);
const savedDraft = session.state.permissions[draftKey];
const evidenceInput = ref(savedDraft?.input ?? "");
const result = ref(null);
const statusMessage = ref("");

function applyReview() {
  result.value = reviewServicePermissionEvidence(evidenceInput.value, record);
  statusMessage.value = result.value.error ? "" : servicePermissionStatus(result.value);
}

function saveDraft(reviewed) {
  session.state.permissions[draftKey] = {
    input: evidenceInput.value,
    reviewed,
  };
}

function reviewPermissions() {
  saveDraft(true);
  applyReview();
}

function clearEvidence() {
  evidenceInput.value = "";
  delete session.state.permissions[draftKey];
  result.value = null;
  statusMessage.value = "";
}

function onInput() {
  if (evidenceInput.value) saveDraft(false);
  else delete session.state.permissions[draftKey];
  result.value = null;
  statusMessage.value = "";
}

if (savedDraft?.reviewed && evidenceInput.value.trim()) applyReview();
</script>

<template>
  <section class="service-permission-review" :data-status="result?.status">
    <details class="service-permission-collection">
      <summary>Collect permission evidence</summary>
      <p>
        Run this read-only PowerShell command on the reviewed host. The path location alone does
        not prove write access.
      </p>
      <pre><code>{{ record.permissionCommand }}</code></pre>
    </details>

    <p class="service-permission-status" role="status" aria-live="polite" aria-atomic="true">
      {{ statusMessage }}
    </p>

    <form class="service-permission-form" @submit.prevent="reviewPermissions">
      <label :for="evidenceId">Permission evidence for {{ record.name }}</label>
      <textarea
        :id="evidenceId"
        v-model="evidenceInput"
        rows="8"
        :maxlength="SERVICE_PERMISSION_MAX_CHARACTERS + 1"
        :aria-label="`Permission evidence for ${record.name}`"
        placeholder='{ "schemaVersion": 1, "service": { ... } }'
        spellcheck="false"
        @input="onInput"
      />
      <p class="tool-session-note">
        <span v-if="persistenceAvailable">Saved in this browser tab until you clear it or close the tab.</span>
        <span v-else>Browser session storage is unavailable. This draft remains only in the current page.</span>
      </p>
      <div class="service-permission-actions">
        <button type="submit" class="service-review-submit" :disabled="!evidenceInput.trim()">
          Review permissions
        </button>
        <button
          type="button"
          class="service-review-clear"
          :disabled="!evidenceInput && !result"
          @click="clearEvidence"
        >
          Clear permission evidence
        </button>
      </div>
    </form>

    <p v-if="result?.error" class="service-tool-alert" role="alert">
      {{ result.error }}
    </p>

    <div v-else-if="result" class="service-permission-result">
      <dl class="service-finding-facts" aria-label="Permission evidence service facts">
        <div v-if="result.service.startMode">
          <dt>Start mode</dt>
          <dd>{{ result.service.startMode }}</dd>
        </div>
        <div v-if="result.service.startName">
          <dt>Account</dt>
          <dd><code>{{ result.service.startName }}</code></dd>
        </div>
      </dl>

      <ul class="service-permission-checks" aria-label="Permission checks">
        <li v-for="entry in result.checks" :key="entry.id" :data-outcome="entry.outcome">
          <strong>{{ entry.id }}</strong>
          <span>{{ entry.outcome }}</span>
          <p>{{ entry.detail }}</p>
        </li>
      </ul>

      <ul v-if="result.warnings.length" class="service-permission-warnings" aria-label="Permission warnings">
        <li v-for="warning in result.warnings" :key="warning">{{ warning }}</li>
      </ul>
    </div>
  </section>
</template>
