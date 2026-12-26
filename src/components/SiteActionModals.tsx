import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Globe,
  History,
  Loader2,
  PauseCircle,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { CommitEntry, RepoSummary } from '../../shared/types';
import { normalizeDomain, validateDomain } from '../../shared/github';
import { formatRelativeDate } from '../lib/sanitizePreview';

export type ActiveSiteModal =
  | { type: 'edit'; repo: RepoSummary }
  | { type: 'pause'; repo: RepoSummary }
  | { type: 'history'; repo: RepoSummary }
  | { type: 'domain'; repo: RepoSummary }
  | { type: 'delete'; repo: RepoSummary }
  | null;

interface SiteActionModalsProps {
  modal: ActiveSiteModal;
  onClose: () => void;
  onEditSubmit: (repo: RepoSummary, instructions: string) => Promise<void>;
  onPauseConfirm: (repo: RepoSummary, reason: string) => Promise<void>;
  onLoadHistory: (repo: RepoSummary) => Promise<CommitEntry[]>;
  onRollback: (repo: RepoSummary, commitSha: string) => Promise<void>;
  onLoadDomain: (repo: RepoSummary) => Promise<string | null>;
  onSetDomain: (repo: RepoSummary, domain: string) => Promise<void>;
  onDeleteConfirm: (repo: RepoSummary) => Promise<void>;
}

export function SiteActionModals({
  modal,
  onClose,
  onEditSubmit,
  onPauseConfirm,
  onLoadHistory,
  onRollback,
  onLoadDomain,
  onSetDomain,
  onDeleteConfirm,
}: SiteActionModalsProps) {
  const [editPrompt, setEditPrompt] = useState('');
  const [pauseReason, setPauseReason] = useState('');
  const [domainInput, setDomainInput] = useState('');
  const [domainStepConfirm, setDomainStepConfirm] = useState(false);
  const [commits, setCommits] = useState<CommitEntry[]>([]);
  const [busy, setBusy] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSha, setActiveSha] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    setBusy(false);
    setActiveSha(null);
    setDomainStepConfirm(false);
    if (!modal) return;

    if (modal.type === 'edit') setEditPrompt('');
    if (modal.type === 'pause') setPauseReason('');

    if (modal.type === 'history') {
      setCommits([]);
      setLoadingList(true);
      onLoadHistory(modal.repo)
        .then((list) => setCommits(list))
        .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load commits'))
        .finally(() => setLoadingList(false));
    }

    if (modal.type === 'domain') {
      setDomainInput(modal.repo.customDomain || '');
      setLoadingList(true);
      onLoadDomain(modal.repo)
        .then((existing) => {
          if (existing) setDomainInput(existing);
        })
        .catch(() => {
          // Non-fatal if no CNAME exists
        })
        .finally(() => setLoadingList(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modal?.type, modal?.repo?.id]);

  if (!modal) return null;

  const { repo } = modal;

  const handleClose = () => {
    if (busy) return;
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg rounded-t-3xl border border-white/12 bg-[#151922] p-5 pb-safe sm:rounded-2xl sm:p-6 animate-fade-in gpu-chrome"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/15 sm:hidden" />

        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              {modal.type === 'edit' && (
                <>
                  <Sparkles className="h-4 w-4 text-[#EAB308]" />
                  Edit with AI
                </>
              )}
              {modal.type === 'pause' && (
                <>
                  <PauseCircle className="h-4 w-4 text-[#EAB308]" />
                  Pause Website
                </>
              )}
              {modal.type === 'history' && (
                <>
                  <History className="h-4 w-4 text-[#EAB308]" />
                  Version History
                </>
              )}
              {modal.type === 'domain' && (
                <>
                  <Globe className="h-4 w-4 text-[#EAB308]" />
                  Custom Domain (CNAME)
                </>
              )}
              {modal.type === 'delete' && (
                <>
                  <Trash2 className="h-4 w-4 text-red-400" />
                  Delete Repository
                </>
              )}
            </h2>
            <p className="mt-0.5 truncate font-mono text-xs text-slate-400">
              {repo.owner}/{repo.name}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        {/* EDIT WITH AI */}
        {modal.type === 'edit' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!editPrompt.trim()) {
                setError('Describe the changes you want to make.');
                return;
              }
              setError(null);
              setBusy(true);
              try {
                await onEditSubmit(repo, editPrompt.trim());
                onClose();
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to update site.');
              } finally {
                setBusy(false);
              }
            }}
            className="space-y-4"
          >
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                What would you like to change?
              </label>
              <textarea
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
                rows={4}
                placeholder="e.g., Update opening hours to 9 AM – 9 PM, raise haircut price to ₹850, and add a Bridal Trial package to the booking bag."
                className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-3 text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleClose}
                className="min-h-[48px] rounded-xl border border-white/10 bg-[#0B0D12] text-sm font-medium text-slate-200 hover:bg-[#1B202C] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#EAB308] text-sm font-semibold text-[#0B0D12] hover:bg-[#FACC15] disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Updating...
                  </>
                ) : (
                  'Apply & Commit'
                )}
              </button>
            </div>
          </form>
        )}

        {/* PAUSE CONFIRM */}
        {modal.type === 'pause' && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-slate-300">
              Your live <code className="font-mono text-xs text-[#FACC15]">index.html</code> will be saved to{' '}
              <code className="font-mono text-xs text-slate-200">backup.html</code> and replaced with a neutral dark-mode maintenance page. You can restore anytime in one tap.
            </p>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Internal note (optional)
              </label>
              <input
                type="text"
                value={pauseReason}
                onChange={(e) => setPauseReason(e.target.value)}
                placeholder="e.g., Scheduled maintenance or invoice overdue"
                className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleClose}
                className="min-h-[48px] rounded-xl border border-white/10 bg-[#0B0D12] text-sm font-medium text-slate-200 hover:bg-[#1B202C] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setError(null);
                  setBusy(true);
                  try {
                    await onPauseConfirm(repo, pauseReason.trim());
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to pause site.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#EAB308] text-sm font-semibold text-[#0B0D12] hover:bg-[#FACC15] disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Pausing...
                  </>
                ) : (
                  'Confirm Pause'
                )}
              </button>
            </div>
          </div>
        )}

        {/* HISTORY / ROLLBACK */}
        {modal.type === 'history' && (
          <div className="space-y-3">
            <p className="text-xs text-slate-400">
              Showing the last 5 commits for <span className="font-mono text-slate-200">index.html</span>. Tap Restore to roll back immediately.
            </p>
            {loadingList ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin text-[#EAB308]" />
                Loading commit history...
              </div>
            ) : commits.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-400">
                No commits found for index.html yet.
              </p>
            ) : (
              <ul className="max-h-[50vh] divide-y divide-white/[0.06] overflow-y-auto rounded-xl border border-white/[0.08] bg-[#0B0D12]">
                {commits.map((c, idx) => (
                  <li key={c.sha} className="flex items-center justify-between gap-3 p-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-white">{c.message}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        <span className="font-mono text-[#EAB308]">{c.shortSha}</span>
                        <span aria-hidden="true"> · </span>
                        <span>{formatRelativeDate(c.date)}</span>
                        {idx === 0 && (
                          <>
                            <span aria-hidden="true"> · </span>
                            <span className="text-emerald-400">Latest</span>
                          </>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={async () => {
                        setError(null);
                        setBusy(true);
                        setActiveSha(c.sha);
                        try {
                          await onRollback(repo, c.sha);
                          onClose();
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Rollback failed.');
                        } finally {
                          setBusy(false);
                          setActiveSha(null);
                        }
                      }}
                      className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-white/12 bg-[#151922] px-3 text-xs font-medium text-slate-100 hover:border-[#EAB308]/50 hover:text-[#EAB308] disabled:opacity-40"
                    >
                      {activeSha === c.sha ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      {idx === 0 ? 'Current' : 'Restore'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* DOMAIN (CNAME) */}
        {modal.type === 'domain' && (
          <div className="space-y-4">
            {loadingList ? (
              <div className="flex items-center gap-2 py-4 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#EAB308]" />
                Checking existing CNAME...
              </div>
            ) : !domainStepConfirm ? (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Custom Domain
                  </label>
                  <input
                    type="text"
                    value={domainInput}
                    onChange={(e) => setDomainInput(e.target.value)}
                    placeholder="kabirassalon.com"
                    className="min-h-[44px] w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
                  />
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    Point your DNS A records or CNAME record to GitHub Pages, then write the domain here.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleClose}
                    className="min-h-[48px] rounded-xl border border-white/10 bg-[#0B0D12] text-sm font-medium text-slate-200 hover:bg-[#1B202C]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const err = validateDomain(domainInput);
                      if (err) {
                        setError(err);
                        return;
                      }
                      setError(null);
                      setDomainStepConfirm(true);
                    }}
                    className="min-h-[48px] rounded-xl bg-[#EAB308] text-sm font-semibold text-[#0B0D12] hover:bg-[#FACC15]"
                  >
                    Continue
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="rounded-xl border border-[#EAB308]/35 bg-[#EAB308]/[0.06] p-4 text-sm text-slate-200">
                  Confirm writing <span className="font-mono font-semibold text-[#FACC15]">{normalizeDomain(domainInput)}</span> to the{' '}
                  <span className="font-mono text-white">CNAME</span> file of{' '}
                  <span className="font-mono text-white">{repo.name}</span>?
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDomainStepConfirm(false)}
                    className="min-h-[48px] rounded-xl border border-white/10 bg-[#0B0D12] text-sm font-medium text-slate-200 hover:bg-[#1B202C] disabled:opacity-50"
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setError(null);
                      setBusy(true);
                      try {
                        await onSetDomain(repo, normalizeDomain(domainInput));
                        onClose();
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Failed to update CNAME.');
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#EAB308] text-sm font-semibold text-[#0B0D12] hover:bg-[#FACC15] disabled:opacity-60"
                  >
                    {busy ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      'Confirm Domain'
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* DELETE CONFIRM */}
        {modal.type === 'delete' && (
          <div className="space-y-4">
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm leading-relaxed text-red-100">
              This will permanently delete <span className="font-mono font-semibold text-white">{repo.owner}/{repo.name}</span> and take its live GitHub Pages URL offline. This cannot be undone.
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleClose}
                className="min-h-[48px] rounded-xl border border-white/10 bg-[#0B0D12] text-sm font-medium text-slate-200 hover:bg-[#1B202C] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setError(null);
                  setBusy(true);
                  try {
                    await onDeleteConfirm(repo);
                    onClose();
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Failed to delete repository.');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-red-500 text-sm font-semibold text-white hover:bg-red-400 disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  'Confirm Delete'
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
