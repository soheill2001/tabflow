const STORAGE_KEY = "tabflow_state";
const SYNC_META_KEY = "tabflow_session_meta";
const DEFAULT_STATE = {
    sessions: [],
    autoRestore: false,
    lastRestoredSessionId: null,
};
export async function loadState() {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    const stored = result[STORAGE_KEY];
    if (!stored) {
        return { ...DEFAULT_STATE };
    }
    return {
        ...DEFAULT_STATE,
        ...stored,
        sessions: Array.isArray(stored.sessions)
            ? stored.sessions.map(normalizeSession)
            : [],
    };
}
function normalizeSession(session) {
    return {
        ...session,
        labels: Array.isArray(session.labels) ? session.labels : [],
        windows: (session.windows ?? []).map((win) => ({
            ...win,
            groups: win.groups ?? [],
            tabs: (win.tabs ?? []).map((tab) => ({
                ...tab,
                groupId: tab.groupId ?? -1,
            })),
        })),
    };
}
export async function saveState(state) {
    await chrome.storage.local.set({ [STORAGE_KEY]: state });
}
export async function upsertSession(session) {
    const state = await loadState();
    const index = state.sessions.findIndex((s) => s.id === session.id);
    if (index >= 0) {
        state.sessions[index] = session;
    }
    else {
        state.sessions.unshift(session);
    }
    await saveState(state);
}
export async function deleteSession(sessionId) {
    const state = await loadState();
    state.sessions = state.sessions.filter((s) => s.id !== sessionId);
    if (state.lastRestoredSessionId === sessionId) {
        state.lastRestoredSessionId = null;
    }
    await saveState(state);
    await removeSyncedMeta(sessionId);
}
async function loadSyncedMeta() {
    const result = await chrome.storage.sync.get(SYNC_META_KEY);
    const meta = result[SYNC_META_KEY];
    return meta ?? {};
}
async function saveSyncedMeta(meta) {
    await chrome.storage.sync.set({ [SYNC_META_KEY]: meta });
}
async function removeSyncedMeta(sessionId) {
    const meta = await loadSyncedMeta();
    if (!(sessionId in meta)) {
        return;
    }
    delete meta[sessionId];
    await saveSyncedMeta(meta);
}
/** Merge name/labels from chrome.storage.sync into local sessions. */
export async function mergeSyncedLabels(sessions) {
    const meta = await loadSyncedMeta();
    return sessions.map((session) => {
        const synced = meta[session.id];
        if (!synced) {
            return session;
        }
        return {
            ...session,
            name: synced.name || session.name,
            labels: synced.labels?.length ? synced.labels : session.labels,
        };
    });
}
/** Push session name/labels to chrome.storage.sync. */
export async function syncSessionMeta(session) {
    const meta = await loadSyncedMeta();
    meta[session.id] = {
        name: session.name,
        labels: session.labels,
    };
    await saveSyncedMeta(meta);
}
export async function updateSessionMeta(sessionId, patch) {
    const state = await loadState();
    const session = state.sessions.find((s) => s.id === sessionId);
    if (!session) {
        return null;
    }
    if (patch.name !== undefined) {
        session.name = patch.name.trim() || session.name;
    }
    if (patch.labels !== undefined) {
        session.labels = patch.labels
            .map((label) => label.trim())
            .filter(Boolean);
    }
    await saveState(state);
    await syncSessionMeta(session);
    return session;
}
