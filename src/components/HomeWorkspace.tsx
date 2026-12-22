import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Film,
  ShieldCheck,
  UserPlus,
  X,
  AlertCircle,
  Sparkles,
  EyeOff,
  Eye,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { StoriesBar } from './StoriesBar';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';
import { useAuth } from '../contexts/AuthContext';
import {
  respondFriendRequest,
  sendFriendRequest,
  toggleFollowUser,
} from '../lib/socialService';
import { parseStructuredError } from '../lib/validation';
import { isDemoId } from '../data/demoShowcase';
import {
  AdminInfoConfig,
  AppRoute,
  DEFAULT_MEDIA_SETTINGS,
  FollowEdge,
  FriendRequestItem,
  LegalTab,
  MediaSettingsConfig,
  PostItem,
  StoryItem,
  UserProfile,
} from '../types/connectly';

interface HomeWorkspaceProps {
  adminInfo: AdminInfoConfig;
  posts: PostItem[];
  postsLoading: boolean;
  postsError: string | null;
  stories: StoryItem[];
  directory: UserProfile[];
  following: FollowEdge[];
  friendRequests: FriendRequestItem[];
  savedIds: Set<string>;
  mediaSettings?: MediaSettingsConfig;
  demoMode?: boolean;
  onToggleDemoMode?: () => void;
  onNavigate: (route: AppRoute, legalTab?: LegalTab) => void;
  onOpenMember: (uid: string) => void;
  onOpenConversation: (conversationId: string) => void;
}

type FeedTab = 'all' | 'following' | 'saved';

export const HomeWorkspace: React.FC<HomeWorkspaceProps> = ({
  adminInfo,
  posts,
  postsLoading,
  postsError,
  stories,
  directory,
  following,
  friendRequests,
  savedIds,
  mediaSettings = DEFAULT_MEDIA_SETTINGS,
  demoMode = false,
  onToggleDemoMode,
  onNavigate,
  onOpenMember,
}) => {
  const { profile, notify } = useAuth();
  const [feedTab, setFeedTab] = useState<FeedTab>('all');
  const [activeHashtag, setActiveHashtag] = useState<string | null>(null);
  const [hiddenPostIds, setHiddenPostIds] = useState<Set<string>>(new Set());
  const [visibleLimit, setVisibleLimit] = useState(15);
  const [busyId, setBusyId] = useState<string | null>(null);

  const followingIds = useMemo(() => new Set(following.map((f) => f.uid)), [following]);
  const friendIds = useMemo(() => {
    const set = new Set<string>();
    friendRequests.forEach((r) => {
      if (r.status === 'accepted') {
        set.add(r.fromUid === profile?.uid ? r.toUid : r.fromUid);
      }
    });
    return set;
  }, [friendRequests, profile?.uid]);

  const incomingRequests = friendRequests.filter(
    (r) => r.toUid === profile?.uid && r.status === 'pending',
  );

  const filteredPosts = useMemo(() => {
    let list = posts.filter((p) => !hiddenPostIds.has(p.id));
    if (feedTab === 'following') {
      list = list.filter(
        (p) =>
          p.authorId === profile?.uid ||
          followingIds.has(p.authorId) ||
          friendIds.has(p.authorId),
      );
    } else if (feedTab === 'saved') {
      list = list.filter((p) => savedIds.has(p.id));
    }
    if (activeHashtag) {
      list = list.filter((p) => p.hashtags.includes(activeHashtag));
    }
    return list;
  }, [posts, hiddenPostIds, feedTab, activeHashtag, profile?.uid, followingIds, friendIds, savedIds]);

  const reelsPreview = useMemo(
    () => posts.filter((p) => p.isReel || p.mediaTypes.includes('video')).slice(0, 3),
    [posts],
  );

  const suggestions = useMemo(
    () =>
      directory
        .filter((m) => m.uid !== profile?.uid && !followingIds.has(m.uid))
        .slice(0, 5),
    [directory, profile?.uid, followingIds],
  );

  const handleFollow = async (target: UserProfile) => {
    if (!profile) return;
    if (isDemoId(target.uid)) {
      notify('Showtime Demo account — toggle Demo Mode off above to hide demo profiles.', 'info');
      return;
    }
    setBusyId(`follow_${target.uid}`);
    try {
      await toggleFollowUser(profile, target, false);
      notify(`Following @${target.username}.`, 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddFriend = async (target: UserProfile) => {
    if (!profile) return;
    if (isDemoId(target.uid)) {
      notify('Demo profiles are for Showtime showcase only and cannot accept real friend requests.', 'info');
      return;
    }
    setBusyId(`fr_${target.uid}`);
    try {
      await sendFriendRequest(profile, target);
      notify(`Friend request sent to ${target.displayName}.`, 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (req: FriendRequestItem, decision: 'accepted' | 'declined') => {
    if (!profile) return;
    setBusyId(`req_${req.id}`);
    try {
      await respondFriendRequest(req, profile, decision);
      notify(decision === 'accepted' ? 'Friend request accepted.' : 'Request declined.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto grid xl:grid-cols-12 gap-6 items-start">
      {/* Center Social Feed Column */}
      <div className="xl:col-span-8 max-w-[680px] w-full mx-auto space-y-5">
        {/* Showtime Demo Showcase Toggle */}
        {onToggleDemoMode && (
          <div className="rounded-2xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/75 dark:bg-sky-950/30 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {demoMode ? 'Showtime Demo Mode is On' : 'Showtime Demo Mode is Off'}
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {demoMode
                    ? 'Family-friendly sample posts, Reels, chats & call logs are labeled Demo.'
                    : 'Showing only real live Firestore data.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleDemoMode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-900 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-950 transition-colors shrink-0"
            >
              {demoMode ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {demoMode ? 'Hide Demo' : 'Show Demo'}
            </button>
          </div>
        )}

        {/* Stories Carousel */}
        <StoriesBar stories={stories} onOpenAuthor={onOpenMember} />

        {/* Create Post Composer */}
        <PostComposer directory={directory} mediaSettings={mediaSettings} />

        {/* Reels Shortcut Strip */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
              <Film className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                Reels & Short Videos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {reelsPreview.length > 0
                  ? `${reelsPreview.length} video${reelsPreview.length === 1 ? '' : 's'} ready to watch`
                  : 'Upload short MP4 or WebM videos'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('reels')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors"
          >
            Open Reels
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Feed Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-800/80">
            {(
              [
                ['all', 'All Posts'],
                ['following', 'Following & Friends'],
                ['saved', 'Saved'],
              ] as [FeedTab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setFeedTab(id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  feedTab === id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeHashtag && (
            <button
              type="button"
              onClick={() => setActiveHashtag(null)}
              className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
            >
              <span>Filter: #{activeHashtag}</span>
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Real-time Feed */}
        {postsLoading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-44 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : postsError ? (
          <div className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-5 flex items-start gap-3 text-sm text-rose-700 dark:text-rose-300">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Unable to load feed</p>
              <p className="text-xs mt-1">{postsError}</p>
            </div>
          </div>
        ) : filteredPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {feedTab === 'following'
                ? 'No posts from friends or followed accounts yet'
                : feedTab === 'saved'
                ? 'You have no saved posts yet'
                : activeHashtag
                ? `No posts found with #${activeHashtag}`
                : 'No posts in the feed yet'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {feedTab === 'following'
                ? 'Follow members or accept friend requests to populate this feed.'
                : 'Share the first post above to start the live CONNECTLY conversation.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPosts.slice(0, visibleLimit).map((post) => (
              <PostCard
                key={post.id}
                post={post}
                isSaved={savedIds.has(post.id)}
                onOpenAuthor={onOpenMember}
                onHashtagClick={(tag) => setActiveHashtag(tag)}
                onHide={(id) => {
                  setHiddenPostIds((prev) => new Set(prev).add(id));
                  notify('Post hidden from your feed view.', 'info');
                }}
              />
            ))}

            {filteredPosts.length > visibleLimit && (
              <button
                type="button"
                onClick={() => setVisibleLimit((v) => v + 15)}
                className="w-full py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Load more posts
              </button>
            )}
          </div>
        )}
      </div>

      {/* Desktop Right Sidebar */}
      <aside className="hidden xl:block xl:col-span-4 space-y-5 sticky top-20">
        {/* Incoming Friend Requests */}
        {incomingRequests.length > 0 && (
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
                Friend Requests
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('friends')}
                className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                See all
              </button>
            </div>
            <div className="space-y-3">
              {incomingRequests.slice(0, 3).map((req) => (
                <div key={req.id} className="flex items-center gap-3">
                  <Avatar src={req.fromPhotoURL} name={req.fromName} size="md" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {req.fromName}
                    </p>
                    <div className="flex gap-1.5 mt-1.5">
                      <button
                        type="button"
                        disabled={busyId === `req_${req.id}`}
                        onClick={() => void handleRespond(req, 'accepted')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-medium"
                      >
                        <Check className="h-3 w-3" />
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `req_${req.id}`}
                        onClick={() => void handleRespond(req, 'declined')}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* People You May Know */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-sm text-slate-900 dark:text-white">
              People to Connect With
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('friends')}
              className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
            >
              Browse
            </button>
          </div>
          {suggestions.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No new public members right now.
            </p>
          ) : (
            <div className="space-y-3.5">
              {suggestions.map((member) => (
                <div key={member.uid} className="flex items-center gap-3">
                  <button type="button" onClick={() => onOpenMember(member.uid)}>
                    <Avatar src={member.photoURL} name={member.displayName} size="sm" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenMember(member.uid)}
                      className="text-sm font-medium text-slate-900 dark:text-white hover:underline truncate flex items-center gap-1.5"
                    >
                      <span className="truncate">{member.displayName}</span>
                      {isDemoId(member.uid) && (
                        <span className="shrink-0 rounded bg-sky-100 dark:bg-sky-950/70 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                          Demo
                        </span>
                      )}
                    </button>
                    <p className="text-xs font-mono text-slate-500 truncate">@{member.username}</p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === `follow_${member.uid}`}
                      onClick={() => void handleFollow(member)}
                      title="Follow"
                      className="px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
                    >
                      Follow
                    </button>
                    <button
                      type="button"
                      disabled={busyId === `fr_${member.uid}`}
                      onClick={() => void handleAddFriend(member)}
                      title="Add friend"
                      aria-label={`Add ${member.displayName} as friend`}
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Founder / Admin Info Quick Link */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">
            <ShieldCheck className="h-4 w-4" />
            Platform Creator
          </div>
          <p className="font-display font-semibold text-base text-slate-900 dark:text-white">
            {adminInfo.fullName}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {adminInfo.roleTitle} · {adminInfo.country}
          </p>
          <button
            type="button"
            onClick={() => onNavigate('admin-info')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline pt-1"
          >
            Open Admin Information
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </section>
      </aside>
    </div>
  );
};
