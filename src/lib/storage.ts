import {
  DEFAULT_STYLE_RULES,
  type ChatMessage,
  type GitHubConfig,
  type StyleRules,
} from '../../shared/types';

const KEYS = {
  github: 'agencyos_github_config',
  styleRules: 'agencyos_style_rules',
  chat: 'agencyos_chat_messages',
} as const;

export function loadGitHubConfig(): GitHubConfig {
  try {
    const raw = localStorage.getItem(KEYS.github);
    if (!raw) return { token: '', username: '' };
    const parsed = JSON.parse(raw) as Partial<GitHubConfig>;
    return {
      token: typeof parsed.token === 'string' ? parsed.token : '',
      username: typeof parsed.username === 'string' ? parsed.username : '',
    };
  } catch {
    return { token: '', username: '' };
  }
}

export function saveGitHubConfig(config: GitHubConfig): void {
  try {
    localStorage.setItem(KEYS.github, JSON.stringify(config));
  } catch {
    // Ignore storage quota issues
  }
}

export function clearGitHubConfig(): void {
  try {
    localStorage.removeItem(KEYS.github);
  } catch {
    // Ignore
  }
}

export function loadStyleRules(): StyleRules {
  try {
    const raw = localStorage.getItem(KEYS.styleRules);
    if (!raw) return { ...DEFAULT_STYLE_RULES };
    const parsed = JSON.parse(raw) as Partial<StyleRules>;
    return {
      defaultTheme:
        parsed.defaultTheme === 'adaptive-light' ||
        parsed.defaultTheme === 'editorial-minimal' ||
        parsed.defaultTheme === 'dark-luxury'
          ? parsed.defaultTheme
          : DEFAULT_STYLE_RULES.defaultTheme,
      includeBookingBag:
        typeof parsed.includeBookingBag === 'boolean'
          ? parsed.includeBookingBag
          : DEFAULT_STYLE_RULES.includeBookingBag,
      includeInlineSvgBrand:
        typeof parsed.includeInlineSvgBrand === 'boolean'
          ? parsed.includeInlineSvgBrand
          : DEFAULT_STYLE_RULES.includeInlineSvgBrand,
      strictNoPlaceholders:
        typeof parsed.strictNoPlaceholders === 'boolean'
          ? parsed.strictNoPlaceholders
          : DEFAULT_STYLE_RULES.strictNoPlaceholders,
      customDirectives:
        typeof parsed.customDirectives === 'string' ? parsed.customDirectives : '',
    };
  } catch {
    return { ...DEFAULT_STYLE_RULES };
  }
}

export function saveStyleRules(rules: StyleRules): void {
  try {
    localStorage.setItem(KEYS.styleRules, JSON.stringify(rules));
  } catch {
    // Ignore
  }
}

export function loadChatMessages(): ChatMessage[] {
  try {
    const raw = localStorage.getItem(KEYS.chat);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ChatMessage[];
    if (!Array.isArray(parsed)) return [];
    // Do not persist large inline HTML inside localStorage chat history
    return parsed.slice(-40);
  } catch {
    return [];
  }
}

export function saveChatMessages(messages: ChatMessage[]): void {
  try {
    const trimmed = messages.slice(-40).map((m) => ({
      ...m,
      previewRef: m.previewRef
        ? {
            repoName: m.previewRef.repoName,
            owner: m.previewRef.owner,
            liveUrl: m.previewRef.liveUrl,
            isPaused: m.previewRef.isPaused,
            newlyCreated: m.previewRef.newlyCreated,
          }
        : undefined,
    }));
    localStorage.setItem(KEYS.chat, JSON.stringify(trimmed));
  } catch {
    // Ignore quota issues
  }
}

export function clearChatMessages(): void {
  try {
    localStorage.removeItem(KEYS.chat);
  } catch {
    // Ignore
  }
}
