import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import type {
  GitHubConfig,
  GitHubUserProfile,
  SiteThemeMode,
  StyleRules,
} from '../../shared/types';
import { testGitHubConnection } from '../../shared/github';
import { PWAInstallSettingsCard } from './PWAInstallButton';

interface SettingsTabProps {
  config: GitHubConfig;
  profile: GitHubUserProfile | null;
  styleRules: StyleRules;
  onSaveConfig: (next: GitHubConfig, verifiedProfile?: GitHubUserProfile | null) => void;
  onClearConfig: () => void;
  onSaveStyleRules: (rules: StyleRules) => void;
}

const THEME_OPTIONS: Array<{ id: SiteThemeMode; label: string; desc: string }> = [
  { id: 'dark-luxury', label: 'Dark Luxury', desc: 'Obsidian canvas & warm gold accents' },
  { id: 'adaptive-light', label: 'Adaptive Light', desc: 'Warm alabaster & crisp charcoal' },
  { id: 'editorial-minimal', label: 'Editorial Minimal', desc: 'High-contrast monochrome gallery' },
];

export function SettingsTab({
  config,
  profile,
  styleRules,
  onSaveConfig,
  onClearConfig,
  onSaveStyleRules,
}: SettingsTabProps) {
  const [token, setToken] = useState(config.token);
  const [username, setUsername] = useState(config.username);
  const [showToken, setShowToken] = useState(false);

  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleTestAndSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestError(null);
    setSavedMsg(null);
    const cleanedToken = token.trim();
    if (!cleanedToken) {
      setTestError('Enter a GitHub Personal Access Token.');
      return;
    }

    setTesting(true);
    try {
      const verified = await testGitHubConnection(cleanedToken);
      const finalUsername = username.trim() || verified.login;
      setUsername(finalUsername);
      onSaveConfig({ token: cleanedToken, username: finalUsername }, verified);
      setSavedMsg(`Connected as ${verified.login}. Saved locally in your browser.`);
    } catch (err) {
      setTestError(
        err instanceof Error ? err.message : 'Unable to connect to GitHub.'
      );
    } finally {
      setTesting(false);
    }
  };

  const handleSaveOnly = () => {
    setTestError(null);
    onSaveConfig({ token: token.trim(), username: username.trim() });
    setSavedMsg('Credentials saved locally.');
    setTimeout(() => setSavedMsg(null), 2200);
  };

  const handleClear = () => {
    setToken('');
    setUsername('');
    setTestError(null);
    setSavedMsg(null);
    onClearConfig();
  };

  const updateRule = <K extends keyof StyleRules>(key: K, value: StyleRules[K]) => {
    onSaveStyleRules({ ...styleRules, [key]: value });
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-10">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-white">Settings</h1>
        <p className="mt-1 text-sm text-slate-400">
          Connect your GitHub account and configure default website generation rules.
        </p>
      </div>

      {/* Install as Mobile App (PWA) */}
      <PWAInstallSettingsCard />

      {/* GitHub Credentials Card */}
      <form
        onSubmit={handleTestAndSave}
        className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#151922] p-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">GitHub Connection</h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Stored locally in your browser via <span className="font-mono text-slate-300">localStorage</span>.
            </p>
          </div>
          <ShieldCheck className="h-5 w-5 shrink-0 text-[#EAB308]" />
        </div>

        {profile && (
          <div className="flex items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
            <img
              src={profile.avatar_url}
              alt={profile.login}
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-full object-cover bg-[#0B0D12]"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-white">
                {profile.name || profile.login}
              </p>
              <p className="truncate text-xs text-slate-300">
                <span className="font-mono text-emerald-300">@{profile.login}</span>
                <span aria-hidden="true"> · </span>
                <span className="tabular-nums">{profile.public_repos} public repos</span>
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
          </div>
        )}

        <div>
          <label
            htmlFor="gh-token"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            GitHub Personal Access Token (PAT)
          </label>
          <div className="relative">
            <input
              id="gh-token"
              type={showToken ? 'text' : 'password'}
              autoComplete="off"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="ghp_... or github_pat_..."
              className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0B0D12] pl-3.5 pr-12 font-mono text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowToken((v) => !v)}
              aria-label={showToken ? 'Hide token' : 'Show token'}
              className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-white/[0.06] hover:text-white"
            >
              {showToken ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
            Recommended classic token scopes: <span className="font-mono text-slate-300">repo</span> and{' '}
            <span className="font-mono text-slate-300">delete_repo</span> (optional, for deleting sites).
          </p>
        </div>

        <div>
          <label
            htmlFor="gh-username"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            GitHub Username
          </label>
          <input
            id="gh-username"
            type="text"
            autoComplete="off"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Auto-filled on Test Connection"
            className="min-h-[48px] w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
          />
        </div>

        {profile && profile.scopes.length > 0 && !profile.scopes.includes('delete_repo') && (
          <p className="rounded-xl border border-[#EAB308]/25 bg-[#EAB308]/[0.07] px-3.5 py-2.5 text-xs text-[#FACC15]">
            Active scopes: <span className="font-mono">{profile.scopes.join(', ')}</span>. Add <span className="font-mono">delete_repo</span> on GitHub if you want to permanently delete repositories from AgencyOS.
          </p>
        )}

        {testError && (
          <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <span>{testError}</span>
          </div>
        )}

        {savedMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{savedMsg}</span>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5 pt-1">
          <button
            type="submit"
            disabled={testing}
            className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-4 text-sm font-semibold text-[#0B0D12] hover:bg-[#FACC15] disabled:opacity-60 whitespace-nowrap"
          >
            {testing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Testing...
              </>
            ) : (
              'Test Connection'
            )}
          </button>

          <button
            type="button"
            onClick={handleSaveOnly}
            className="min-h-[48px] rounded-xl border border-white/12 bg-[#0B0D12] px-4 text-sm font-medium text-slate-200 hover:bg-[#1B202C] whitespace-nowrap"
          >
            Save
          </button>

          {(config.token || config.username) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label="Clear GitHub credentials"
              className="flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border border-red-500/25 bg-red-500/[0.08] px-4 text-sm font-medium text-red-300 hover:bg-red-500/15"
            >
              <LogOut className="h-4 w-4" />
              Disconnect
            </button>
          )}
        </div>
      </form>

      {/* Default Website Style Rules */}
      <section className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#151922] p-5">
        <div>
          <h2 className="text-base font-semibold text-white">
            Default Website Style Rules
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Applied automatically whenever AgencyOS generates a new client website.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {THEME_OPTIONS.map((opt) => {
            const active = styleRules.defaultTheme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => updateRule('defaultTheme', opt.id)}
                className={`flex min-h-[64px] flex-col items-start justify-center rounded-xl border p-3 text-left transition-colors ${
                  active
                    ? 'border-[#EAB308] bg-[#EAB308]/12'
                    : 'border-white/[0.08] bg-[#0B0D12] hover:border-white/20'
                }`}
              >
                <span className={`text-xs font-semibold ${active ? 'text-[#FACC15]' : 'text-white'}`}>
                  {opt.label}
                </span>
                <span className="mt-0.5 text-[11px] leading-snug text-slate-400">
                  {opt.desc}
                </span>
              </button>
            );
          })}
        </div>

        <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#0B0D12]">
          <ToggleRow
            label="Interactive Booking / Order Bag"
            description="Include slide-over checkout drawer and localStorage confirmation pass."
            checked={styleRules.includeBookingBag}
            onToggle={() => updateRule('includeBookingBag', !styleRules.includeBookingBag)}
          />
          <ToggleRow
            label="Bespoke Inline SVG Brand Logo"
            description="Generate custom SVG logo mark in navbar, footer, and favicon."
            checked={styleRules.includeInlineSvgBrand}
            onToggle={() =>
              updateRule('includeInlineSvgBrand', !styleRules.includeInlineSvgBrand)
            }
          />
          <ToggleRow
            label="Strict Client-Ready Copy"
            description="Zero Lorem Ipsum, zero placeholder brackets, realistic business details."
            checked={styleRules.strictNoPlaceholders}
            onToggle={() =>
              updateRule('strictNoPlaceholders', !styleRules.strictNoPlaceholders)
            }
          />
        </div>

        <div>
          <label
            htmlFor="custom-directives"
            className="mb-1.5 block text-xs font-medium text-slate-300"
          >
            Custom Agency Directives (optional)
          </label>
          <textarea
            id="custom-directives"
            rows={2}
            value={styleRules.customDirectives}
            onChange={(e) => updateRule('customDirectives', e.target.value)}
            placeholder="e.g., Always use INR pricing (₹) and include an FAQ section before the footer."
            className="w-full rounded-xl border border-white/10 bg-[#0B0D12] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-[#EAB308]/60 focus:outline-none"
          />
        </div>
      </section>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onToggle,
}: {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex min-h-[60px] w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
    >
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
      <span
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#EAB308]' : 'bg-white/15'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 transform-gpu rounded-full bg-[#0B0D12] transition-transform duration-120 ease-out ${
            checked ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}
