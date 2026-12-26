import { useState } from 'react';
import { CheckCircle2, Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallHeaderButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#EAB308] px-2.5 text-xs font-semibold text-[#0B0D12] transition-colors duration-100 active:scale-[0.96] hover:bg-[#FACC15] whitespace-nowrap shrink-0"
      >
        <Download className="h-3.5 w-3.5" />
        Install
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#EAB308]/40 bg-[#EAB308]/12 px-2.5 text-xs font-medium text-[#FACC15] transition-colors duration-100 active:scale-[0.96] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          Install
        </button>

        {showGuide && <IOSInstallSheet onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  return null;
}

export function PWAInstallSettingsCard() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <section className="flex items-center gap-3 rounded-2xl border border-emerald-500/25 bg-[#151922] p-4">
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
        <div>
          <h2 className="text-sm font-semibold text-white">Installed as Mobile App</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            AgencyOS is running in standalone full-screen mode with offline shell caching.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#EAB308]/25 bg-[#151922] p-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAB308]/15 text-[#EAB308]">
          <Smartphone className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold text-white">Install as Mobile App</h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Add AgencyOS to your Android or iPhone home screen for full-screen standalone launch without a browser bar and faster offline startup.
          </p>
        </div>
      </div>

      <div className="mt-4">
        {isInstallable ? (
          <button
            type="button"
            onClick={install}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-4 text-sm font-semibold text-[#0B0D12] active:scale-[0.98] hover:bg-[#FACC15]"
          >
            <Download className="h-4 w-4" />
            Install AgencyOS App
          </button>
        ) : isIOS ? (
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-4 text-sm font-semibold text-[#0B0D12] active:scale-[0.98] hover:bg-[#FACC15]"
          >
            <Share className="h-4 w-4" />
            How to Install on iPhone / iPad
          </button>
        ) : (
          <p className="rounded-xl bg-[#0B0D12] px-3.5 py-3 text-xs leading-relaxed text-slate-300">
            On Android Chrome, open the browser menu (<span className="font-semibold text-white">⋮</span>) and tap <span className="font-semibold text-[#FACC15]">Install app</span> or <span className="font-semibold text-[#FACC15]">Add to Home screen</span>. On iPhone Safari, tap <span className="font-semibold text-white">Share</span> → <span className="font-semibold text-[#FACC15]">Add to Home Screen</span>.
          </p>
        )}
      </div>

      {showGuide && <IOSInstallSheet onClose={() => setShowGuide(false)} />}
    </section>
  );
}

function IOSInstallSheet({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-3xl border border-white/12 bg-[#151922] p-5 pb-safe sm:rounded-2xl gpu-chrome"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-white">Install on iPhone / iPad</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.06] text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-slate-300">
          <li>
            1. Open this page in <strong className="text-white">Safari</strong>.
          </li>
          <li>
            2. Tap the <strong className="text-white">Share</strong> button in the browser toolbar.
          </li>
          <li>
            3. Scroll down and tap <strong className="text-[#FACC15]">Add to Home Screen</strong>.
          </li>
          <li>
            4. Tap <strong className="text-white">Add</strong> to launch AgencyOS full-screen.
          </li>
        </ol>
        <button
          type="button"
          onClick={onClose}
          className="mt-5 min-h-[48px] w-full rounded-xl bg-[#EAB308] text-sm font-semibold text-[#0B0D12]"
        >
          Got it
        </button>
      </div>
    </div>
  );
}
