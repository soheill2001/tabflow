import type { MessageResponse } from "./src/types.js";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing element #${id}`);
  }
  return el;
}

async function send(message: Record<string, unknown>): Promise<MessageResponse> {
  return chrome.runtime.sendMessage(message) as Promise<MessageResponse>;
}

function setStatus(message: string, kind: "" | "ok" | "err"): void {
  const el = $("settings-status");
  el.textContent = message;
  el.className = "status" + (kind ? ` ${kind}` : "");
}

async function refresh(): Promise<void> {
  const res = await send({ type: "GET_STATE" });
  if (!res.ok || !res.state) {
    setStatus(res.error ?? "Failed to load settings", "err");
    return;
  }

  const autoRestore = $("auto-restore") as HTMLInputElement;
  autoRestore.checked = res.state.autoRestore;
  setStatus("", "");
}

async function toggleAutoRestore(enabled: boolean): Promise<void> {
  const res = await send({ type: "SET_AUTO_RESTORE", enabled });
  if (!res.ok) {
    setStatus(res.error ?? "Could not update auto-restore", "err");
    await refresh();
    return;
  }
  setStatus(enabled ? "Auto-restore enabled." : "Auto-restore disabled.", "ok");
}

function bindEvents(): void {
  $("auto-restore").addEventListener("change", (event) => {
    const target = event.target as HTMLInputElement;
    void toggleAutoRestore(target.checked);
  });
}

void refresh();
bindEvents();

export {};
