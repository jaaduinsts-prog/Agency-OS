import { memo } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  Loader2,
  PauseCircle,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { PendingConfirmation } from '../../shared/types';

interface ConfirmationCardProps {
  confirmation: PendingConfirmation;
  onConfirm: (confirmation: PendingConfirmation) => void;
  onCancel: (confirmationId: string) => void;
}

export const ConfirmationCard = memo(function ConfirmationCard({
  confirmation,
  onConfirm,
  onCancel,
}: ConfirmationCardProps) {
  const { action, repoName, owner, reason, domain, status, resultMessage } =
    confirmation;

  const meta =
    action === 'delete_repository'
      ? {
          title: 'Delete Repository Permanently',
          description:
            'This will permanently remove the repository, its commit history, and its live GitHub Pages site. This action cannot be undone.',
          confirmLabel: 'Confirm Delete',
          Icon: Trash2,
          tone: 'danger' as const,
        }
      : action === 'pause_website'
        ? {
            title: 'Pause Client Website',
            description:
              'Your current index.html will be safely backed up to backup.html and replaced with a neutral maintenance page.',
            confirmLabel: 'Confirm Pause',
            Icon: PauseCircle,
            tone: 'gold' as const,
          }
        : {
            title: 'Set Custom Domain (CNAME)',
            description: `Writes ${domain || 'custom domain'} to the CNAME file in the repository root for GitHub Pages routing.`,
            confirmLabel: 'Confirm Domain',
            Icon: Globe,
            tone: 'gold' as const,
          };

  const Icon = meta.Icon;

  if (status === 'confirmed') {
    return (
      <div className="mt-3 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white">{meta.title} — Completed</p>
            <p className="mt-1 text-xs text-slate-300">
              {resultMessage || (
                <>
                  Applied to <span className="font-mono text-white">{owner}/{repoName}</span>.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'cancelled') {
    return (
      <div className="mt-3 rounded-2xl border border-white/[0.08] bg-[#11151D] p-4">
        <div className="flex items-center gap-2.5 text-slate-400">
          <XCircle className="h-4 w-4 shrink-0" />
          <p className="text-xs">
            Cancelled: <span className="font-mono text-slate-300">{repoName}</span> was left unchanged.
          </p>
        </div>
      </div>
    );
  }

  const borderClass =
    meta.tone === 'danger' ? 'border-red-500/35 bg-red-500/[0.06]' : 'border-[#EAB308]/35 bg-[#EAB308]/[0.05]';
  const iconBgClass =
    meta.tone === 'danger'
      ? 'bg-red-500/15 text-red-400'
      : 'bg-[#EAB308]/15 text-[#EAB308]';
  const confirmBtnClass =
    meta.tone === 'danger'
      ? 'bg-red-500 text-white hover:bg-red-400'
      : 'bg-[#EAB308] text-[#0B0D12] hover:bg-[#FACC15]';

  return (
    <div className={`mt-3 rounded-2xl border p-4 animate-fade-in ${borderClass}`}>
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconBgClass}`}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-white">{meta.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            {meta.description}
          </p>
        </div>
      </div>

      <div className="mt-4 space-y-2 rounded-xl bg-[#0B0D12]/80 px-3.5 py-3 text-xs">
        <div className="flex items-center justify-between gap-3">
          <span className="text-slate-400">Repository</span>
          <span className="truncate font-mono font-medium text-white">
            {owner}/{repoName}
          </span>
        </div>
        {domain && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Domain</span>
            <span className="truncate font-mono font-medium text-[#FACC15]">{domain}</span>
          </div>
        )}
        {reason && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-slate-400">Note</span>
            <span className="truncate text-slate-200">{reason}</span>
          </div>
        )}
      </div>

      {status === 'failed' && resultMessage && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-red-500/15 px-3 py-2 text-xs text-red-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
          <span>{resultMessage}</span>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={status === 'executing'}
          onClick={() => onCancel(confirmation.id)}
          className="flex min-h-[48px] items-center justify-center rounded-xl border border-white/12 bg-[#151922] px-4 text-sm font-medium text-slate-200 transition-colors hover:bg-[#1E2430] disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={status === 'executing'}
          onClick={() => onConfirm(confirmation)}
          className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${confirmBtnClass}`}
        >
          {status === 'executing' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Running...
            </>
          ) : (
            meta.confirmLabel
          )}
        </button>
      </div>
    </div>
  );
});
