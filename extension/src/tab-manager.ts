import {
  SavedSession,
  TabGroupSnapshot,
  TabSnapshot,
  WindowSnapshot,
} from "./types.js";

function tabToSnapshot(tab: chrome.tabs.Tab, active: boolean): TabSnapshot {
  return {
    url: tab.url ?? tab.pendingUrl ?? "about:blank",
    title: tab.title ?? tab.url ?? "Untitled",
    pinned: Boolean(tab.pinned),
    active,
    groupId: tab.groupId ?? -1,
  };
}

async function groupsForWindow(windowId: number): Promise<TabGroupSnapshot[]> {
  try {
    const groups = await chrome.tabGroups.query({ windowId });
    return groups.map((group) => ({
      id: group.id,
      title: group.title ?? "",
      color: group.color ?? "grey",
      collapsed: Boolean(group.collapsed),
    }));
  } catch {
    return [];
  }
}

export async function captureCurrentSession(
  name?: string,
  labels: string[] = []
): Promise<SavedSession> {
  const windows = await chrome.windows.getAll({ populate: true });
  const snapshots: WindowSnapshot[] = [];

  for (const win of windows) {
    if (win.id === undefined) {
      continue;
    }
    const tabs = (win.tabs ?? []).map((tab) =>
      tabToSnapshot(tab, tab.id === win.tabs?.find((t) => t.active)?.id)
    );
    snapshots.push({
      tabs,
      groups: await groupsForWindow(win.id),
      focused: Boolean(win.focused),
    });
  }

  const tabCount = snapshots.reduce((sum, w) => sum + w.tabs.length, 0);
  const now = Date.now();

  return {
    id: `session_${now}`,
    name: name?.trim() || `Session ${new Date(now).toLocaleString()}`,
    createdAt: now,
    tabCount,
    labels,
    windows: snapshots,
  };
}

async function applyTabGroups(
  windowId: number,
  createdTabs: chrome.tabs.Tab[],
  windowSnap: WindowSnapshot
): Promise<void> {
  const groupIdMap = new Map<number, number>();
  const tabsByUrl = new Map<string, chrome.tabs.Tab[]>();

  for (const tab of createdTabs) {
    if (!tab.url) {
      continue;
    }
    const list = tabsByUrl.get(tab.url) ?? [];
    list.push(tab);
    tabsByUrl.set(tab.url, list);
  }

  const usedTabIds = new Set<number>();

  for (const groupSnap of windowSnap.groups) {
    const tabIds: number[] = [];

    for (const snap of windowSnap.tabs) {
      if (snap.groupId !== groupSnap.id) {
        continue;
      }
      const candidates = tabsByUrl.get(snap.url) ?? [];
      const match = candidates.find(
        (tab) => tab.id !== undefined && !usedTabIds.has(tab.id)
      );
      if (match?.id !== undefined) {
        tabIds.push(match.id);
        usedTabIds.add(match.id);
      }
    }

    if (tabIds.length === 0) {
      continue;
    }

    const newGroupId = await chrome.tabs.group({ tabIds });
    groupIdMap.set(groupSnap.id, newGroupId);
    await chrome.tabGroups.update(newGroupId, {
      title: groupSnap.title,
      color: groupSnap.color as chrome.tabGroups.ColorEnum,
      collapsed: groupSnap.collapsed,
    });
  }
}

export async function restoreSession(session: SavedSession): Promise<void> {
  const existing = await chrome.windows.getAll();
  for (const win of existing) {
    if (win.id !== undefined) {
      await chrome.windows.remove(win.id);
    }
  }

  for (let i = 0; i < session.windows.length; i++) {
    const windowSnap = session.windows[i];
    const urls = windowSnap.tabs.map((t) => t.url).filter(Boolean);
    if (urls.length === 0) {
      continue;
    }

    const created = await chrome.windows.create({
      url: urls,
      focused: windowSnap.focused && i === 0,
    });

    if (!created.id) {
      continue;
    }

    const tabs = await chrome.tabs.query({ windowId: created.id });

    for (const tab of tabs) {
      const snap = windowSnap.tabs.find((s) => s.url === tab.url);
      if (tab.id !== undefined && snap?.pinned) {
        await chrome.tabs.update(tab.id, { pinned: true });
      }
    }

    await applyTabGroups(created.id, tabs, windowSnap);

    const activeSnap = windowSnap.tabs.find((t) => t.active);
    if (activeSnap) {
      const activeTab = tabs.find((t) => t.url === activeSnap.url);
      if (activeTab?.id !== undefined) {
        await chrome.tabs.update(activeTab.id, { active: true });
      }
    }
  }
}

export function exportSessionJson(session: SavedSession): string {
  return JSON.stringify(session, null, 2);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportSessionHtml(session: SavedSession): string {
  const labelBadges = session.labels
    .map((label) => `<span class="label">${escapeHtml(label)}</span>`)
    .join(" ");

  const windowsHtml = session.windows
    .map((win, index) => {
      const tabsHtml = win.tabs
        .map((tab) => {
          const group = win.groups.find((g) => g.id === tab.groupId);
          const groupTag = group
            ? `<span class="group" style="--group-color:${group.color}">${escapeHtml(group.title || "Group")}</span>`
            : "";
          return `<li>${groupTag}<a href="${escapeHtml(tab.url)}" target="_blank" rel="noopener">${escapeHtml(tab.title)}</a></li>`;
        })
        .join("\n");

      return `<section><h2>Window ${index + 1}</h2><ul>${tabsHtml}</ul></section>`;
    })
    .join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(session.name)} — TabFlow Export</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 720px; margin: 2rem auto; padding: 0 1rem; color: #0f172a; }
    h1 { margin-bottom: 0.25rem; }
    .meta { color: #64748b; font-size: 0.9rem; margin-bottom: 1.5rem; }
    .label { display: inline-block; background: #ecfdf5; color: #065f46; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; margin-right: 4px; }
    section { margin-bottom: 1.5rem; }
    ul { padding-left: 1.25rem; }
    li { margin: 0.35rem 0; }
    .group { font-size: 0.7rem; background: #e2e8f0; padding: 1px 6px; border-radius: 4px; margin-right: 6px; }
    a { color: #2563eb; text-decoration: none; }
    a:hover { text-decoration: underline; }
  </style>
</head>
<body>
  <h1>${escapeHtml(session.name)}</h1>
  <p class="meta">${session.tabCount} tabs · Exported ${new Date(session.createdAt).toLocaleString()}</p>
  ${labelBadges ? `<p>${labelBadges}</p>` : ""}
  ${windowsHtml}
  <footer><p><small>Exported by TabFlow</small></p></footer>
</body>
</html>`;
}

export async function getCurrentTabCount(): Promise<number> {
  const tabs = await chrome.tabs.query({});
  return tabs.length;
}
