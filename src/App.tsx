import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ThemeProvider } from './contexts/ThemeContext';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastHost } from './components/ToastHost';
import { LandingView } from './components/LandingView';
import { AuthView } from './components/AuthView';
import { EmailVerificationView } from './components/EmailVerificationView';
import { ProfileSetupView } from './components/ProfileSetupView';
import { AppShell } from './components/AppShell';
import { HomeWorkspace } from './components/HomeWorkspace';
import { ProfilePage } from './components/ProfilePage';
import { MemberProfilePage } from './components/MemberProfilePage';
import { FriendsPage } from './components/FriendsPage';
import { ReelsPage } from './components/ReelsPage';
import { MessengerPage } from './components/MessengerPage';
import { CallsPage } from './components/CallsPage';
import { SavedPostsPage } from './components/SavedPostsPage';
import { SettingsPage } from './components/SettingsPage';
import { AdminInfoPage } from './components/AdminInfoPage';
import { LegalSafetyPage } from './components/LegalSafetyPage';
import { BrandMark } from './components/BrandMark';
import { getAdminInfoConfig, listPublicProfiles } from './lib/profileService';
import { subscribeMediaSettings } from './lib/phase3Service';
import {
  subscribeActiveStories,
  subscribeConversations,
  subscribeFollowing,
  subscribeFriendRequests,
  subscribeNotifications,
  subscribePublicPosts,
  subscribeSavedPostIds,
  subscribeUserOwnPosts,
} from './lib/socialService';
import { parseStructuredError } from './lib/validation';
import {
  DEMO_POSTS,
  DEMO_PROFILES,
  DEMO_STORIES,
  getDemoConversations,
  readDemoModePreference,
  saveDemoModePreference,
} from './data/demoShowcase';
import {
  AdminInfoConfig,
  AppRoute,
  ConversationItem,
  DEFAULT_ADMIN_INFO,
  DEFAULT_MEDIA_SETTINGS,
  FollowEdge,
  FriendRequestItem,
  LegalTab,
  MediaSettingsConfig,
  NotificationItem,
  PostItem,
  StoryItem,
  UserProfile,
} from './types/connectly';

const VALID_ROUTES: AppRoute[] = [
  'home',
  'auth',
  'profile',
  'member',
  'reels',
  'friends',
  'messages',
  'calls',
  'saved',
  'settings',
  'admin-info',
  'legal',
];

function readHashRoute(): AppRoute {
  const hash = window.location.hash.replace(/^#\/?/, '').split('?')[0];
  if (VALID_ROUTES.includes(hash as AppRoute)) {
    return hash as AppRoute;
  }
  return 'home';
}

const ConnectlyApp: React.FC = () => {
  const {
    authReady,
    user,
    profile,
    profileLoading,
    profileError,
    needsVerification,
    needsProfileSetup,
    reloadProfileData,
    logout,
  } = useAuth();

  const [route, setRoute] = useState<AppRoute>(() => readHashRoute());
  const [legalTab, setLegalTab] = useState<LegalTab>('terms');
  const [adminInfo, setAdminInfo] = useState<AdminInfoConfig>(DEFAULT_ADMIN_INFO);
  const [mediaSettings, setMediaSettings] = useState<MediaSettingsConfig>(DEFAULT_MEDIA_SETTINGS);
  const [selectedMemberUid, setSelectedMemberUid] = useState<string | null>(null);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => readDemoModePreference());

  const handleToggleDemoMode = useCallback(() => {
    setDemoMode((prev) => {
      const next = !prev;
      saveDemoModePreference(next);
      return next;
    });
  }, []);

  // Real-time Firestore state (gated strictly on verified authenticated profile)
  const [publicPosts, setPublicPosts] = useState<PostItem[]>([]);
  const [ownPosts, setOwnPosts] = useState<PostItem[]>([]);
  const [postsLoading, setPostsLoading] = useState(true);
  const [postsError, setPostsError] = useState<string | null>(null);
  const [stories, setStories] = useState<StoryItem[]>([]);
  const [directory, setDirectory] = useState<UserProfile[]>([]);
  const [following, setFollowing] = useState<FollowEdge[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequestItem[]>([]);
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  const navigate = useCallback((nextRoute: AppRoute, nextLegalTab?: LegalTab) => {
    setRoute(nextRoute);
    if (nextLegalTab) setLegalTab(nextLegalTab);
    window.location.hash = `#/${nextRoute}`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenMember = useCallback(
    (uid: string) => {
      if (uid === profile?.uid) {
        navigate('profile');
        return;
      }
      setSelectedMemberUid(uid);
      navigate('member');
    },
    [profile?.uid, navigate],
  );

  const handleOpenConversation = useCallback(
    (convId: string) => {
      setActiveConvId(convId);
      navigate('messages');
    },
    [navigate],
  );

  useEffect(() => {
    const onHashChange = () => setRoute(readHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    let mounted = true;
    getAdminInfoConfig().then((data) => {
      if (mounted) setAdminInfo(data);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (user && route === 'auth') {
      navigate('home');
    }
  }, [user, route, navigate]);

  // Attach real-time Phase 2 Firestore listeners only when auth + profile ready
  const activeUid = user?.emailVerified && profile ? profile.uid : null;
  useEffect(() => {
    if (!activeUid) return;

    setPostsLoading(true);
    setPostsError(null);

    const unsubPublic = subscribePublicPosts(
      50,
      (items) => {
        setPublicPosts(items);
        setPostsLoading(false);
      },
      (err) => {
        setPostsError(parseStructuredError(err).message);
        setPostsLoading(false);
      },
    );

    const unsubOwn = subscribeUserOwnPosts(
      activeUid,
      (items) => setOwnPosts(items),
      () => {},
    );

    const unsubStories = subscribeActiveStories(setStories);
    const unsubFollowing = subscribeFollowing(activeUid, setFollowing);
    const unsubFriends = subscribeFriendRequests(activeUid, setFriendRequests);
    const unsubConvs = subscribeConversations(activeUid, setConversations);
    const unsubNotifs = subscribeNotifications(activeUid, setNotifications, () => {});
    const unsubSaved = subscribeSavedPostIds(activeUid, setSavedIds);
    const unsubMediaCfg = subscribeMediaSettings(setMediaSettings);

    listPublicProfiles(40)
      .then(setDirectory)
      .catch(() => {});

    return () => {
      unsubPublic();
      unsubOwn();
      unsubStories();
      unsubFollowing();
      unsubFriends();
      unsubConvs();
      unsubNotifs();
      unsubSaved();
      unsubMediaCfg();
    };
  }, [activeUid]);

  // Merge public posts and user's own private/followers posts without duplicates
  const allPosts = useMemo(() => {
    const map = new Map<string, PostItem>();
    publicPosts.forEach((p) => map.set(p.id, p));
    ownPosts.forEach((p) => map.set(p.id, p));
    if (demoMode) {
      DEMO_POSTS.forEach((p) => map.set(p.id, p));
    }
    return Array.from(map.values()).sort((a, b) => {
      const am = a.createdAt?.toMillis ? a.createdAt.toMillis() : Date.now();
      const bm = b.createdAt?.toMillis ? b.createdAt.toMillis() : Date.now();
      return bm - am;
    });
  }, [publicPosts, ownPosts, demoMode]);

  const mergedStories = useMemo(() => {
    if (!demoMode) return stories;
    const map = new Map<string, StoryItem>();
    stories.forEach((s) => map.set(s.id, s));
    DEMO_STORIES.forEach((s) => map.set(s.id, s));
    return Array.from(map.values()).sort((a, b) => {
      const am = a.createdAt?.toMillis ? a.createdAt.toMillis() : 0;
      const bm = b.createdAt?.toMillis ? b.createdAt.toMillis() : 0;
      return bm - am;
    });
  }, [stories, demoMode]);

  const mergedDirectory = useMemo(() => {
    if (!demoMode) return directory;
    const map = new Map<string, UserProfile>();
    directory.forEach((u) => map.set(u.uid, u));
    DEMO_PROFILES.forEach((u) => map.set(u.uid, u));
    return Array.from(map.values());
  }, [directory, demoMode]);

  const mergedConversations = useMemo(() => {
    if (!demoMode || !profile) return conversations;
    const demoConvs = getDemoConversations(
      profile.uid,
      profile.displayName,
      profile.username,
      profile.photoURL,
    );
    const map = new Map<string, ConversationItem>();
    conversations.forEach((c) => map.set(c.id, c));
    demoConvs.forEach((c) => map.set(c.id, c));
    return Array.from(map.values()).sort((a, b) => {
      const am = a.lastMessageAt?.toMillis ? a.lastMessageAt.toMillis() : 0;
      const bm = b.lastMessageAt?.toMillis ? b.lastMessageAt.toMillis() : 0;
      return bm - am;
    });
  }, [conversations, demoMode, profile]);

  const pendingFriendCount = useMemo(
    () =>
      friendRequests.filter((r) => r.toUid === profile?.uid && r.status === 'pending').length,
    [friendRequests, profile?.uid],
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-4">
        <BrandMark size="lg" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading CONNECTLY...</p>
      </div>
    );
  }

  if (!user) {
    if (route === 'auth') return <AuthView onNavigate={navigate} />;
    if (route === 'admin-info') {
      return (
        <AdminInfoPage
          adminInfo={adminInfo}
          onAdminInfoUpdated={setAdminInfo}
          onNavigate={navigate}
          standalone
        />
      );
    }
    if (route === 'legal') {
      return (
        <LegalSafetyPage
          activeTab={legalTab}
          onChangeTab={setLegalTab}
          onNavigate={navigate}
          standalone
        />
      );
    }
    return <LandingView adminInfo={adminInfo} onNavigate={navigate} />;
  }

  if (needsVerification) return <EmailVerificationView />;

  if (profileLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col items-center justify-center gap-4">
        <BrandMark size="lg" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Loading your CONNECTLY profile...
        </p>
      </div>
    );
  }

  if (profileError) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
            Could not load profile
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 break-words">{profileError}</p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void reloadProfileData()}
              className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (needsProfileSetup) return <ProfileSetupView />;

  return (
    <AppShell
      route={route}
      onNavigate={navigate}
      onOpenMember={handleOpenMember}
      onOpenConversation={handleOpenConversation}
      notifications={notifications}
      conversations={mergedConversations}
      directory={mergedDirectory}
      posts={allPosts}
      pendingFriendCount={pendingFriendCount}
    >
      {route === 'home' && (
        <HomeWorkspace
          adminInfo={adminInfo}
          posts={allPosts}
          postsLoading={postsLoading}
          postsError={postsError}
          stories={mergedStories}
          directory={mergedDirectory}
          following={following}
          friendRequests={friendRequests}
          savedIds={savedIds}
          mediaSettings={mediaSettings}
          demoMode={demoMode}
          onToggleDemoMode={handleToggleDemoMode}
          onNavigate={navigate}
          onOpenMember={handleOpenMember}
          onOpenConversation={handleOpenConversation}
        />
      )}
      {route === 'reels' && (
        <ReelsPage
          posts={allPosts}
          savedIds={savedIds}
          directory={mergedDirectory}
          mediaSettings={mediaSettings}
          onOpenAuthor={handleOpenMember}
        />
      )}
      {route === 'friends' && (
        <FriendsPage
          directory={mergedDirectory}
          following={following}
          friendRequests={friendRequests}
          onOpenMember={handleOpenMember}
          onOpenConversation={handleOpenConversation}
        />
      )}
      {route === 'messages' && (
        <MessengerPage
          conversations={mergedConversations}
          directory={mergedDirectory}
          initialConversationId={activeConvId}
          onSelectMember={handleOpenMember}
          onOpenCalls={() => navigate('calls')}
        />
      )}
      {route === 'calls' && (
        <CallsPage demoMode={demoMode} onOpenMember={handleOpenMember} />
      )}
      {route === 'saved' && (
        <SavedPostsPage
          posts={allPosts}
          savedIds={savedIds}
          onOpenAuthor={handleOpenMember}
        />
      )}
      {route === 'member' && selectedMemberUid && (
        <MemberProfilePage
          memberUid={selectedMemberUid}
          following={following}
          friendRequests={friendRequests}
          savedIds={savedIds}
          onBack={() => navigate('home')}
          onOpenMember={handleOpenMember}
          onOpenConversation={handleOpenConversation}
          onOpenCalls={() => navigate('calls')}
        />
      )}
      {route === 'profile' && (
        <ProfilePage
          onNavigate={navigate}
          posts={ownPosts}
          savedIds={savedIds}
          directory={directory}
          mediaSettings={mediaSettings}
          onOpenAuthor={handleOpenMember}
        />
      )}
      {route === 'settings' && <SettingsPage />}
      {route === 'admin-info' && (
        <AdminInfoPage
          adminInfo={adminInfo}
          onAdminInfoUpdated={setAdminInfo}
          mediaSettings={mediaSettings}
          onMediaSettingsUpdated={setMediaSettings}
          onNavigate={navigate}
        />
      )}
      {route === 'legal' && (
        <LegalSafetyPage
          activeTab={legalTab}
          onChangeTab={setLegalTab}
          onNavigate={navigate}
        />
      )}
    </AppShell>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AuthProvider>
          <ConnectlyApp />
          <ToastHost />
        </AuthProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
