import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';
import type { PreviewModalState } from '../../shared/types';
import { isSafeHttpUrl, wrapPreviewHtml } from '../lib/sanitizePreview';

interface PreviewModalProps {
  preview: PreviewModalState;
  onClose: () => void;
}

export function PreviewModal({ preview, onClose }: PreviewModalProps) {
  const [viewport, setViewport] = useState<'mobile' | 'desktop'>('mobile');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!preview.isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [preview.isOpen, onClose]);

  const sandboxedHtml = useMemo(() => wrapPreviewHtml(preview.html), [preview.html]);

  if (!preview.isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(preview.liveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Live preview of ${preview.repoName}`}
      className="fixed inset-0 z-50 flex flex-col bg-[#0B0D12]"
    >
      {/* Top Preview Toolbar */}
      <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#151922] px-3 py-2.5 sm:px-5">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-semibold text-white">
              {preview.repoName}
            </h2>
            {preview.isPaused && (
              <span className="shrink-0 text-[11px] font-medium text-[#EAB308]">
                · Paused
              </span>
            )}
          </div>
          <p className="truncate font-mono text-[11px] text-slate-400">
            {preview.liveUrl}
          </p>
        </div>

        {/* Mobile / Desktop Toggle */}
        <div className="hidden items-center gap-1 rounded-xl bg-[#0B0D12] p-1 sm:flex">
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            aria-label="Mobile viewport"
            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewport === 'mobile'
                ? 'bg-[#1B202C] text-[#EAB308]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            Mobile
          </button>
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            aria-label="Desktop viewport"
            className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              viewport === 'desktop'
                ? 'bg-[#1B202C] text-[#EAB308]'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            Desktop
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={handleCopy}
            className="flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/10 bg-[#0B0D12] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-[#EAB308]/40 hover:text-white whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden xs:inline">Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-[#EAB308]" />
                <span className="hidden sm:inline">Copy Live Link</span>
              </>
            )}
          </button>

          {isSafeHttpUrl(preview.liveUrl) && (
            <a
              href={preview.liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open live site in new tab"
              className="flex h-[40px] w-[40px] items-center justify-center rounded-xl border border-white/10 bg-[#0B0D12] text-slate-300 transition-colors hover:text-white"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label="Close preview"
            className="flex h-[40px] w-[40px] items-center justify-center rounded-xl bg-white/[0.06] text-slate-200 transition-colors hover:bg-white/[0.12] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Secondary mobile toggle row */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] bg-[#10131A] px-3 py-1.5 sm:hidden">
        <span className="text-[11px] text-slate-400 truncate">
          {preview.newlyCreated
            ? 'Live on GitHub Pages in ~30–60s'
            : 'Instant source preview'}
        </span>
        <div className="flex items-center gap-1 rounded-lg bg-[#0B0D12] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewport('mobile')}
            className={`flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium ${
              viewport === 'mobile'
                ? 'bg-[#1B202C] text-[#EAB308]'
                : 'text-slate-400'
            }`}
          >
            <Smartphone className="h-3 w-3" />
            Mobile
          </button>
          <button
            type="button"
            onClick={() => setViewport('desktop')}
            className={`flex h-8 items-center gap-1 rounded-md px-2.5 text-[11px] font-medium ${
              viewport === 'desktop'
                ? 'bg-[#1B202C] text-[#EAB308]'
                : 'text-slate-400'
            }`}
          >
            <Monitor className="h-3 w-3" />
            Desktop
          </button>
        </div>
      </div>

      {/* Preview Canvas */}
      <div className="flex flex-1 items-stretch justify-center overflow-auto bg-[#07090D] p-0 sm:p-4">
        {preview.loading ? (
          <div className="flex flex-col items-center justify-center gap-3 text-slate-400">
            <Loader2 className="h-7 w-7 animate-spin text-[#EAB308]" />
            <p className="text-sm">Loading index.html from GitHub...</p>
          </div>
        ) : preview.error ? (
          <div className="m-auto max-w-sm rounded-2xl border border-red-500/25 bg-[#151922] p-6 text-center">
            <p className="text-sm font-semibold text-white">Preview Unavailable</p>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">
              {preview.error}
            </p>
          </div>
        ) : (
          <div
            className={`flex flex-col overflow-hidden bg-white contain-paint ${
              viewport === 'mobile'
                ? 'h-full w-full sm:max-w-[395px] sm:rounded-2xl sm:border sm:border-white/15'
                : 'h-full w-full sm:rounded-2xl sm:border sm:border-white/15'
            }`}
          >
            <iframe
              title={`Preview of ${preview.repoName}`}
              srcDoc={sandboxedHtml}
              sandbox="allow-scripts allow-forms allow-modals"
              className="h-full w-full flex-1 border-0 bg-white"
            />
          </div>
        )}
      </div>
    </div>
  );
}
