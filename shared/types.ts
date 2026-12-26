export type AppTab = 'manager' | 'sites' | 'create' | 'settings';

export type BusinessPresetId = 'salon' | 'cafe' | 'gym' | 'clinic' | 'custom';

export type SiteThemeMode = 'dark-luxury' | 'adaptive-light' | 'editorial-minimal';

export interface StyleRules {
  defaultTheme: SiteThemeMode;
  includeBookingBag: boolean;
  includeInlineSvgBrand: boolean;
  strictNoPlaceholders: boolean;
  customDirectives: string;
}

export const DEFAULT_STYLE_RULES: StyleRules = {
  defaultTheme: 'dark-luxury',
  includeBookingBag: true,
  includeInlineSvgBrand: true,
  strictNoPlaceholders: true,
  customDirectives: '',
};

export interface GitHubConfig {
  token: string;
  username: string;
}

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatar_url: string;
  public_repos: number;
  total_private_repos?: number;
  scopes: string[];
}

export interface RepoSummary {
  id: number;
  name: string;
  full_name: string;
  owner: string;
  description: string | null;
  private: boolean;
  html_url: string;
  homepage: string | null;
  has_pages: boolean;
  default_branch: string;
  topics: string[];
  updated_at: string;
  isClientSite: boolean;
  isPaused: boolean;
  pagesUrl: string;
  customDomain: string | null;
}

export interface CommitEntry {
  sha: string;
  shortSha: string;
  message: string;
  author: string;
  date: string;
  html_url: string;
}

export type ConfirmationActionType =
  | 'pause_website'
  | 'set_custom_domain'
  | 'delete_repository';

export interface PendingConfirmation {
  id: string;
  action: ConfirmationActionType;
  repoName: string;
  owner: string;
  reason?: string;
  domain?: string;
  status: 'pending' | 'executing' | 'confirmed' | 'cancelled' | 'failed';
  resultMessage?: string;
}

export interface ToolActivity {
  name: string;
  label: string;
  summary: string;
  ok: boolean;
}

export interface SitePreviewRef {
  repoName: string;
  owner: string;
  liveUrl: string;
  html?: string;
  isPaused?: boolean;
  newlyCreated?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  toolActivities?: ToolActivity[];
  confirmation?: PendingConfirmation;
  previewRef?: SitePreviewRef;
  isError?: boolean;
}

export interface StoredHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface PreviewModalState {
  isOpen: boolean;
  repoName: string;
  owner: string;
  liveUrl: string;
  html: string;
  loading: boolean;
  error: string | null;
  isPaused?: boolean;
  newlyCreated?: boolean;
}
