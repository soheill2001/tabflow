import { deleteSession, loadState, mergeSyncedLabels, saveState, syncSessionMeta, updateSessionMeta, upsertSession, } from "./src/storage.js";
import { captureCurrentSession, exportSessionHtml, exportSessionJson, getCurrentTabCount, restoreSession, } from "./src/tab-manager.js";
async function buildAppState() {
    const state = await loadState();
    const sessions = await mergeSyncedLabels(state.sessions);
    return {
        sessions,
        autoRestore: state.autoRestore,
        currentTabCount: await getCurrentTabCount(),
    };
}
async function handleMessage(request) {
    const state = await loadState();
    switch (request.type) {
        case "GET_STATE":
            return { ok: true, state: await buildAppState() };
        case "SAVE_SESSION": {
            const session = await captureCurrentSession(request.name, request.labels);
            await upsertSession(session);
            await syncSessionMeta(session);
            return { ok: true, state: await buildAppState() };
        }
        case "RESTORE_SESSION": {
            const session = state.sessions.find((s) => s.id === request.sessionId);
            if (!session) {
                return { ok: false, error: "Session not found" };
            }
            await restoreSession(session);
            state.lastRestoredSessionId = session.id;
            await saveState(state);
            return { ok: true, state: await buildAppState() };
        }
        case "DELETE_SESSION": {
            await deleteSession(request.sessionId);
            return { ok: true, state: await buildAppState() };
        }
        case "EXPORT_SESSION": {
            const session = state.sessions.find((s) => s.id === request.sessionId);
            if (!session) {
                return { ok: false, error: "Session not found" };
            }
            const safeName = session.name.replace(/[^\w\-]+/g, "_").slice(0, 40);
            if (request.format === "html") {
                return {
                    ok: true,
                    exportData: exportSessionHtml(session),
                    exportFilename: `tabflow_${safeName}.html`,
                };
            }
            return {
                ok: true,
                exportData: exportSessionJson(session),
                exportFilename: `tabflow_${safeName}.json`,
            };
        }
        case "SET_AUTO_RESTORE": {
            state.autoRestore = request.enabled;
            await saveState(state);
            return { ok: true, state: await buildAppState() };
        }
        case "UPDATE_SESSION_LABELS": {
            const updated = await updateSessionMeta(request.sessionId, {
                name: request.name,
                labels: request.labels,
            });
            if (!updated) {
                return { ok: false, error: "Session not found" };
            }
            return { ok: true, state: await buildAppState() };
        }
        default:
            return { ok: false, error: "Unknown request" };
    }
}
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
    handleMessage(request)
        .then(sendResponse)
        .catch((err) => {
        const message = err instanceof Error ? err.message : String(err);
        sendResponse({ ok: false, error: message });
    });
    return true;
});
async function maybeAutoRestore() {
    const state = await loadState();
    if (!state.autoRestore) {
        return;
    }
    const target = state.sessions.find((s) => s.id === state.lastRestoredSessionId) ??
        state.sessions[0];
    if (!target) {
        return;
    }
    try {
        await restoreSession(target);
    }
    catch (err) {
        console.error("TabFlow auto-restore failed:", err);
    }
}
chrome.runtime.onStartup.addListener(() => {
    void maybeAutoRestore();
});
chrome.runtime.onInstalled.addListener(() => {
    void maybeAutoRestore();
});
