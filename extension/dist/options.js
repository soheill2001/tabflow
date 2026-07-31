function $(id) {
    const el = document.getElementById(id);
    if (!el) {
        throw new Error(`Missing element #${id}`);
    }
    return el;
}
async function send(message) {
    return chrome.runtime.sendMessage(message);
}
function setStatus(message, kind) {
    const el = $("settings-status");
    el.textContent = message;
    el.className = "status" + (kind ? ` ${kind}` : "");
}
async function refresh() {
    const res = await send({ type: "GET_STATE" });
    if (!res.ok || !res.state) {
        setStatus(res.error ?? "Failed to load settings", "err");
        return;
    }
    const autoRestore = $("auto-restore");
    autoRestore.checked = res.state.autoRestore;
    setStatus("", "");
}
async function toggleAutoRestore(enabled) {
    const res = await send({ type: "SET_AUTO_RESTORE", enabled });
    if (!res.ok) {
        setStatus(res.error ?? "Could not update auto-restore", "err");
        await refresh();
        return;
    }
    setStatus(enabled ? "Auto-restore enabled." : "Auto-restore disabled.", "ok");
}
function bindEvents() {
    $("auto-restore").addEventListener("change", (event) => {
        const target = event.target;
        void toggleAutoRestore(target.checked);
    });
}
void refresh();
bindEvents();
export {};
