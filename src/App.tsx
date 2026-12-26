import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  deleteRepository,
  getCommitHistory,
  getCustomDomain,
  getRepoFile,
  listRepositories,
  pauseWebsite,
  restoreWebsite,
  rollbackWebsite,
  setCustomDomain,
  testGitHubConnection,
} from '../shared/github';
import type {
  AppTab,
  ChatMessage,
  GitHubConfig,
  GitHubUserProfile,
  PendingConfirmation,
  PreviewModalState,
  RepoSummary,
  SitePreviewRef,
  StoredHistoryTurn,
  StyleRules,
} from '../shared/types';
import { BottomNav } from './components/BottomNav';
import { CreateTab } from './components/CreateTab';
import { ManagerTab } from './components/ManagerTab';
import { OfflineBanner } from './components/OfflineBanner';
import { PreviewModal } from './components/PreviewModal';
import { PWAInstallHeaderButton } from './components/PWAInstallButton';
import { SettingsTab } from './components/SettingsTab';
import {
  SiteActionModals,
  type ActiveSiteModal,
} from './components/SiteActionModals';
import { SitesTab } from './components/SitesTab';
import {
  clearChatMessages,
  clearGitHubConfig,
  loadChatMessages,
  loadGitHubConfig,
  loadStyleRules,
  saveChatMessages,
  saveGitHubConfig,
  saveStyleRules,
} from './lib/storage';

function formatTimeNow(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('manager');
  const [config, setConfig] = useState<GitHubConfig>(() => loadGitHubConfig());
  const [profile, setProfile] = useState<GitHubUserProfile | null>(null);
  const [styleRules, setStyleRules] = useState<StyleRules>(() => loadStyleRules());

  const [repos, setRepos] = useState<RepoSummary[]>([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState<string | null>(null);
  const [restoringRepo, setRestoringRepo] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatMessages());
  const [chatThinking, setChatThinking] = useState(false);

  const [activeModal, setActiveModal] = useState<ActiveSiteModal>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'ok' | 'err' } | null>(null);

  const [preview, setPreview] = useState<PreviewModalState>({
    isOpen: false,
    repoName: '',
    owner: '',
    liveUrl: '',
    html: '',
    loading: false,
    error: null,
  });

  const isConnected = Boolean(config.token.trim());

  const showToast = useCallback((message: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3200);
  }, []);

  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  const configRef = useRef(config);
  configRef.current = config;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const styleRulesRef = useRef(styleRules);
  styleRulesRef.current = styleRules;

  // Defer localStorage serialization off the active frame
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (win.requestIdleCallback) {
      const id = win.requestIdleCallback(() => saveChatMessages(messages), { timeout: 600 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => saveChatMessages(messages), 120);
    return () => window.clearTimeout(timer);
  }, [messages]);

  const refreshRepos = useCallback(
    async (tokenOverride?: string) => {
      const activeToken = (tokenOverride ?? config.token).trim();
      if (!activeToken) {
        setRepos([]);
        setReposError(null);
        return;
      }
      setReposLoading(true);
      setReposError(null);
      try {
        const list = await listRepositories(activeToken);
        setRepos(list);
      } catch (err) {
        setReposError(err instanceof Error ? err.message : 'Failed to load repositories.');
      } finally {
        setReposLoading(false);
      }
    },
    [config.token]
  );

  const handleRefreshRepos = useCallback(() => {
    refreshRepos();
  }, [refreshRepos]);

  // Verify stored token and load repositories on mount
  useEffect(() => {
    if (!config.token.trim()) return;
    testGitHubConnection(config.token)
      .then((user) => {
        setProfile(user);
        if (!config.username) {
          const next = { token: config.token, username: user.login };
          setConfig(next);
          saveGitHubConfig(next);
        }
      })
      .catch(() => {
        setProfile(null);
      });
    refreshRepos(config.token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSaveConfig = (
    next: GitHubConfig,
    verifiedProfile?: GitHubUserProfile | null
  ) => {
    setConfig(next);
    saveGitHubConfig(next);
    if (verifiedProfile !== undefined) {
      setProfile(verifiedProfile);
    }
    if (next.token.trim()) {
      refreshRepos(next.token);
    }
  };

  const handleClearConfig = () => {
    setConfig({ token: '', username: '' });
    setProfile(null);
    setRepos([]);
    setReposError(null);
    clearGitHubConfig();
    showToast('Disconnected GitHub account.');
  };

  const handleSaveStyleRules = (rules: StyleRules) => {
    setStyleRules(rules);
    saveStyleRules(rules);
  };

  const openPreviewFromRef = useCallback(async (ref: SitePreviewRef) => {
    if (ref.html) {
      setPreview({
        isOpen: true,
        repoName: ref.repoName,
        owner: ref.owner,
        liveUrl: ref.liveUrl,
        html: ref.html,
        loading: false,
        error: null,
        isPaused: ref.isPaused,
        newlyCreated: ref.newlyCreated,
      });
      return;
    }

    setPreview({
      isOpen: true,
      repoName: ref.repoName,
      owner: ref.owner,
      liveUrl: ref.liveUrl,
      html: '',
      loading: true,
      error: null,
      isPaused: ref.isPaused,
    });

    try {
      const file = await getRepoFile(
        configRef.current.token,
        ref.owner,
        ref.repoName,
        'index.html'
      );
      setPreview((prev) => ({
        ...prev,
        html: file.content,
        loading: false,
        error: null,
      }));
    } catch (err) {
      setPreview((prev) => ({
        ...prev,
        loading: false,
        error:
          err instanceof Error
            ? `Could not load index.html: ${err.message}`
            : 'Could not load index.html from GitHub.',
      }));
    }
  }, []);

  const handlePreviewRepo = useCallback(
    (repo: RepoSummary) => {
      const liveUrl = repo.customDomain
        ? `https://${repo.customDomain}`
        : repo.pagesUrl;
      openPreviewFromRef({
        repoName: repo.name,
        owner: repo.owner,
        liveUrl,
        isPaused: repo.isPaused,
      });
    },
    [openPreviewFromRef]
  );

  // --- Manager Chat ---
  const handleSendMessage = useCallback(
    async (text: string) => {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: formatTimeNow(),
      };

      const history: StoredHistoryTurn[] = messagesRef.current.slice(-10).map((m) => ({
        role: m.role,
        text: m.text,
      }));

      setMessages((prev) => [...prev, userMsg]);
      setChatThinking(true);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-github-token': configRef.current.token,
            'x-github-username':
              configRef.current.username || profileRef.current?.login || '',
          },
          body: JSON.stringify({
            message: text,
            history,
            styleRules: styleRulesRef.current,
          }),
        });

        const data = (await res.json()) as {
          reply?: string;
          toolActivities?: ChatMessage['toolActivities'];
          confirmation?: PendingConfirmation;
          previewRef?: SitePreviewRef;
          error?: string;
        };

        if (!res.ok) {
          throw new Error(data.error || `Request failed (${res.status})`);
        }

        const assistantMsg: ChatMessage = {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'Done.',
          timestamp: formatTimeNow(),
          toolActivities: data.toolActivities,
          confirmation: data.confirmation,
          previewRef: data.previewRef,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        const mutated = data.toolActivities?.some(
          (t) =>
            t.ok &&
            [
              'create_and_host_website',
              'edit_website',
              'restore_website',
              'rollback_website',
            ].includes(t.name)
        );
        if (mutated && configRef.current.token) {
          refreshRepos(configRef.current.token);
        }
      } catch (err) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: err instanceof Error ? err.message : 'Something went wrong. Please retry.',
            timestamp: formatTimeNow(),
            isError: true,
          },
        ]);
      } finally {
        setChatThinking(false);
      }
    },
    [refreshRepos]
  );

  // --- Safety-Lock Confirmation Card Execution ---
  const updateConfirmationState = useCallback(
    (id: string, patch: Partial<PendingConfirmation>) => {
      setMessages((prev) =>
        prev.map((m) =>
          m.confirmation?.id === id
            ? { ...m, confirmation: { ...m.confirmation, ...patch } }
            : m
        )
      );
    },
    []
  );

  const handleConfirmAction = useCallback(
    async (conf: PendingConfirmation) => {
      updateConfirmationState(conf.id, { status: 'executing', resultMessage: undefined });

      try {
        let resultMessage = '';
        const token = configRef.current.token;
        if (conf.action === 'pause_website') {
          await pauseWebsite(token, conf.owner, conf.repoName, conf.reason);
          resultMessage = `${conf.repoName} is now paused. Original site backed up to backup.html.`;
        } else if (conf.action === 'set_custom_domain') {
          if (!conf.domain) throw new Error('Domain is missing.');
          await setCustomDomain(token, conf.owner, conf.repoName, conf.domain);
          resultMessage = `CNAME updated to ${conf.domain} for ${conf.repoName}.`;
        } else if (conf.action === 'delete_repository') {
          await deleteRepository(token, conf.owner, conf.repoName);
          resultMessage = `${conf.owner}/${conf.repoName} has been permanently deleted.`;
        }

        updateConfirmationState(conf.id, { status: 'confirmed', resultMessage });
        showToast(resultMessage);
        refreshRepos(token);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Action failed.';
        updateConfirmationState(conf.id, { status: 'failed', resultMessage: msg });
        showToast(msg, 'err');
      }
    },
    [refreshRepos, showToast, updateConfirmationState]
  );

  const handleCancelAction = useCallback(
    (confirmationId: string) => {
      updateConfirmationState(confirmationId, { status: 'cancelled' });
    },
    [updateConfirmationState]
  );

  const handleClearChat = useCallback(() => {
    setMessages([]);
    clearChatMessages();
  }, []);

  // --- Direct Create Tab Deploy ---
  const handleDeployNewSite = async (payload: {
    businessName: string;
    repoName: string;
    prompt: string;
  }): Promise<SitePreviewRef> => {
    const res = await fetch('/api/websites/generate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-github-token': config.token,
        'x-github-username': config.username || profile?.login || '',
      },
      body: JSON.stringify({ ...payload, styleRules }),
    });
    const data = (await res.json()) as {
      owner?: string;
      repoName?: string;
      liveUrl?: string;
      html?: string;
      error?: string;
    };
    if (!res.ok || !data.owner || !data.repoName || !data.liveUrl) {
      throw new Error(data.error || 'Website deployment failed.');
    }
    showToast(`Deployed ${data.repoName} to GitHub Pages!`);
    refreshRepos();
    return {
      owner: data.owner,
      repoName: data.repoName,
      liveUrl: data.liveUrl,
      html: data.html,
      newlyCreated: true,
    };
  };

  // --- Sites Tab Actions ---
  const handleEditRepo = async (repo: RepoSummary, instructions: string) => {
    const res = await fetch('/api/websites/edit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-github-token': config.token,
        'x-github-username': config.username || profile?.login || '',
      },
      body: JSON.stringify({
        owner: repo.owner,
        repoName: repo.name,
        editInstructions: instructions,
      }),
    });
    const data = (await res.json()) as { html?: string; liveUrl?: string; error?: string };
    if (!res.ok) throw new Error(data.error || 'AI edit failed.');

    showToast(`Updated ${repo.name} and committed changes.`);
    refreshRepos();
    if (data.html) {
      openPreviewFromRef({
        repoName: repo.name,
        owner: repo.owner,
        liveUrl: data.liveUrl || repo.pagesUrl,
        html: data.html,
      });
    }
  };

  const handlePauseRepo = async (repo: RepoSummary, reason: string) => {
    await pauseWebsite(config.token, repo.owner, repo.name, reason);
    showToast(`${repo.name} paused. Backup saved to backup.html.`);
    refreshRepos();
  };

  const handleRestoreRepo = useCallback(
    async (repo: RepoSummary) => {
      const token = configRef.current.token;
      setRestoringRepo(repo.name);
      try {
        const restored = await restoreWebsite(token, repo.owner, repo.name);
        showToast(`${repo.name} restored from backup.html.`);
        refreshRepos(token);
        openPreviewFromRef({
          repoName: repo.name,
          owner: repo.owner,
          liveUrl: repo.pagesUrl,
          html: restored.html,
          isPaused: false,
        });
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Restore failed.', 'err');
      } finally {
        setRestoringRepo(null);
      }
    },
    [openPreviewFromRef, refreshRepos, showToast]
  );

  const handleOpenEditModal = useCallback(
    (repo: RepoSummary) => setActiveModal({ type: 'edit', repo }),
    []
  );
  const handleOpenPauseModal = useCallback(
    (repo: RepoSummary) => setActiveModal({ type: 'pause', repo }),
    []
  );
  const handleOpenHistoryModal = useCallback(
    (repo: RepoSummary) => setActiveModal({ type: 'history', repo }),
    []
  );
  const handleOpenDomainModal = useCallback(
    (repo: RepoSummary) => setActiveModal({ type: 'domain', repo }),
    []
  );
  const handleOpenDeleteModal = useCallback(
    (repo: RepoSummary) => setActiveModal({ type: 'delete', repo }),
    []
  );
  const handleGoToSettings = useCallback(() => setActiveTab('settings'), []);
  const handleGoToCreate = useCallback(() => setActiveTab('create'), []);

  const handleRollbackRepo = async (repo: RepoSummary, commitSha: string) => {
    const rolled = await rollbackWebsite(config.token, repo.owner, repo.name, commitSha);
    showToast(`Rolled back ${repo.name} to ${rolled.restoredSha}.`);
    refreshRepos();
    openPreviewFromRef({
      repoName: repo.name,
      owner: repo.owner,
      liveUrl: repo.pagesUrl,
      html: rolled.html,
    });
  };

  const handleSetDomainRepo = async (repo: RepoSummary, domain: string) => {
    await setCustomDomain(config.token, repo.owner, repo.name, domain);
    setRepos((prev) =>
      prev.map((r) => (r.id === repo.id ? { ...r, customDomain: domain } : r))
    );
    showToast(`CNAME updated to ${domain}.`);
  };

  const handleDeleteRepo = async (repo: RepoSummary) => {
    await deleteRepository(config.token, repo.owner, repo.name);
    setRepos((prev) => prev.filter((r) => r.id !== repo.id));
    showToast(`Deleted ${repo.owner}/${repo.name}.`);
  };

  const handleTabChange = useCallback(
    (tab: AppTab) => {
      setActiveTab(tab);
      if (tab === 'sites' && configRef.current.token.trim() && repos.length === 0 && !reposLoading) {
        refreshRepos(configRef.current.token);
      }
    },
    [refreshRepos, repos.length, reposLoading]
  );

  const clientSitesCount = useMemo(
    () => repos.filter((r) => r.isClientSite).length,
    [repos]
  );

  return (
    <div className="min-h-dvh bg-[#0B0D12] text-[#F8FAFC]">
      {/* Compact Sticky Top Bar (52px) — solid obsidian for 90fps mobile scroll */}
      <header className="sticky top-0 z-30 h-[52px] border-b border-white/[0.07] bg-[#0B0D12] gpu-chrome">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg
              width="24"
              height="24"
              viewBox="0 0 32 32"
              className="shrink-0"
              aria-hidden="true"
            >
              <rect width="32" height="32" rx="8" fill="#151922" />
              <path
                d="M9 23L16 8l7 15h-3.2l-1.5-3.4h-4.6L12.2 23H9zm5.8-6h2.4L16 14.1 14.8 17z"
                fill="#EAB308"
              />
            </svg>
            <span className="text-[16px] font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
              AgencyOS
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallHeaderButton />
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className="text-xs font-medium text-slate-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
            >
              {isConnected ? `@${config.username || profile?.login || 'GitHub'}` : 'Connect GitHub'}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto max-w-5xl px-4 pt-4 pb-24 sm:px-6 sm:pt-6">
        {activeTab === 'manager' && (
          <ManagerTab
            messages={messages}
            isThinking={chatThinking}
            isConnected={isConnected}
            onSendMessage={handleSendMessage}
            onConfirmAction={handleConfirmAction}
            onCancelAction={handleCancelAction}
            onOpenPreview={openPreviewFromRef}
            onClearChat={handleClearChat}
            onGoToSettings={handleGoToSettings}
          />
        )}

        {activeTab === 'sites' && (
          <SitesTab
            repos={repos}
            loading={reposLoading}
            error={reposError}
            isConnected={isConnected}
            restoringRepo={restoringRepo}
            onRefresh={handleRefreshRepos}
            onPreview={handlePreviewRepo}
            onEdit={handleOpenEditModal}
            onPause={handleOpenPauseModal}
            onRestore={handleRestoreRepo}
            onHistory={handleOpenHistoryModal}
            onDomain={handleOpenDomainModal}
            onDelete={handleOpenDeleteModal}
            onGoToSettings={handleGoToSettings}
            onGoToCreate={handleGoToCreate}
          />
        )}

        {activeTab === 'create' && (
          <CreateTab
            username={config.username || profile?.login || ''}
            isConnected={isConnected}
            styleRules={styleRules}
            onDeploy={handleDeployNewSite}
            onOpenPreview={openPreviewFromRef}
            onGoToSettings={handleGoToSettings}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsTab
            config={config}
            profile={profile}
            styleRules={styleRules}
            onSaveConfig={handleSaveConfig}
            onClearConfig={handleClearConfig}
            onSaveStyleRules={handleSaveStyleRules}
          />
        )}
      </main>

      {/* Lightweight Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed left-1/2 top-[62px] z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-xs font-medium animate-fade-in max-w-[90vw] truncate gpu-chrome ${
            toast.tone === 'err'
              ? 'border-red-500/40 bg-[#1F1216] text-red-200'
              : 'border-[#EAB308]/40 bg-[#151922] text-white'
          }`}
        >
          {toast.message}
        </div>
      )}

      {/* Offline connectivity indicator */}
      <OfflineBanner />

      {/* Fixed 4-Tab Bottom Navigation Bar */}
      <BottomNav
        activeTab={activeTab}
        onChange={handleTabChange}
        sitesCount={clientSitesCount}
      />

      {/* Live Preview Modal */}
      <PreviewModal
        preview={preview}
        onClose={() => setPreview((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Sites Action Bottom Sheets / Modals */}
      <SiteActionModals
        modal={activeModal}
        onClose={() => setActiveModal(null)}
        onEditSubmit={handleEditRepo}
        onPauseConfirm={handlePauseRepo}
        onLoadHistory={(repo) => getCommitHistory(config.token, repo.owner, repo.name)}
        onRollback={handleRollbackRepo}
        onLoadDomain={(repo) => getCustomDomain(config.token, repo.owner, repo.name)}
        onSetDomain={handleSetDomainRepo}
        onDeleteConfirm={handleDeleteRepo}
      />
    </div>
  );
}
