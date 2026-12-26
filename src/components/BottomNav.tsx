import { memo } from 'react';
import { Globe, MessageSquare, PlusSquare, Settings } from 'lucide-react';
import type { AppTab } from '../../shared/types';

interface BottomNavProps {
  activeTab: AppTab;
  onChange: (tab: AppTab) => void;
  sitesCount?: number;
}

const NAV_ITEMS: Array<{
  id: AppTab;
  label: string;
  Icon: typeof MessageSquare;
}> = [
  { id: 'manager', label: 'Manager', Icon: MessageSquare },
  { id: 'sites', label: 'Sites', Icon: Globe },
  { id: 'create', label: 'Create', Icon: PlusSquare },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const BottomNav = memo(function BottomNav({
  activeTab,
  onChange,
  sitesCount,
}: BottomNavProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/[0.08] bg-[#0B0D12] pb-safe gpu-chrome"
    >
      <div className="mx-auto grid max-w-5xl grid-cols-4 items-center px-2">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChange(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-xl transition-colors duration-100 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EAB308]/60 ${
                isActive ? 'text-[#EAB308]' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 h-[2px] w-8 rounded-full bg-[#EAB308]"
                />
              )}
              <Icon className="h-[21px] w-[21px]" strokeWidth={isActive ? 2.2 : 1.75} />
              <span className="text-[11px] font-medium tracking-tight whitespace-nowrap shrink-0">
                {label}
                {id === 'sites' && typeof sitesCount === 'number' && sitesCount > 0 && (
                  <span className="ml-1 tabular-nums text-[10px] opacity-75">
                    {sitesCount}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
});
