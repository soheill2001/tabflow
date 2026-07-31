import type { AppState, MessageResponse, SavedSession } from "./src/types.js";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing element #${id}`);
  }
  return el;
}

async function send<T extends MessageResponse>(
  message: Record<string, unknown>
): Promise<T> {
  return chrome.runtime.sendMessage(message) as Promise<T>;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleString();
}

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderLabels(session: SavedSession): string {
  if (!session.labels.length) {
    return "";
  }
  const badges = session.labels
    .map((label) => `<span class="label-badge">${escapeHtml(label)}</span>`)
    .join("");
  return `<div class="session-labels">${badges} <span class="sync-hint" title="Synced via chrome.storage.sync">☁</span></div>`;
}

function renderSessions(state: AppState): void {
  const list = $("session-list");
  list.innerHTML = "";

  for (const session of state.sessions) {
    const li = document.createElement("li");
    li.className = "session-item";

    const meta = document.createElement("div");
    meta.className = "session-meta";
    meta.innerHTML = `
      <div>
        <div class="session-name">${escapeHtml(session.name)}</div>
        <div class="session-detail">${session.tabCount} tabs · ${formatDate(session.createdAt)}</div>
        ${renderLabels(session)}
      </div>
    `;

    const actions = document.createElement("div");
    actions.className = "session-actions";

    const restoreBtn = document.createElement("button");
    restoreBtn.type = "button";
    restoreBtn.className = "btn btn-small restore-btn";
    restoreBtn.textContent = "Restore";
    restoreBtn.addEventListener("click", () => void restoreSession(session.id));

    const exportJsonBtn = document.createElement("button");
    exportJsonBtn.type = "button";
    exportJsonBtn.className = "btn btn-small export-btn";
    exportJsonBtn.textContent = "JSON";
    exportJsonBtn.title = "Export as JSON";
    exportJsonBtn.addEventListener("click", () =>
      void exportSession(session.id, "json")
    );

    const exportHtmlBtn = document.createElement("button");
    exportHtmlBtn.type = "button";
    exportHtmlBtn.className = "btn btn-small export-btn";
    exportHtmlBtn.textContent = "HTML";
    exportHtmlBtn.title = "Export as HTML";
    exportHtmlBtn.addEventListener("click", () =>
      void exportSession(session.id, "html")
    );

    const labelsBtn = document.createElement("button");
    labelsBtn.type = "button";
    labelsBtn.className = "btn btn-small labels-btn";
    labelsBtn.textContent = "Labels";
    labelsBtn.title = "Edit labels (synced across devices)";
    labelsBtn.addEventListener("click", () => void editLabels(session));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "btn btn-small delete-btn";
    deleteBtn.textContent = "Delete";
    deleteBtn.addEventListener("click", () => void deleteSession(session.id));

    actions.append(restoreBtn, exportJsonBtn, exportHtmlBtn, labelsBtn, deleteBtn);
    li.append(meta, actions);
    list.appendChild(li);
  }

  const empty = $("empty-state");
  empty.classList.toggle("hidden", state.sessions.length > 0);
}

function renderState(state: AppState): void {
  $("tab-count").textContent = `${state.currentTabCount} open tabs`;
  $("save-hint").textContent =
    `${state.sessions.length} sessions · export & label sync enabled`;
  $("save-hint").classList.remove("warn");

  const statusHint = $("status-hint");
  statusHint.textContent = "";
  statusHint.classList.remove("warn");

  const autoRestore = $("auto-restore") as HTMLInputElement;
  autoRestore.checked = state.autoRestore;

  renderSessions(state);
}

async function refresh(): Promise<void> {
  const res = await send<MessageResponse>({ type: "GET_STATE" });
  if (!res.ok || !res.state) {
    showError(res.error ?? "Failed to load state");
    return;
  }
  renderState(res.state);
}

async function saveSession(): Promise<void> {
  const name = window.prompt("Session name (optional):");
  if (name === null) {
    return;
  }
  const res = await send<MessageResponse>({
    type: "SAVE_SESSION",
    name: name || undefined,
  });
  if (!res.ok) {
    showError(res.error ?? "Save failed");
    return;
  }
  if (res.state) {
    renderState(res.state);
  }
}

async function restoreSession(sessionId: string): Promise<void> {
  if (!window.confirm("Restore this session? Current windows will be replaced.")) {
    return;
  }
  const res = await send<MessageResponse>({
    type: "RESTORE_SESSION",
    sessionId,
  });
  if (!res.ok) {
    showError(res.error ?? "Restore failed");
    return;
  }
  if (res.state) {
    renderState(res.state);
  }
}

async function exportSession(
  sessionId: string,
  format: "json" | "html"
): Promise<void> {
  const res = await send<MessageResponse>({
    type: "EXPORT_SESSION",
    sessionId,
    format,
  });
  if (!res.ok || !res.exportData || !res.exportFilename) {
    showError(res.error ?? "Export failed");
    return;
  }
  const mime = format === "html" ? "text/html" : "application/json";
  downloadFile(res.exportFilename, res.exportData, mime);
}

async function editLabels(session: SavedSession): Promise<void> {
  const labelsInput = window.prompt(
    "Comma-separated labels (synced across devices):",
    session.labels.join(", ")
  );
  if (labelsInput === null) {
    return;
  }
  const labels = labelsInput
    .split(",")
    .map((label) => label.trim())
    .filter(Boolean);
  const res = await send<MessageResponse>({
    type: "UPDATE_SESSION_LABELS",
    sessionId: session.id,
    labels,
  });
  if (!res.ok) {
    showError(res.error ?? "Could not update labels");
    return;
  }
  if (res.state) {
    renderState(res.state);
  }
}

async function deleteSession(sessionId: string): Promise<void> {
  if (!window.confirm("Delete this saved session?")) {
    return;
  }
  const res = await send<MessageResponse>({
    type: "DELETE_SESSION",
    sessionId,
  });
  if (!res.ok) {
    showError(res.error ?? "Delete failed");
    return;
  }
  if (res.state) {
    renderState(res.state);
  }
}

async function toggleAutoRestore(enabled: boolean): Promise<void> {
  const res = await send<MessageResponse>({
    type: "SET_AUTO_RESTORE",
    enabled,
  });
  if (!res.ok) {
    showError(res.error ?? "Could not update setting");
    await refresh();
    return;
  }
  if (res.state) {
    renderState(res.state);
  }
}

function showError(message: string): void {
  const hint = $("status-hint");
  hint.textContent = message;
  hint.classList.add("warn");
}

function bindEvents(): void {
  $("save-btn").addEventListener("click", () => void saveSession());
  $("options-btn").addEventListener("click", () => {
    void chrome.runtime.openOptionsPage();
  });
  $("auto-restore").addEventListener("change", (event) => {
    const target = event.target as HTMLInputElement;
    void toggleAutoRestore(target.checked);
  });
}

void refresh();
bindEvents();
