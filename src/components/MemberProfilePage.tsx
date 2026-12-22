import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Briefcase,
  Calendar,
  ExternalLink,
  Film,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Video,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { PostCard } from './PostCard';
import { useAuth } from '../contexts/AuthContext';
import { blockUser, isCallingProviderConfigured } from '../lib/phase3Service';
import { getUserProfile } from '../lib/profileService';
import {
  listPostsByAuthor,
  removeFriendConnection,
  respondFriendRequest,
  sendFriendRequest,
  startOrOpenConversation,
  toggleFollowUser,
} from '../lib/socialService';
import { formatRelativeDate, parseStructuredError } from '../lib/validation';
import { DEMO_POSTS, DEMO_PROFILES, isDemoId } from '../data/demoShowcase';
import {
  FollowEdge,
  FriendRequestItem,
  PROFILE_ACCENT_PRESETS,
  PostItem,
  RELATIONSHIP_OPTIONS,
  UserProfile,
} from '../types/connectly';

interface MemberProfilePageProps {
  memberUid: string;
  following: FollowEdge[];
  friendRequests: FriendRequestItem[];
  savedIds: Set<string>;
  onBack: () => void;
  onOpenMember: (uid: string) => void;
  onOpenConversation: (conversationId: string) => void;
  onOpenCalls?: () => void;
}

type MemberTab = 'posts' | 'about' | 'photos' | 'videos' | 'reels';

export const MemberProfilePage: React.FC<MemberProfilePageProps> = ({
  memberUid,
  following,
  friendRequests,
  savedIds,
  onBack,
  onOpenMember,
  onOpenConversation,
  onOpenCalls,
}) => {
  const { profile, notify } = useAuth();
  const [member, setMember] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [tab, setTab] = useState<MemberTab>('posts');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    if (isDemoId(memberUid)) {
      const demoProf = DEMO_PROFILES.find((p) => p.uid === memberUid) || null;
      const demoList = DEMO_POSTS.filter((p) => p.authorId === memberUid);
      setMember(demoProf);
      setPosts(demoList);
      setLoading(false);
      return;
    }
    Promise.all([
      getUserProfile(memberUid),
      listPostsByAuthor(memberUid, memberUid !== profile?.uid),
    ])
      .then(([prof, list]) => {
        if (!active) return;
        setMember(prof);
        setPosts(list);
      })
      .catch((err) => {
        if (active) notify(parseStructuredError(err).message, 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [memberUid, profile?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const photoItems = useMemo(
    () =>
      posts.flatMap((p) =>
        p.mediaUrls
          .map((url, idx) => ({ url, type: p.mediaTypes[idx], postId: p.id }))
          .filter((m) => m.type === 'image'),
      ),
    [posts],
  );
  const videoPosts = useMemo(
    () => posts.filter((p) => p.mediaTypes.includes('video') && !p.isReel),
    [posts],
  );
  const reelPosts = useMemo(() => posts.filter((p) => p.isReel), [posts]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-56 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-32 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (!member) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-3">
        <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
          Profile unavailable or private
        </p>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm"
        >
          Go back
        </button>
      </div>
    );
  }

  const isMe = profile?.uid === member.uid;
  const isFollowing = following.some((f) => f.uid === member.uid);
  const fr = friendRequests.find(
    (r) =>
      (r.fromUid === profile?.uid && r.toUid === member.uid) ||
      (r.toUid === profile?.uid && r.fromUid === member.uid),
  );
  const accent =
    PROFILE_ACCENT_PRESETS.find((p) => p.id === (member.accentPreset || 'sky')) ||
    PROFILE_ACCENT_PRESETS[0];
  // Strictly read only the published public subset from /users/{uid}; never query private docs.
  const pubSummary = member.publicDetailsSummary || {};

  const isDemoMember = isDemoId(member.uid);

  const handleFollow = async () => {
    if (!profile) return;
    if (isDemoMember) {
      notify('Showtime Demo account — toggle Demo Mode off on Home to hide demo creators.', 'info');
      return;
    }
    setBusy(true);
    try {
      await toggleFollowUser(profile, member, isFollowing);
      const fresh = await getUserProfile(member.uid);
      if (fresh) setMember(fresh);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMessage = async () => {
    if (!profile) return;
    if (isDemoMember) {
      const convId =
        member.uid === 'demo_user_nadia'
          ? 'demo_conv_nadia'
          : member.uid === 'demo_user_farhana'
          ? 'demo_conv_farhana'
          : 'demo_conv_rafi';
      onOpenConversation(convId);
      return;
    }
    setBusy(true);
    try {
      const convId = await startOrOpenConversation(profile, member);
      onOpenConversation(convId);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const hasAnyAbout = Boolean(
    pubSummary.pronouns ||
      pubSummary.city ||
      pubSummary.country ||
      pubSummary.workplaces?.length ||
      pubSummary.education?.length ||
      pubSummary.currentCity ||
      pubSummary.hometown ||
      pubSummary.placesLived?.length ||
      pubSummary.hobbies?.length ||
      pubSummary.interests?.length ||
      pubSummary.favoriteSports?.length ||
      pubSummary.relationshipStatus,
  );

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back
      </button>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className={`h-36 sm:h-44 w-full bg-gradient-to-r ${accent.bannerGradient}`}>
          {member.coverURL && (
            <img
              src={member.coverURL}
              alt=""
              referrerPolicy="no-referrer"
              style={{ objectPosition: member.coverPosition || '50% 50%' }}
              className="h-full w-full object-cover"
            />
          )}
        </div>

        <div className="px-5 sm:px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 mb-4">
            <div className="rounded-2xl ring-4 ring-white dark:ring-slate-900 bg-white dark:bg-slate-900 w-fit">
              <Avatar src={member.photoURL} name={member.displayName} size="xl" className="rounded-2xl" />
            </div>

            {!isMe && profile && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleFollow()}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isFollowing
                      ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                      : 'bg-sky-600 hover:bg-sky-700 text-white'
                  }`}
                >
                  {isFollowing ? <UserCheck className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                  {isFollowing ? 'Following' : 'Follow'}
                </button>

                {!isDemoMember &&
                  (!fr ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void sendFriendRequest(profile, member).then(() =>
                          notify('Friend request sent.', 'success'),
                        )
                      }
                      className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Add friend
                    </button>
                  ) : fr.status === 'pending' && fr.toUid === profile.uid ? (
                    <button
                      type="button"
                      onClick={() =>
                        void respondFriendRequest(fr, profile, 'accepted').then(() =>
                          notify('Friend request accepted.', 'success'),
                        )
                      }
                      className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
                    >
                      Accept friend
                    </button>
                  ) : fr.status === 'accepted' ? (
                    <button
                      type="button"
                      onClick={() =>
                        void removeFriendConnection(fr.id).then(() => notify('Unfriended.', 'info'))
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
                    >
                      <UserMinus className="h-4 w-4" />
                      Friends
                    </button>
                  ) : (
                    <span className="px-3 py-2 text-xs text-slate-500">Request pending</span>
                  ))}

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleMessage()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <MessageCircle className="h-4 w-4" />
                  Message
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isCallingProviderConfigured()) {
                      notify('Calls are not configured yet. Opening call setup & privacy controls.', 'info');
                      onOpenCalls?.();
                      return;
                    }
                    onOpenCalls?.();
                  }}
                  title="Voice call"
                  aria-label="Start voice call"
                  className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Phone className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!isCallingProviderConfigured()) {
                      notify('Calls are not configured yet. Opening call setup & privacy controls.', 'info');
                      onOpenCalls?.();
                      return;
                    }
                    onOpenCalls?.();
                  }}
                  title="Video call"
                  aria-label="Start video call"
                  className="p-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Video className="h-4 w-4" />
                </button>

                {!isDemoMember && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void blockUser(profile.uid, member)
                        .then(() => notify(`Blocked @${member.username}.`, 'info'))
                        .catch((err) => notify(parseStructuredError(err).message, 'error'))
                    }
                    title="Block user"
                    aria-label={`Block ${member.displayName}`}
                    className="p-2 rounded-xl border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Ban className="h-4 w-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                {member.displayName}
              </h1>
              {isDemoMember && (
                <span className="rounded-md bg-sky-100 dark:bg-sky-950/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                  Demo Profile
                </span>
              )}
              {pubSummary.pronouns && (
                <span className="text-xs text-slate-500">({pubSummary.pronouns})</span>
              )}
              {member.isVerified && (
                <ShieldCheck className={`h-5 w-5 ${accent.badgeClass}`} aria-label="Verified" />
              )}
            </div>
            <p className="text-sm font-mono text-slate-500 dark:text-slate-400">@{member.username}</p>
            {member.bio && (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                {member.bio}
              </p>
            )}
            <div className="flex flex-wrap gap-4 pt-2 text-xs text-slate-500 dark:text-slate-400">
              {(member.locationPublic || pubSummary.city || pubSummary.country) && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {member.locationPublic || [pubSummary.city, pubSummary.country].filter(Boolean).join(', ')}
                </span>
              )}
              {member.website && (
                <a
                  href={member.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {member.website.replace(/^https?:\/\//, '')}
                </a>
              )}
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" />
                Joined {formatRelativeDate(member.createdAt?.toDate ? member.createdAt.toDate() : null)}
              </span>
            </div>

            <div className="flex gap-6 pt-4 mt-3 border-t border-slate-100 dark:border-slate-800 text-sm">
              <div>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {member.postsCount}
                </span>{' '}
                <span className="text-slate-500">Posts</span>
              </div>
              <div>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {member.followersCount}
                </span>{' '}
                <span className="text-slate-500">Followers</span>
              </div>
              <div>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {member.followingCount}
                </span>{' '}
                <span className="text-slate-500">Following</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 min-w-max">
          {(
            [
              ['posts', 'Posts'],
              ['about', 'About'],
              ['photos', `Photos (${photoItems.length})`],
              ['videos', `Videos (${videoPosts.length})`],
              ['reels', `Reels (${reelPosts.length})`],
            ] as [MemberTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                tab === id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'posts' && (
        <div className="space-y-4">
          {posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No public posts shared yet.
            </div>
          ) : (
            posts.map((post) => (
              <PostCard key={post.id} post={post} isSaved={savedIds.has(post.id)} onOpenAuthor={onOpenMember} />
            ))
          )}
        </div>
      )}

      {tab === 'about' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          {!hasAnyAbout ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-6">
              This member has not shared any public profile details.
            </p>
          ) : (
            <>
              {(pubSummary.workplaces?.length || pubSummary.education?.length) && (
                <div className="space-y-2.5">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Briefcase className="h-4 w-4 text-sky-500" /> Work & Education
                  </h3>
                  {pubSummary.workplaces?.map((w, i) => (
                    <p key={`w-${i}`} className="text-sm text-slate-700 dark:text-slate-300">
                      {w.title}{w.company ? ` at ${w.company}` : ''} {w.period ? `(${w.period})` : ''}
                    </p>
                  ))}
                  {pubSummary.education?.map((e, i) => (
                    <p key={`e-${i}`} className="text-sm text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5">
                      <GraduationCap className="h-4 w-4 text-slate-400" />
                      {e.school}{e.degree ? ` — ${e.degree}` : ''}
                    </p>
                  ))}
                </div>
              )}
              {(pubSummary.currentCity || pubSummary.hometown || pubSummary.placesLived?.length) && (
                <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-sky-500" /> Places
                  </h3>
                  {pubSummary.currentCity && <p className="text-sm">Lives in <span className="font-medium">{pubSummary.currentCity}</span></p>}
                  {pubSummary.hometown && <p className="text-sm">From <span className="font-medium">{pubSummary.hometown}</span></p>}
                  {pubSummary.placesLived?.length ? (
                    <p className="text-xs text-slate-500">Other places: {pubSummary.placesLived.join(', ')}</p>
                  ) : null}
                </div>
              )}
              {(pubSummary.hobbies?.length || pubSummary.interests?.length || pubSummary.favoriteSports?.length) && (
                <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-sky-500" /> Interests & Hobbies
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      ...(pubSummary.hobbies || []),
                      ...(pubSummary.interests || []),
                      ...(pubSummary.favoriteSports || []),
                    ].map((tag, i) => (
                      <span key={`${tag}_${i}`} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {pubSummary.relationshipStatus && (
                <div className="border-t border-slate-100 dark:border-slate-800 pt-3 text-sm inline-flex items-center gap-2">
                  <Heart className="h-4 w-4 text-sky-500" />
                  <span>
                    {RELATIONSHIP_OPTIONS.find((o) => o.id === pubSummary.relationshipStatus)?.label}
                  </span>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'photos' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {photoItems.length === 0 ? (
            <div className="text-center py-8 space-y-1">
              <ImageIcon className="h-7 w-7 mx-auto text-slate-400" />
              <p className="text-sm text-slate-500">No public photos shared yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {photoItems.map((img, i) => (
                <div key={`${img.postId}_${i}`} className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                  <img src={img.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'videos' && (
        <div className="space-y-4">
          {videoPosts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <Video className="h-7 w-7 mx-auto text-slate-400 mb-1" />
              <p className="text-sm text-slate-500">No public videos shared yet.</p>
            </div>
          ) : (
            videoPosts.map((post) => (
              <PostCard key={post.id} post={post} isSaved={savedIds.has(post.id)} onOpenAuthor={onOpenMember} />
            ))
          )}
        </div>
      )}

      {tab === 'reels' && (
        <div className="space-y-4">
          {reelPosts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <Film className="h-7 w-7 mx-auto text-slate-400 mb-1" />
              <p className="text-sm text-slate-500">No public Reels shared yet.</p>
            </div>
          ) : (
            reelPosts.map((post) => (
              <PostCard key={post.id} post={post} isSaved={savedIds.has(post.id)} onOpenAuthor={onOpenMember} />
            ))
          )}
        </div>
      )}
    </div>
  );
};
