import React, { useMemo, useState } from 'react';
import {
  Home,
  Film,
  Users,
  MessageCircle,
  Phone,
  Bell,
  Bookmark,
  User,
  Settings,
  ShieldCheck,
  FileText,
  LogOut,
  Sun,
  Moon,
  Search,
  WifiOff,
  CheckCheck,
  Menu,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../lib/socialService';
import { formatTimeAgo } from '../lib/validation';
import {
  AppRoute,
  ConversationItem,
  LegalTab,
  NotificationItem,
  PostItem,
  UserProfile,
} from '../types/connectly';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute, legalTab?: LegalTab) => void;
  onOpenMember: (uid: string) => void;
  onOpenConversation: (conversationId: string) => void;
  notifications: NotificationItem[];
  conversations: ConversationItem[];
  directory: UserProfile[];
  posts: PostItem[];
  pendingFriendCount: number;
  children: React.ReactNode;
}

const SIDEBAR_ITEMS: {
  id: AppRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home Feed', icon: Home },
  { id: 'friends', label: 'Friends & Following', icon: Users },
  { id: 'reels', label: 'Reels', icon: Film },
  { id: 'messages', label: 'Messenger', icon: MessageCircle },
  { id: 'calls', label: 'Voice & Video Calls', icon: Phone },
  { id: 'saved', label: 'Saved Posts', icon: Bookmark },
  { id: 'profile', label: 'Your Profile', icon: User },
  { id: 'admin-info', label: 'Admin Info', icon: ShieldCheck },
  { id: 'settings', label: 'Settings', icon: Settings },
  { id: 'legal', label: 'Safety & Legal', icon: FileText },
];

export const AppShell: React.FC<AppShellProps> = ({
  route,
  onNavigate,
  onOpenMember,
  onOpenConversation,
  notifications,
  conversations,
  directory,
  posts,
  pendingFriendCount,
  children,
}) => {
  const { profile, user, isOffline, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const unreadMessages = conversations.filter((c) => c.unreadFor === profile?.uid).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { members: [], matchingPosts: [] };
    const members = directory
      .filter(
        (m) =>
          m.displayName.toLowerCase().includes(q) ||
          m.username.toLowerCase().includes(q),
      )
      .slice(0, 5);
    const matchingPosts = posts
      .filter(
        (p) =>
          p.content.toLowerCase().includes(q) ||
          p.hashtags.some((t) => t.includes(q.replace(/^#/, ''))),
      )
      .slice(0, 4);
    return { members, matchingPosts };
  }, [searchQuery, directory, posts]);

  const displayName = profile?.displayName || user?.displayName || 'Account';

  const handleNotifClick = async (n: NotificationItem) => {
    if (!n.read) {
      void markNotificationRead(n.id);
    }
    setNotifOpen(false);
    if (n.type === 'message' && n.targetId) {
      onOpenConversation(n.targetId);
    } else if (n.type === 'friend_request' || n.type === 'friend_accept') {
      onNavigate('friends');
    } else if (n.type === 'follow') {
      onOpenMember(n.actorUid);
    } else {
      onNavigate('home');
    }
  };

  return (
    <div className="min-h-screen bg-slate-100/80 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Premium Sticky CONNECTLY Top Header */}
      <header className="sticky top-0 z-40 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-3">
        {/* Left: Logo + Search */}
        <div className="flex items-center gap-3 flex-1 min-w-0 max-w-md">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <BrandMark size="sm" />
            <span className="hidden sm:inline font-display font-bold text-lg tracking-tight text-slate-900 dark:text-white">
              CONNECTLY
            </span>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => window.setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search people or #tags..."
              className="w-full h-9 rounded-full bg-slate-100 dark:bg-slate-800 pl-9 pr-3.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />

            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 mt-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl p-3 z-50 space-y-3">
                {searchResults.members.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-slate-400 px-2 mb-1">People</p>
                    {searchResults.members.map((m) => (
                      <button
                        key={m.uid}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSearchQuery('');
                          setSearchFocused(false);
                          onOpenMember(m.uid);
                        }}
                        className="w-full flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                      >
                        <Avatar src={m.photoURL} name={m.displayName} size="xs" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {m.displayName}
                          </p>
                          <p className="text-xs font-mono text-slate-500 truncate">@{m.username}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.matchingPosts.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-slate-400 px-2 mb-1">Posts</p>
                    {searchResults.matchingPosts.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          setSearchQuery('');
                          setSearchFocused(false);
                          onNavigate('home');
                        }}
                        className="w-full px-2 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                      >
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                          {p.authorName}
                        </p>
                        <p className="text-xs text-slate-500 truncate">{p.content}</p>
                      </button>
                    ))}
                  </div>
                )}

                {searchResults.members.length === 0 && searchResults.matchingPosts.length === 0 && (
                  <p className="text-xs text-slate-500 text-center py-3">
                    No matching people or public posts found.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Center quick tabs on md+ */}
        <nav
          aria-label="Primary shortcuts"
          className="hidden md:flex items-center gap-1"
        >
          {(
            [
              ['home', 'Home', Home, 0],
              ['reels', 'Reels', Film, 0],
              ['friends', 'Friends', Users, pendingFriendCount],
            ] as [AppRoute, string, React.ComponentType<{ className?: string }>, number][]
          ).map(([id, label, Icon, badge]) => {
            const active = route === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                title={label}
                aria-label={label}
                className={`relative h-11 px-5 rounded-xl flex items-center justify-center transition-colors ${
                  active
                    ? 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/60'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-800 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="h-5 w-5" />
                {badge > 0 && (
                  <span className="ml-1 text-[11px] font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Messenger, Notifications, Theme, Menu/Avatar */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('messages')}
            aria-label="Messenger"
            title="Messenger"
            className={`relative h-9 w-9 rounded-full flex items-center justify-center transition-colors ${
              route === 'messages'
                ? 'bg-sky-100 dark:bg-sky-950 text-sky-600 dark:text-sky-400'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <MessageCircle className="h-4.5 w-4.5" />
            {unreadMessages > 0 && (
              <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                {unreadMessages}
              </span>
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v);
                setMenuOpen(false);
              }}
              aria-label="Notifications"
              title="Notifications"
              className="relative h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
            >
              <Bell className="h-4.5 w-4.5" />
              {unreadNotifs > 0 && (
                <span className="absolute -top-0.5 -right-0.5 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {unreadNotifs}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 left-3 sm:left-auto top-16 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                    Notifications
                  </h2>
                  {unreadNotifs > 0 && (
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead(notifications)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-xs text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.slice(0, 15).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => void handleNotifClick(n)}
                        className={`w-full px-4 py-3 flex items-start gap-3 text-left transition-colors ${
                          n.read
                            ? 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                            : 'bg-sky-50/70 dark:bg-sky-950/30 hover:bg-sky-50 dark:hover:bg-sky-950/50'
                        }`}
                      >
                        <Avatar src={n.actorPhotoURL} name={n.actorName} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-slate-800 dark:text-slate-100 leading-snug">
                            {n.message}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {formatTimeAgo(n.createdAt?.toDate ? n.createdAt.toDate() : null)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={resolvedTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="hidden sm:flex h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 items-center justify-center transition-colors"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4.5 w-4.5" /> : <Moon className="h-4.5 w-4.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              setMenuOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-label="Account menu"
            className="lg:hidden h-9 w-9 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center"
          >
            {menuOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('profile')}
            aria-label="Open your profile"
            className="hidden lg:block rounded-full focus-visible:outline-2 focus-visible:outline-sky-500"
          >
            <Avatar src={profile?.photoURL} name={displayName} size="sm" />
          </button>
        </div>
      </header>

      {/* Mobile Drawer Menu (for Admin Info, Settings, Legal, Saved, Theme, Sign out) */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 top-14 z-30 bg-slate-950/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 p-4 space-y-1 shadow-xl">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                    route === item.id
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="h-4.5 w-4.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <div className="pt-2 mt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium"
              >
                {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                {resolvedTheme === 'dark' ? 'Light theme' : 'Dark theme'}
              </button>
              <button
                type="button"
                onClick={() => void logout()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 text-xs font-medium"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}

      {isOffline && (
        <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900/60 px-4 py-2 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>Firestore appears offline. Check your connection and Firebase configuration.</span>
        </div>
      )}

      {/* Main Body with Desktop Left Sidebar */}
      <div className="flex-1 flex w-full">
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 lg:sticky lg:top-14 lg:h-[calc(100vh-3.5rem)] p-3 border-r border-slate-200/70 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-950 overflow-y-auto">
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800/70 text-left mb-2 transition-colors"
          >
            <Avatar src={profile?.photoURL} name={displayName} size="sm" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {displayName}
              </p>
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                @{profile?.username}
              </p>
            </div>
          </button>

          <nav aria-label="Sidebar navigation" className="space-y-0.5 flex-1">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.id === 'friends' && pendingFriendCount > 0 && (
                    <span className="text-xs font-mono font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                      {pendingFriendCount}
                    </span>
                  )}
                  {item.id === 'messages' && unreadMessages > 0 && (
                    <span className="text-xs font-mono font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                      {unreadMessages}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => void logout()}
            className="mt-4 w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </aside>

        <main className="flex-1 min-w-0 px-3 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-12">
          {children}
        </main>
      </div>

      {/* Facebook-style Responsive Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile bottom navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-5 h-15">
          {(
            [
              ['home', 'Home', Home, 0],
              ['reels', 'Reels', Film, 0],
              ['friends', 'Friends', Users, pendingFriendCount],
              ['messages', 'Chat', MessageCircle, unreadMessages],
              ['profile', 'Profile', User, 0],
            ] as [AppRoute, string, React.ComponentType<{ className?: string }>, number][]
          ).map(([id, label, Icon, badge]) => {
            const active = route === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active
                    ? 'text-sky-600 dark:text-sky-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-medium leading-tight">{label}</span>
                {badge > 0 && (
                  <span className="absolute top-1.5 right-3 h-2 w-2 rounded-full bg-rose-600" />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
