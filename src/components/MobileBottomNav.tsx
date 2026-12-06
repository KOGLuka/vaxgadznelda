import React from 'react';
import { FileText, Layers, LayoutDashboard, Menu, Sigma } from 'lucide-react';
import type { MainView } from '../types';

interface MobileBottomNavProps {
  activeView: MainView;
  sidebarOpen: boolean;
  geminiOpen: boolean;
  onSelectView: (view: MainView) => void;
  onToggleSidebar: () => void;
  onOpenGemini: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeView,
  sidebarOpen,
  geminiOpen,
  onSelectView,
  onToggleSidebar,
}) => {
  const handleViewClick = (view: MainView) => {
    onSelectView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.querySelector('.dl-hud-body')?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const items: {
    id: string;
    label: string;
    icon: React.ReactNode;
    active: boolean;
    onClick: () => void;
  }[] = [
    {
      id: 'dashboard',
      label: 'მთავარი',
      icon: <LayoutDashboard size={19} />,
      active: activeView === 'dashboard' && !sidebarOpen && !geminiOpen,
      onClick: () => handleViewClick('dashboard'),
    },
    {
      id: 'quiz',
      label: 'ტესტი',
      icon: <FileText size={19} />,
      active: activeView === 'quiz' && !sidebarOpen && !geminiOpen,
      onClick: () => handleViewClick('quiz'),
    },
    {
      id: 'formulas',
      label: 'ფორმულები',
      icon: <Sigma size={19} />,
      active: activeView === 'formulas' && !sidebarOpen && !geminiOpen,
      onClick: () => handleViewClick('formulas'),
    },
    {
      id: 'flashcards',
      label: 'ბარათები',
      icon: <Layers size={19} />,
      active: activeView === 'flashcards' && !sidebarOpen && !geminiOpen,
      onClick: () => handleViewClick('flashcards'),
    },
    {
      id: 'menu',
      label: 'მენიუ',
      icon: <Menu size={19} />,
      active: sidebarOpen,
      onClick: onToggleSidebar,
    },
  ];

  return (
    <nav
      aria-label="მობილური ნავიგაცია"
      className="mobile-bottom-nav ep-focus-hide md:hidden fixed bottom-0 left-0 right-0 z-[920] px-2 pt-1.5 pb-[max(8px,env(safe-area-inset-bottom))]"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        transform: 'translate3d(0, 0, 0)',
        background: 'color-mix(in srgb, var(--card) 96%, transparent)',
        backdropFilter: 'blur(10px)',
        WebkitBackdropFilter: 'blur(10px)',
        borderTop: '1px solid var(--border)',
      }}
    >
      <div className="grid grid-cols-5 gap-1 max-w-[560px] mx-auto">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className="flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg min-h-[50px] cursor-pointer transition-colors"
            style={{
              background: item.active ? 'var(--subj-soft)' : 'transparent',
              color: item.active ? 'var(--subj-text)' : 'var(--muted)',
              border: '1px solid transparent',
            }}
          >
            <span className="shrink-0">{item.icon}</span>
            <span className="text-[11.5px] font-semibold leading-tight truncate max-w-full">
              {item.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
};
