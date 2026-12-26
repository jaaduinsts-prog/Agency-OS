import { memo, useCallback, useDeferredValue, useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  History,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { RepoSummary } from '../../shared/types';
import { formatRelativeDate, isSafeHttpUrl } from '../lib/sanitizePreview';

interface SitesTabProps {
  repos: RepoSummary[];
  loading: boolean;
  error: string | null;
  isConnected: boolean;
  restoringRepo: string | null;
  onRefresh: () => void;
  onPreview: (repo: RepoSummary) => void;
  onEdit: (repo: RepoSummary) => void;
  onPause: (repo: RepoSummary) => void;
  onRestore: (repo: RepoSummary) => void;
  onHistory: (repo: RepoSummary) => void;
  onDomain: (repo: RepoSummary) => void;
  onDelete: (repo: RepoSummary) => void;
  onGoToSettings: () => void;
  onGoToCreate: () => void;
}

const SiteCard = memo(function SiteCard({
  repo,
  isCopied,
  isRestoring,
  onCopyUrl,
  onPreview,
  onEdit,
  onPause,
  onRestore,
  onHistory,
  onDomain,
  onDelete,
}: {
  repo: RepoSummary;
  isCopied: boolean;
  isRestoring: boolean;
  onCopyUrl: (repo: RepoSummary) => void;
  onPreview: (repo: RepoSummary) => void;
  onEdit: (repo: RepoSummary) => void;
  onPause: (repo: RepoSummary) => void;
  onRestore: (repo: RepoSummary) => void;
  onHistory: (repo: RepoSummary) => void;
  onDomain: (repo: RepoSummary) => void;
  onDelete: (repo: RepoSummary) => void;
}) {
  const displayUrl = repo.customDomain
    ? `https://${repo.customDomain}`
    : repo.pagesUrl;

  return (
    <article className="cv-card flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#151922] p-4 transition-colors duration-100 hover:border-white/[0.14]">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-white">
              {repo.name}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              <span>{repo.isClientSite ? 'Client Site' : 'Personal Repo'}</span>
              <span aria-hidden="true"> · </span>
              <span>Updated {formatRelativeDate(repo.updated_at)}</span>
              {repo.private && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>Private</span>
                </>
              )}
            </p>
          </div>

          {repo.isPaused ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#EAB308]/35 bg-[#EAB308]/12 px-2.5 py-1 text-[11px] font-semibold text-[#FACC15]">
              <PauseCircle className="h-3.5 w-3.5" />
              Paused
            </span>
          ) : repo.isClientSite ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/12 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Live
            </span>
          ) : (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium text-slate-300">
              Repo
            </span>
          )}
        </div>

        {(repo.has_pages || repo.isClientSite) && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#0B0D12] px-3 py-2">
            <a
              href={isSafeHttpUrl(displayUrl) ? displayUrl : undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-[#EAB308] hover:text-[#FACC15]"
            >
              <ExternalLink className="h-3 w-3 shrink-0" />
              <span className="truncate">{displayUrl}</span>
            </a>
            <button
              type="button"
              onClick={() => onCopyUrl(repo)}
              aria-label={`Copy URL for ${repo.name}`}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.08] hover:text-white"
            >
              {isCopied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        )}

        {repo.description && (
          <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
            {repo.description}
          </p>
        )}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onPreview(repo)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#EAB308] px-2 text-xs font-semibold text-[#0B0D12] transition-colors duration-100 active:scale-[0.97] hover:bg-[#FACC15] whitespace-nowrap"
        >
          <Eye className="h-3.5 w-3.5 shrink-0" />
          Preview
        </button>

        <button
          type="button"
          onClick={() => onEdit(repo)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-2 text-xs font-medium text-slate-200 transition-colors duration-100 active:scale-[0.97] hover:border-[#EAB308]/40 hover:text-white whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#EAB308]" />
          Edit AI
        </button>

        {repo.isPaused ? (
          <button
            type="button"
            disabled={isRestoring}
            onClick={() => onRestore(repo)}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-2 text-xs font-semibold text-emerald-300 transition-colors duration-100 active:scale-[0.97] hover:bg-emerald-500/20 disabled:opacity-60 whitespace-nowrap"
          >
            {isRestoring ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
            ) : (
              <PlayCircle className="h-3.5 w-3.5 shrink-0" />
            )}
            Restore
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onPause(repo)}
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-2 text-xs font-medium text-slate-200 transition-colors duration-100 active:scale-[0.97] hover:border-[#EAB308]/40 hover:text-[#FACC15] whitespace-nowrap"
          >
            <PauseCircle className="h-3.5 w-3.5 shrink-0" />
            Pause
          </button>
        )}

        <button
          type="button"
          onClick={() => onHistory(repo)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-2 text-xs font-medium text-slate-300 transition-colors duration-100 active:scale-[0.97] hover:border-white/20 hover:text-white whitespace-nowrap"
        >
          <History className="h-3.5 w-3.5 shrink-0" />
          History
        </button>

        <button
          type="button"
          onClick={() => onDomain(repo)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-2 text-xs font-medium text-slate-300 transition-colors duration-100 active:scale-[0.97] hover:border-white/20 hover:text-white whitespace-nowrap"
        >
          <Globe className="h-3.5 w-3.5 shrink-0" />
          Domain
        </button>

        <button
          type="button"
          onClick={() => onDelete(repo)}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-2 text-xs font-medium text-red-300 transition-colors duration-100 active:scale-[0.97] hover:border-red-500/40 hover:bg-red-500/12 whitespace-nowrap"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          Delete
        </button>
      </div>
    </article>
  );
});

export function SitesTab({
  repos,
  loading,
  error,
  isConnected,
  restoringRepo,
  onRefresh,
  onPreview,
  onEdit,
  onPause,
  onRestore,
  onHistory,
  onDomain,
  onDelete,
  onGoToSettings,
  onGoToCreate,
}: SitesTabProps) {
  const [filter, setFilter] = useState<'client' | 'all'>('client');
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const clientCount = useMemo(
    () => repos.filter((r) => r.isClientSite).length,
    [repos]
  );

  const filteredRepos = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return repos.filter((r) => {
      if (filter === 'client' && !r.isClientSite) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        r.topics.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [repos, filter, deferredQuery]);

  const handleCopyUrl = useCallback(async (repo: RepoSummary) => {
    const targetUrl = repo.customDomain
      ? `https://${repo.customDomain}`
      : repo.pagesUrl;
    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopiedId(repo.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === repo.id ? null : curr)), 1600);
    } catch {
      // Ignore clipboard failures
    }
  }, []);

  if (!isConnected) {
    return (
      <div className="mx-auto max-w-md py-12 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#EAB308]/25 bg-[#151922] text-[#EAB308]">
          <Globe className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold text-white">Connect your GitHub account</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          Add your GitHub Personal Access Token in Settings to view, preview, edit, pause, and deploy client websites.
        </p>
        <button
          type="button"
          onClick={onGoToSettings}
          className="mt-6 min-h-[48px] rounded-xl bg-[#EAB308] px-6 text-sm font-semibold text-[#0B0D12] hover:bg-[#FACC15]"
        >
          Go to Settings
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Websites & Repositories
          </h1>
          <p className="mt-0.5 text-xs text-slate-400 tabular-nums">
            {clientCount} client {clientCount === 1 ? 'site' : 'sites'}
            <span aria-hidden="true"> · </span>
            {repos.length} total repositories
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-[#151922] px-3.5 text-xs font-medium text-slate-200 transition-colors active:scale-[0.97] hover:border-[#EAB308]/40 hover:text-white disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#EAB308] ${loading ? 'animate-spin' : ''}`} />
          Sync GitHub
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.07] bg-[#151922] p-1 sm:w-[280px] shrink-0">
          <button
            type="button"
            onClick={() => setFilter('client')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors duration-100 whitespace-nowrap ${
              filter === 'client'
                ? 'bg-[#EAB308] text-[#0B0D12]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Client Sites ({clientCount})
          </button>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`min-h-[40px] rounded-lg text-xs font-semibold transition-colors duration-100 whitespace-nowrap ${
              filter === 'all'
                ? 'bg-[#EAB308] text-[#0B0D12]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Repos ({repos.length})
          </button>
        </div>

        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search repos by name, description, or topic..."
            className="min-h-[48px] w-full rounded-xl border border-white/[0.08] bg-[#151922] pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/50 focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {loading && repos.length === 0 ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl border border-white/[0.06] bg-[#151922]/70"
            />
          ))}
        </div>
      ) : filteredRepos.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.07] bg-[#151922] p-8 text-center">
          <p className="text-sm font-medium text-white">
            {filter === 'client' ? 'No client websites found' : 'No matching repositories'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {filter === 'client'
              ? 'Launch your first site from Create, or switch to All Repos to inspect existing projects.'
              : 'Try a different search term or sync your GitHub account.'}
          </p>
          {filter === 'client' && (
            <button
              type="button"
              onClick={onGoToCreate}
              className="mt-4 min-h-[44px] rounded-xl bg-[#EAB308] px-5 text-xs font-semibold text-[#0B0D12] hover:bg-[#FACC15]"
            >
              Create First Website
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {filteredRepos.map((repo) => (
            <SiteCard
              key={repo.id}
              repo={repo}
              isCopied={copiedId === repo.id}
              isRestoring={restoringRepo === repo.name}
              onCopyUrl={handleCopyUrl}
              onPreview={onPreview}
              onEdit={onEdit}
              onPause={onPause}
              onRestore={onRestore}
              onHistory={onHistory}
              onDomain={onDomain}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}
