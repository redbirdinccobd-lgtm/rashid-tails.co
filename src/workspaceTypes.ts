export interface ScreenContext {
  activeTab: string;
  selectedProjectId?: string;
  selectedFloorNum?: number;
  searchQuery?: string;
}

export interface ExecutionStepItem {
  id: string;
  label: string;
  status: "pending" | "active" | "done" | "awaiting_confirm" | "error";
}

export interface FloorDraftPrefill {
  projectId: string;
  floorNum: number;
  completedArea?: number;
  tilesStatus?: string;
  marbleStatus?: string;
  graniteStatus?: string;
  qualityStatus?: string;
  notes?: string;
}

export interface FormPrefillDirective {
  module: "tasks" | "reports" | "inventory" | "accounts" | "quotations";
  fields: Record<string, any>;
}

export interface UiDirective {
  nonce: number;
  targetTab?: string | null;
  expandProjectId?: string | null;
  openFloorEditor?: FloorDraftPrefill | null;
  prefillForm?: FormPrefillDirective | null;
  searchQuery?: string | null;
  focusEntityId?: string | null;
  bannerText?: string | null;
}

export interface PendingConfirmation {
  id: string;
  name: string;
  args: Record<string, any>;
  summary: string;
  targetTab?: string | null;
  uiDirective?: Omit<UiDirective, "nonce"> | null;
}

export interface ErpSyncStatus {
  connected: boolean;
  reconnecting: boolean;
  onlineCount: number;
  lastSyncedAt: string | null;
  lastEventSummary?: string | null;
}
