<script setup>
import { computed } from "vue";

import { SUID_REVIEW_SIGNAL_LABELS } from "../tools/suid-review.js";
import { SUID_TECHNIQUE_LABELS } from "../tools/suid-inventory.js";

const props = defineProps({
  line: { type: Object, required: true },
});

const priorityLabels = {
  priority: "Priority review",
  investigate: "Investigate",
  baseline: "Baseline-looking",
  unclassified: "Unclassified",
};

const specialBits = computed(() => {
  if (props.line.hasSetuid === undefined) return "Special bits unverified";
  if (props.line.hasSetuid && props.line.hasSetgid) return "SUID + SGID";
  if (props.line.hasSetuid) return "SUID only";
  if (props.line.hasSetgid) return "SGID only";
  return "No SUID or SGID bit";
});

const verification = computed(() => {
  if (props.line.signals.includes("group-or-other-writable")) {
    return "Do not modify this file. Validate writability only with a disposable unprivileged fixture.";
  }
  if (
    props.line.objectType === "regular file" &&
    Number.parseInt(props.line.linkCount ?? "0", 10) > 1
  ) {
    return "Confirm the containing device and inode before trusting this pathname.";
  }
  if (props.line.techniques.includes("privileged-file-read")) {
    return "Test effective-identity behavior only with a non-sensitive operator-owned canary.";
  }
  if (props.line.techniques.includes("privileged-file-write")) {
    return "Model write behavior only against a disposable unprivileged fixture.";
  }
  return "";
});
</script>

<template>
  <li class="suid-finding" :data-priority="line.priority">
    <div class="suid-finding-head">
      <strong>{{ priorityLabels[line.priority] }}</strong>
      <span>Input line {{ line.lineNumber }}</span>
    </div>

    <code class="suid-finding-path">{{ line.path ?? line.original }}</code>

    <dl
      v-if="line.path"
      class="suid-finding-facts"
      aria-label="Observed file facts"
    >
      <div v-if="line.mode">
        <dt>Mode</dt>
        <dd><code>{{ line.mode }}</code></dd>
      </div>
      <div v-if="line.owner || line.group">
        <dt>Owner and group</dt>
        <dd><code>{{ line.owner ?? "unknown" }}:{{ line.group ?? "unknown" }}</code></dd>
      </div>
      <div>
        <dt>Special bits</dt>
        <dd>{{ specialBits }}</dd>
      </div>
      <div v-if="line.objectType && line.objectType !== 'regular file'">
        <dt>Object type</dt>
        <dd>{{ line.objectType }}</dd>
      </div>
      <div
        v-if="line.objectType === 'regular file' && Number.parseInt(line.linkCount ?? '0', 10) > 1"
      >
        <dt>Hard links</dt>
        <dd>{{ line.linkCount }} hard links</dd>
      </div>
    </dl>

    <p v-if="line.linkTarget">
      Unverified link target: <code>{{ line.linkTarget }}</code>
    </p>

    <details v-if="line.reviewedRole" class="suid-finding-disclosure">
      <summary>{{ line.reviewedRole.family }}</summary>
      <p>
        Role reviewed {{ line.reviewedRole.reviewedOn }}. A name match does not
        verify this file.
      </p>
      <p class="suid-reference">Reference: {{ line.reviewedRole.source }}</p>
    </details>

    <p v-if="line.signals.length">
      <strong>Review signals:</strong>
      {{ line.signals.map((signal) => SUID_REVIEW_SIGNAL_LABELS[signal]).join(", ") }}
    </p>
    <p v-if="line.techniques.length">
      <strong>Technique categories:</strong>
      {{ line.techniques.map((technique) => SUID_TECHNIQUE_LABELS[technique]).join(", ") }}
    </p>
    <p v-if="line.confidence">
      <strong>Catalogue match:</strong> {{ line.confidence }} confidence
    </p>
    <p>{{ line.reason }}</p>
    <p v-if="verification" class="suid-finding-verify">
      <strong>Verify</strong> {{ verification }}
    </p>
  </li>
</template>
