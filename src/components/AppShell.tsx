import {
  Bell,
  Bookmark,
  BrainCircuit,
  Compass,
  Gamepad2,
  HelpCircle,
  Home,
  Lightbulb,
  MessageCircle,
  Moon,
  Plus,
  Shield,
  Sparkles,
  Sun,
  User,
  Users,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { AppView, PublicUser, ThemeMode } from '../types';
import { Avatar } from './Avatar';

interface AppShellProps {
  view: AppView;
  user: PublicUser | null;
  unreadNotifications: number;
  unreadMessages: number;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (view: AppView) => void;
  onOpenAuth: (mode?: 'login' | 'register') => void;
  onOpenCreate: (tab?: 'thought' | 'visual' | 'question' | 'brainstorm') => void;
  onOpenAi?: () => void;
  children: ReactNode;
}

export function AppShell({
  view,
  user,
  unreadNotifications,
  unreadMessages,
  theme,
  onToggleTheme,
  onNavigate,
  onOpenAuth,
  onOpenCreate,
  onOpenAi,
  children,
}: AppShellProps) {
  const goProfile = () => {
    if (user) {
      onNavigate({ kind: 'profile', username: user.username });
    } else {
      onOpenAuth('login');
    }
  };

  const navItems: Array<{
    key: string;
    label: string;
    icon: typeof Home;
    active: boolean;
    badge?: number;
    onClick: () => void;
  }> = [
    {
      key: 'home',
      label: 'Home',
      icon: Home,
      active: view.kind === 'home',
      onClick: () => onNavigate({ kind: 'home' }),
    },
    {
      key: 'explore',
      label: 'Explore',
      icon: Compass,
      active: view.kind === 'explore',
      onClick: () => onNavigate({ kind: 'explore' }),
    },
    {
      key: 'following',
      label: 'Following',
      icon: Sparkles,
      active: view.kind === 'following',
      onClick: () => onNavigate({ kind: 'following' }),
    },
    {
      key: 'questions',
      label: 'Questions',
      icon: HelpCircle,
      active: view.kind === 'questions' || view.kind === 'question',
      onClick: () => onNavigate({ kind: 'questions' }),
    },
    {
      key: 'brainstorm',
      label: 'Thinkspace',
      icon: Lightbulb,
      active: view.kind === 'brainstorm' || view.kind === 'brainstorm-session',
      onClick: () => onNavigate({ kind: 'brainstorm' }),
    },
    {
      key: 'communities',
      label: 'Communities',
      icon: Users,
      active: view.kind === 'communities' || view.kind === 'community',
      onClick: () => onNavigate({ kind: 'communities' }),
    },
    {
      key: 'games',
      label: 'Games',
      icon: Gamepad2,
      active: view.kind === 'games',
      onClick: () => onNavigate({ kind: 'games' }),
    },
    {
      key: 'notifications',
      label: 'Notifications',
      icon: Bell,
      active: view.kind === 'notifications',
      badge: unreadNotifications,
      onClick: () => onNavigate({ kind: 'notifications' }),
    },
    {
      key: 'messages',
      label: 'Messages',
      icon: MessageCircle,
      active: view.kind === 'messages',
      badge: unreadMessages,
      onClick: () => onNavigate({ kind: 'messages' }),
    },
    {
      key: 'profile',
      label: 'Profile',
      icon: User,
      active: view.kind === 'profile' && Boolean(user && view.username === user.username),
      onClick: goProfile,
    },
  ];

  const mobileNav = [
    { key: 'home', label: 'Home', icon: Home, active: view.kind === 'home', onClick: () => onNavigate({ kind: 'home' }) },
    { key: 'explore', label: 'Explore', icon: Compass, active: view.kind === 'explore', onClick: () => onNavigate({ kind: 'explore' }) },
    { key: 'questions', label: 'Q&A', icon: HelpCircle, active: view.kind === 'questions' || view.kind === 'question', onClick: () => onNavigate({ kind: 'questions' }) },
    { key: 'messages', label: 'Inbox', icon: MessageCircle, active: view.kind === 'messages', badge: unreadMessages, onClick: () => onNavigate({ kind: 'messages' }) },
    { key: 'profile', label: 'Profile', icon: User, active: view.kind === 'profile' && Boolean(user && view.username === user.username), onClick: goProfile },
  ];

  return (
    <div className="min-h-screen bg-[#FAFAF7] text-[#202124] flex flex-col lg:flex-row">
      {/* Slim Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[76px] xl:w-[228px] lg:shrink-0 lg:sticky lg:top-0 lg:h-screen bg-[#FAFAF7] border-r border-[#E6E4DB] px-3 xl:px-4 py-5 justify-between z-40">
        <div className="flex flex-col gap-6 min-h-0 overflow-y-auto no-scrollbar">
          {/* Brand Mark */}
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'home' })}
            className="flex items-center gap-2.5 px-2 py-1 text-left rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7057F5]/40"
          >
            <span className="w-8 h-8 rounded-xl bg-[#202124] text-[#C7F36B] font-display font-bold text-sm flex items-center justify-center shrink-0">
              M
            </span>
            <span className="hidden xl:flex flex-col leading-none">
              <span className="font-display text-[19px] font-bold tracking-tight text-[#202124]">
                MINDRA
              </span>
              <span className="text-[10.5px] font-medium text-[#5C5F66] mt-0.5 truncate">
                Where curious minds connect.
              </span>
            </span>
          </button>

          {/* Primary Navigation */}
          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={item.onClick}
                  title={item.label}
                  className={`group relative flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-[14px] font-medium transition-colors ${
                    item.active
                      ? 'bg-[#202124] text-[#FAFAF7]'
                      : 'text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
                  }`}
                >
                  <div className="relative shrink-0 flex items-center justify-center">
                    <Icon className="w-[18px] h-[18px]" strokeWidth={item.active ? 2.2 : 1.8} />
                    {item.badge && item.badge > 0 ? (
                      <span
                        className={`xl:hidden absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${
                          item.active
                            ? 'bg-[#C7F36B] text-[#202124]'
                            : 'bg-[#7057F5] text-white'
                        }`}
                      >
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    ) : null}
                  </div>
                  <span className="hidden xl:inline truncate">{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span
                      className={`hidden xl:inline-flex ml-auto min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold items-center justify-center tabular-nums ${
                        item.active
                          ? 'bg-[#C7F36B] text-[#202124]'
                          : 'bg-[#7057F5] text-white'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}

            <div className="my-2 border-t border-[#E6E4DB]" />

            <button
              type="button"
              onClick={() => onNavigate({ kind: 'collections' })}
              title="Collections"
              className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                view.kind === 'collections' || view.kind === 'collection'
                  ? 'bg-[#202124] text-[#FAFAF7]'
                  : 'text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
              }`}
            >
              <Bookmark className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} />
              <span className="hidden xl:inline truncate">Collections</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate({ kind: 'admin' })}
              title="Admin"
              className={`flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium transition-colors ${
                view.kind === 'admin'
                  ? 'bg-[#202124] text-[#FAFAF7]'
                  : 'text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]'
              }`}
            >
              <Shield className="w-[17px] h-[17px] shrink-0" strokeWidth={1.8} />
              <span className="hidden xl:inline truncate">Moderation</span>
            </button>

            {onOpenAi && (
              <button
                type="button"
                onClick={onOpenAi}
                title="Mindra AI companion"
                className="flex items-center gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#7057F5] transition-colors"
              >
                <BrainCircuit className="w-[17px] h-[17px] shrink-0 text-[#7057F5]" strokeWidth={1.8} />
                <span className="hidden xl:inline truncate">Mindra AI</span>
              </button>
            )}
          </nav>

          {/* Prominent Create Button */}
          <button
            type="button"
            onClick={() => onOpenCreate('thought')}
            className="mt-1 inline-flex items-center justify-center gap-2 h-11 px-3 rounded-xl bg-[#7057F5] hover:bg-[#5A40E6] text-white text-sm font-semibold transition-colors shadow-[0_6px_18px_-8px_rgba(112,87,245,0.65)]"
            title="Create post"
          >
            <Plus className="w-[18px] h-[18px] shrink-0" strokeWidth={2.4} />
            <span className="hidden xl:inline">Create</span>
          </button>
        </div>

        {/* Account Footer */}
        <div className="pt-3 border-t border-[#E6E4DB] space-y-2">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'dark'}
            title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full flex items-center justify-center xl:justify-start gap-3 px-2.5 py-2 rounded-xl text-[13px] font-medium text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124] transition-colors"
          >
            {theme === 'dark' ? (
              <Sun className="w-[17px] h-[17px] shrink-0 text-[#C7F36B]" strokeWidth={1.9} />
            ) : (
              <Moon className="w-[17px] h-[17px] shrink-0" strokeWidth={1.9} />
            )}
            <span className="hidden xl:inline truncate">
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={goProfile}
              className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-[#F2F1EB] transition-colors text-left"
            >
              <Avatar name={user.displayName} src={user.avatarUrl} size="sm" />
              <div className="hidden xl:block min-w-0">
                <p className="text-[13px] font-semibold text-[#202124] truncate leading-tight">
                  {user.displayName}
                </p>
                <p className="text-[11px] text-[#5C5F66] truncate">@{user.username}</p>
              </div>
            </button>
          ) : (
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="w-full h-9 rounded-xl bg-[#202124] hover:bg-[#32343A] text-[#FAFAF7] text-xs font-semibold transition-colors"
              >
                <span className="hidden xl:inline">Join Mindra</span>
                <span className="xl:hidden">Join</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="hidden xl:block w-full h-8 rounded-xl border border-[#E6E4DB] hover:bg-[#F2F1EB] text-[#202124] text-xs font-medium transition-colors"
              >
                Sign in
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Mobile Slim Header */}
      <header className="lg:hidden sticky top-0 z-40 h-14 bg-[#FAFAF7]/95 backdrop-blur-md border-b border-[#E6E4DB] px-4 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate({ kind: 'home' })}
          className="flex items-center gap-2"
        >
          <span className="w-7 h-7 rounded-lg bg-[#202124] text-[#C7F36B] font-display font-bold text-xs flex items-center justify-center">
            M
          </span>
          <span className="font-display text-lg font-bold tracking-tight text-[#202124]">
            MINDRA
          </span>
        </button>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'dark'}
            className="p-1.5 rounded-lg text-[#5C5F66] hover:bg-[#F2F1EB] hover:text-[#202124]"
          >
            {theme === 'dark' ? (
              <Sun className="w-[17px] h-[17px] text-[#C7F36B]" />
            ) : (
              <Moon className="w-[17px] h-[17px]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'communities' })}
            aria-label="Communities"
            className={`p-1.5 rounded-lg hover:bg-[#F2F1EB] ${
              view.kind === 'communities' || view.kind === 'community' ? 'text-[#7057F5]' : 'text-[#5C5F66]'
            }`}
          >
            <Users className="w-[17px] h-[17px]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'brainstorm' })}
            aria-label="Thinkspace"
            className={`p-1.5 rounded-lg hover:bg-[#F2F1EB] ${
              view.kind === 'brainstorm' || view.kind === 'brainstorm-session' ? 'text-[#7057F5]' : 'text-[#5C5F66]'
            }`}
          >
            <Lightbulb className="w-[17px] h-[17px]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'games' })}
            aria-label="Games"
            className={`p-1.5 rounded-lg hover:bg-[#F2F1EB] ${
              view.kind === 'games' ? 'text-[#7057F5]' : 'text-[#5C5F66]'
            }`}
          >
            <Gamepad2 className="w-[17px] h-[17px]" />
          </button>
          {onOpenAi && (
            <button
              type="button"
              onClick={onOpenAi}
              aria-label="Mindra AI"
              className="p-1.5 rounded-lg text-[#7057F5] hover:bg-[#F2F1EB]"
            >
              <BrainCircuit className="w-[17px] h-[17px]" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate({ kind: 'notifications' })}
            aria-label="Notifications"
            className="relative p-1.5 rounded-lg text-[#5C5F66] hover:bg-[#F2F1EB]"
          >
            <Bell className="w-[17px] h-[17px]" />
            {unreadNotifications > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-[14px] h-3.5 px-0.5 rounded-full bg-[#7057F5] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {unreadNotifications > 9 ? '9+' : unreadNotifications}
              </span>
            )}
          </button>
          {user ? (
            <button type="button" onClick={goProfile} className="ml-1 rounded-full">
              <Avatar name={user.displayName} src={user.avatarUrl} size="sm" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="ml-1 h-8 px-3 rounded-lg bg-[#202124] text-[#FAFAF7] text-xs font-semibold"
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 pb-24 lg:pb-12 flex flex-col">
        <div className="flex-1 min-w-0">{children}</div>
        <footer className="mt-auto border-t border-[#E6E4DB] px-4 sm:px-6 lg:px-8 py-5">
          <div className="max-w-[1460px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#5C5F66]">
            <span className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-md bg-[#202124] text-[#C7F36B] font-display font-bold text-[10px] flex items-center justify-center">
                M
              </span>
              <span className="font-display font-bold text-[#202124]">MINDRA</span>
              <span>· Where curious minds connect.</span>
            </span>
            <span>© {new Date().getFullYear()} MINDRA</span>
          </div>
        </footer>
      </main>

      {/* Floating Create-Post Button */}
      <button
        type="button"
        onClick={() => onOpenCreate('thought')}
        aria-label="Create post"
        className="fixed right-4 bottom-20 lg:right-7 lg:bottom-7 z-40 w-13 h-13 rounded-full bg-[#7057F5] hover:bg-[#5A40E6] text-white flex items-center justify-center shadow-[0_12px_28px_-10px_rgba(112,87,245,0.75)] transition-transform hover:scale-105 active:scale-95"
      >
        <Plus className="w-6 h-6" strokeWidth={2.4} />
      </button>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[62px] bg-[#FAFAF7]/95 backdrop-blur-md border-t border-[#E6E4DB] px-2 flex items-center justify-around"
      >
        {mobileNav.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onClick}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1 rounded-xl text-[10px] font-semibold transition-colors ${
                item.active ? 'text-[#7057F5]' : 'text-[#5C5F66]'
              }`}
            >
              <Icon className="w-[20px] h-[20px]" strokeWidth={item.active ? 2.3 : 1.8} />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute top-0.5 right-2 min-w-[14px] h-3.5 px-0.5 rounded-full bg-[#7057F5] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {item.badge > 9 ? '9+' : item.badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
