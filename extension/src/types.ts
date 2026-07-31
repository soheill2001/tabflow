export interface TabGroupSnapshot {
  id: number;
  title: string;
  color: string;
  collapsed: boolean;
}

export interface TabSnapshot {
  url: string;
  title: string;
  pinned: boolean;
  active: boolean;
  groupId: number;
}

export interface WindowSnapshot {
  tabs: TabSnapshot[];
  groups: TabGroupSnapshot[];
  focused: boolean;
}

export interface SavedSession {
  id: string;
  name: string;
  createdAt: number;
  tabCount: number;
  labels: string[];
  windows: WindowSnapshot[];
}

export interface SessionMeta {
  name: string;
  labels: string[];
}

export interface StorageState {
  sessions: SavedSession[];
  autoRestore: boolean;
  lastRestoredSessionId: string | null;
}

export type MessageRequest =
  | { type: "GET_STATE" }
  | { type: "SAVE_SESSION"; name?: string; labels?: string[] }
  | { type: "RESTORE_SESSION"; sessionId: string }
  | { type: "DELETE_SESSION"; sessionId: string }
  | { type: "EXPORT_SESSION"; sessionId: string; format: "json" | "html" }
  | { type: "SET_AUTO_RESTORE"; enabled: boolean }
  | { type: "UPDATE_SESSION_LABELS"; sessionId: string; name?: string; labels?: string[] };

export interface MessageResponse {
  ok: boolean;
  error?: string;
  state?: AppState;
  exportData?: string;
  exportFilename?: string;
}

export interface AppState {
  sessions: SavedSession[];
  autoRestore: boolean;
  currentTabCount: number;
}
