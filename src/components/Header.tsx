import { Bell, Menu, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { AppView, PublicUser } from '../types';
import { Avatar } from './Avatar';

interface HeaderProps {
  view: AppView;
  user: PublicUser | null;
  unreadCount: number;
  onNavigate: (view: AppView) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
}

export function Header({ view, user, unreadCount, onNavigate, onOpenAuth }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{ label: string; active: boolean; onClick: () => void }> = [
    {
      label: 'Home',
      active: view.kind === 'home',
      onClick: () => onNavigate({ kind: 'home' }),
    },
    {
      label: 'Thoughts',
      active: view.kind === 'thoughts' || view.kind === 'thought',
      onClick: () => onNavigate({ kind: 'thoughts' }),
    },
    {
      label: 'Explore',
      active: view.kind === 'explore',
      onClick: () => onNavigate({ kind: 'explore' }),
    },
    {
      label: 'Questions',
      active: view.kind === 'questions' || view.kind === 'question',
      onClick: () => onNavigate({ kind: 'questions' }),
    },
    {
      label: 'Brainstorm',
      active: view.kind === 'brainstorm' || view.kind === 'brainstorm-session',
      onClick: () => onNavigate({ kind: 'brainstorm' }),
    },
    {
      label: 'Communities',
      active: view.kind === 'communities' || view.kind === 'community',
      onClick: () => onNavigate({ kind: 'communities' }),
    },
    {
      label: 'Collections',
      active: view.kind === 'collections' || view.kind === 'collection',
      onClick: () => onNavigate({ kind: 'collections' }),
    },
  ];

  const handleNav = (fn: () => void) => {
    setMobileOpen(false);
    fn();
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E6E4DB]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-element display wordmark */}
        <button
          type="button"
          onClick={() => handleNav(() => onNavigate({ kind: 'home' }))}
          className="font-display text-xl font-semibold tracking-tight text-[#202124] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7057F5]/40 rounded-sm"
        >
          MINDRA
        </button>

        {/* Zone 2: 7 primary single-line text links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6 text-sm font-medium"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                item.active
                  ? 'text-[#202124] border-[#7057F5]'
                  : 'text-[#5C5F66] border-transparent hover:text-[#202124]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Compact primary action + functional utility controls */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav(() => onNavigate({ kind: 'notifications' }))}
            aria-label={unreadCount > 0 ? `Activity (${unreadCount} unread)` : 'Activity'}
            className="relative p-2 text-[#5C5F66] hover:text-[#202124] rounded-lg hover:bg-[#F2F1EB] transition-colors"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#7057F5] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {user ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleNav(() => onNavigate({ kind: 'upload' }))}
                className="hidden sm:inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                Upload
              </button>
              <button
                type="button"
                onClick={() => handleNav(() => onNavigate({ kind: 'profile', username: user.username }))}
                className="p-0.5 rounded-full hover:ring-2 hover:ring-[#7057F5]/25 transition-all shrink-0"
                aria-label={`Profile: ${user.displayName}`}
              >
                <Avatar src={user.avatarUrl} name={user.displayName} size="sm" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="px-4 py-2 text-xs font-medium text-white bg-[#7057F5] hover:bg-[#5A40E6] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="lg:hidden p-2 -mr-2 text-[#202124] rounded-lg hover:bg-[#F2F1EB]"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile & tablet navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-[#E6E4DB] bg-white px-4 py-3 grid grid-cols-2 gap-1"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.onClick)}
              className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                item.active
                  ? 'bg-[#F2F1EB] text-[#202124]'
                  : 'text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              handleNav(() =>
                user ? onNavigate({ kind: 'profile', username: user.username }) : onOpenAuth('login')
              )
            }
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]"
          >
            Profile
          </button>
          <button
            type="button"
            onClick={() => handleNav(() => onNavigate({ kind: 'upload' }))}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]"
          >
            Upload
          </button>
          <button
            type="button"
            onClick={() => handleNav(() => onNavigate({ kind: 'admin' }))}
            className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]"
          >
            Admin
          </button>
        </nav>
      )}
    </header>
  );
}
