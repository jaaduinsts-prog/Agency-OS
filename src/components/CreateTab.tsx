import { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Loader2,
  Rocket,
} from 'lucide-react';
import { BUSINESS_PRESETS } from '../../shared/prompts';
import { slugifyRepoName, validateRepoName } from '../../shared/github';
import type {
  BusinessPresetId,
  SitePreviewRef,
  StyleRules,
} from '../../shared/types';
import { isSafeHttpUrl } from '../lib/sanitizePreview';

interface CreateTabProps {
  username: string;
  isConnected: boolean;
  styleRules: StyleRules;
  onDeploy: (payload: {
    businessName: string;
    repoName: string;
    prompt: string;
  }) => Promise<SitePreviewRef>;
  onOpenPreview: (ref: SitePreviewRef) => void;
  onGoToSettings: () => void;
}

export function CreateTab({
  username,
  isConnected,
  styleRules,
  onDeploy,
  onOpenPreview,
  onGoToSettings,
}: CreateTabProps) {
  const [preset, setPreset] = useState<BusinessPresetId>('salon');
  const [businessName, setBusinessName] = useState('');
  const [repoName, setRepoName] = useState('');
  const [repoManuallyEdited, setRepoManuallyEdited] = useState(false);
  const [prompt, setPrompt] = useState(BUSINESS_PRESETS[0].promptTemplate);

  const [deploying, setDeploying] = useState(false);
  const [stageText, setStageText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [createdSite, setCreatedSite] = useState<SitePreviewRef | null>(null);
  const [copied, setCopied] = useState(false);

  const selectPreset = (id: BusinessPresetId) => {
    const found = BUSINESS_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setPreset(id);
    setPrompt(found.promptTemplate);
    setError(null);
  };

  const handleBusinessNameChange = (value: string) => {
    setBusinessName(value);
    if (!repoManuallyEdited) {
      setRepoName(slugifyRepoName(value));
    }
  };

  const handleRepoNameChange = (value: string) => {
    setRepoManuallyEdited(true);
    setRepoName(slugifyRepoName(value));
  };

  const ownerDisplay = username || 'your-username';
  const slugPreview = repoName || slugifyRepoName(businessName) || 'client-site';
  const previewUrl = `https://${ownerDisplay}.github.io/${slugPreview}/`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isConnected) {
      setError('Connect your GitHub Personal Access Token in Settings first.');
      return;
    }

    const cleanBusiness = businessName.trim();
    const cleanRepo = slugifyRepoName(repoName || cleanBusiness);
    if (!cleanBusiness) {
      setError('Enter a business name.');
      return;
    }
    const repoErr = validateRepoName(cleanRepo);
    if (repoErr) {
      setError(repoErr);
      return;
    }
    if (!prompt.trim()) {
      setError('Describe the website you want to generate.');
      return;
    }

    setDeploying(true);
    setCreatedSite(null);
    setStageText('Generating standalone HTML5 site with AI and deploying to GitHub Pages...');

    const stageTimer1 = window.setTimeout(() => {
      setStageText('Creating public repository and committing index.html...');
    }, 6500);
    const stageTimer2 = window.setTimeout(() => {
      setStageText('Enabling GitHub Pages and preparing your live preview...');
    }, 13000);

    try {
      const result = await onDeploy({
        businessName: cleanBusiness,
        repoName: cleanRepo,
        prompt: prompt.trim(),
      });
      setCreatedSite(result);
      setStageText('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deployment failed.');
      setStageText('');
    } finally {
      window.clearTimeout(stageTimer1);
      window.clearTimeout(stageTimer2);
      setDeploying(false);
    }
  };

  const handleCopy = async () => {
    if (!createdSite) return;
    try {
      await navigator.clipboard.writeText(createdSite.liveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Launch New Client Website
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Pick a business preset, customize the brief, and deploy directly to GitHub Pages in one tap.
        </p>
      </div>

      {!isConnected && (
        <div className="flex flex-col gap-3 rounded-2xl border border-[#EAB308]/25 bg-[#151922] p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-slate-300">
            GitHub is not connected yet. Add your PAT in Settings to enable one-tap hosting.
          </p>
          <button
            type="button"
            onClick={onGoToSettings}
            className="min-h-[44px] shrink-0 rounded-xl bg-[#EAB308] px-4 text-xs font-semibold text-[#0B0D12] hover:bg-[#FACC15]"
          >
            Connect GitHub
          </button>
        </div>
      )}

      {/* Business Presets */}
      <section className="space-y-2.5">
        <label className="block text-xs font-medium text-slate-300">
          Business Preset
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {BUSINESS_PRESETS.map((item) => {
            const active = preset === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectPreset(item.id)}
                className={`flex min-h-[54px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left transition-colors ${
                  active
                    ? 'border-[#EAB308] bg-[#EAB308]/12 text-white'
                    : 'border-white/[0.08] bg-[#151922] text-slate-300 hover:border-white/20 hover:text-white'
                }`}
              >
                <span className={`text-xs font-semibold ${active ? 'text-[#FACC15]' : ''}`}>
                  {item.label}
                </span>
                <span className="truncate text-[10px] text-slate-400 w-full">
                  {item.tagline}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <form
        onSubmit={handleSubmit}
        className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#151922] p-4 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="create-business-name"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Business Name
            </label>
            <input
              id="create-business-name"
              type="text"
              value={businessName}
              onChange={(e) => handleBusinessNameChange(e.target.value)}
              placeholder={
                BUSINESS_PRESETS.find((p) => p.id === preset)?.sampleName ||
                'e.g., Atelier Lumiere'
              }
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="create-repo-name"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              GitHub Repo Name
            </label>
            <input
              id="create-repo-name"
              type="text"
              value={repoName}
              onChange={(e) => handleRepoNameChange(e.target.value)}
              placeholder="auto-slugified-repo"
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
            />
          </div>
        </div>

        <p className="rounded-xl bg-[#0B0D12] px-3.5 py-2.5 font-mono text-[11px] text-slate-400 break-all">
          Live URL: <span className="text-[#EAB308]">{previewUrl}</span>
        </p>

        <div>
          <label
            htmlFor="create-prompt"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            Website Brief
          </label>
          <textarea
            id="create-prompt"
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe city, services, pricing style, audience, and special features..."
            className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-3 text-sm leading-relaxed text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
          />
          <p className="mt-2 text-xs text-slate-400">
            Active style:{' '}
            <span className="text-slate-200">
              {styleRules.defaultTheme === 'dark-luxury'
                ? 'Dark Luxury'
                : styleRules.defaultTheme === 'adaptive-light'
                  ? 'Adaptive Light'
                  : 'Editorial Minimal'}
            </span>
            {styleRules.includeBookingBag && ' · Interactive Booking Bag'}
            {styleRules.includeInlineSvgBrand && ' · Inline SVG Brand'}
            {' · '}
            <button
              type="button"
              onClick={onGoToSettings}
              className="text-[#EAB308] underline underline-offset-2 hover:text-[#FACC15]"
            >
              Adjust
            </button>
          </p>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={deploying}
          className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-5 text-sm font-semibold text-[#0B0D12] transition-colors hover:bg-[#FACC15] disabled:opacity-65"
        >
          {deploying ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Generating & Deploying...
            </>
          ) : (
            <>
              <Rocket className="h-4 w-4" />
              Generate & Deploy Website
            </>
          )}
        </button>

        {deploying && stageText && (
          <p className="text-center text-xs text-slate-400">{stageText}</p>
        )}
      </form>

      {createdSite && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5 animate-fade-in">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-semibold text-white">
                {createdSite.repoName} is deployed
              </h2>
              <p className="mt-1 font-mono text-xs text-[#FACC15] break-all">
                {createdSite.liveUrl}
              </p>
              <p className="mt-1.5 text-xs text-slate-300">
                GitHub Pages takes ~30–60 seconds to finish publishing globally. Inspect the full site right now in Live Preview.
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onOpenPreview(createdSite)}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-4 text-xs font-semibold text-[#0B0D12] hover:bg-[#FACC15]"
            >
              <Eye className="h-4 w-4" />
              Open Live Preview
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#151922] px-4 text-xs font-medium text-slate-200 hover:text-white"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy Link'}
            </button>
            {isSafeHttpUrl(createdSite.liveUrl) && (
              <a
                href={createdSite.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#151922] px-4 text-xs font-medium text-slate-200 hover:text-white"
              >
                <ExternalLink className="h-4 w-4" />
                Visit
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
