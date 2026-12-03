import { inject, provide, reactive, ref, watch } from "vue";

export const TOOLS_SESSION_SCHEMA_VERSION = 1;
export const TOOLS_SESSION_STORAGE_KEY = "oscp-checklist:tools-session:v1";

const SERVICE_DRAFT_MAX_CHARACTERS = 250_000;
const SUID_DRAFT_MAX_CHARACTERS = 50_000;
const TOOL_VIEWS = new Set(["picker", "services", "suid"]);
const TOOLS_SESSION_CONTEXT = Symbol("tools-session");

function emptyDraft() {
  return { input: "", reviewed: false };
}

function emptyState() {
  return {
    view: "picker",
    services: emptyDraft(),
    suid: emptyDraft(),
    permissions: {},
  };
}

function defaultStorage() {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  }
  catch {
    return null;
  }
}

function sanitizeDraft(value, maximumCharacters) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return emptyDraft();
  if (typeof value.input !== "string" || value.input.length > maximumCharacters) {
    return emptyDraft();
  }
  return {
    input: value.input,
    reviewed: value.input.trim().length > 0 && value.reviewed === true,
  };
}

function sanitizeState(value) {
  const state = emptyState();
  if (!value || typeof value !== "object" || Array.isArray(value)) return state;

  if (TOOL_VIEWS.has(value.view)) state.view = value.view;
  state.services = sanitizeDraft(value.services, SERVICE_DRAFT_MAX_CHARACTERS);
  state.suid = sanitizeDraft(value.suid, SUID_DRAFT_MAX_CHARACTERS);

  if (value.permissions && typeof value.permissions === "object" && !Array.isArray(value.permissions)) {
    for (const [key, candidate] of Object.entries(value.permissions)) {
      const draft = sanitizeDraft(candidate, SERVICE_DRAFT_MAX_CHARACTERS);
      if (key && draft.input) state.permissions[key] = draft;
    }
  }
  return state;
}

export function loadToolsSession(storage = defaultStorage()) {
  if (!storage) return emptyState();
  try {
    const stored = storage.getItem(TOOLS_SESSION_STORAGE_KEY);
    if (!stored) return emptyState();
    const parsed = JSON.parse(stored);
    if (parsed?.schemaVersion !== TOOLS_SESSION_SCHEMA_VERSION) return emptyState();
    return sanitizeState(parsed);
  }
  catch {
    return emptyState();
  }
}

export function saveToolsSession(state, storage = defaultStorage()) {
  if (!storage) return false;
  try {
    storage.setItem(TOOLS_SESSION_STORAGE_KEY, JSON.stringify({
      schemaVersion: TOOLS_SESSION_SCHEMA_VERSION,
      ...sanitizeState(state),
    }));
    return true;
  }
  catch {
    return false;
  }
}

function normalizeWindowsPath(value) {
  return String(value ?? "")
    .trim()
    .replaceAll("/", "\\")
    .replace(/\\+/g, "\\")
    .replace(/\\+$/, "")
    .toLowerCase();
}

export function createPermissionDraftKey(record) {
  return JSON.stringify([
    String(record?.name ?? "").trim().toLowerCase(),
    normalizeWindowsPath(record?.executable),
  ]);
}

export function provideToolsSession(storage = defaultStorage()) {
  const state = reactive(loadToolsSession(storage));
  const persistenceAvailable = ref(saveToolsSession(state, storage));
  watch(state, () => {
    persistenceAvailable.value = saveToolsSession(state, storage);
  }, { deep: true });
  const context = { state, persistenceAvailable };
  provide(TOOLS_SESSION_CONTEXT, context);
  return context;
}

export function useToolsSession() {
  const context = inject(TOOLS_SESSION_CONTEXT, null);
  if (!context) throw new Error("Tools session context is unavailable.");
  return context;
}
