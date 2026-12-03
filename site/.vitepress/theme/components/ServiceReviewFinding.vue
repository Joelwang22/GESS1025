<script setup>
import { computed } from "vue";

import ServicePermissionReview from "./ServicePermissionReview.vue";

const props = defineProps({
  record: { type: Object, required: true },
});

const priorityLabels = {
  priority: "Priority review",
  investigate: "Investigate",
  context: "Context check",
  unclassified: "Unclassified",
  baseline: "Baseline-looking",
};

const serviceTitle = computed(() => props.record.name || "Unnamed service");
</script>

<template>
  <li class="service-finding" :data-priority="record.priority">
    <div class="service-finding-head">
      <div>
        <strong>{{ priorityLabels[record.priority] }}</strong>
        <h3>{{ serviceTitle }}</h3>
      </div>
      <span v-if="record.sourceLine">Input line {{ record.sourceLine }}</span>
    </div>

    <code v-if="record.pathName" class="service-finding-path">{{ record.pathName }}</code>
    <p v-else class="service-finding-path service-finding-path-empty">No PathName value supplied</p>

    <dl class="service-finding-facts" aria-label="Observed service facts">
      <div v-if="record.state">
        <dt>State</dt>
        <dd>{{ record.state }}</dd>
      </div>
      <div v-if="record.startMode">
        <dt>Start mode</dt>
        <dd>{{ record.startMode }}</dd>
      </div>
      <div v-if="record.startName">
        <dt>Account</dt>
        <dd><code>{{ record.startName }}</code></dd>
      </div>
      <div v-if="record.executable && !record.evidenceLimited">
        <dt>Parsed image</dt>
        <dd><code>{{ record.executable }}</code></dd>
      </div>
    </dl>

    <ul v-if="record.signals.length" class="service-signals" aria-label="Review signals">
      <li v-for="signal in record.signals" :key="signal.id">
        <strong>{{ signal.label }}</strong>
        <span>{{ signal.detail }}</span>
      </li>
    </ul>
    <p v-else class="service-no-signals">
      No table-visible rule fired. Treat this as baseline-looking, not verified safe.
    </p>

    <details v-if="record.followUp" class="service-follow-up">
      <summary>Confirm this service</summary>
      <p>Run this read-only query on the reviewed host to recover the service's complete values.</p>
      <pre><code>{{ record.followUp }}</code></pre>
    </details>

    <ServicePermissionReview v-if="record.permissionCommand" :record="record" />
  </li>
</template>
