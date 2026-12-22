import React, { useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  Calendar,
  ExternalLink,
  Eye,
  Film,
  Globe,
  GraduationCap,
  Heart,
  Image as ImageIcon,
  Lock,
  MapPin,
  Settings,
  ShieldCheck,
  Sparkles,
  User,
  Users,
  Video,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { getUserProfileDetails } from '../lib/profileService';
import { formatRelativeDate } from '../lib/validation';
import {
  AppRoute,
  DEFAULT_MEDIA_SETTINGS,
  LegalTab,
  MediaSettingsConfig,
  PROFILE_ACCENT_PRESETS,
  PostItem,
  ProfileFieldVisibility,
  RELATIONSHIP_OPTIONS,
  UserProfile,
  UserProfileDetails,
} from '../types/connectly';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';

interface ProfilePageProps {
  onNavigate: (route: AppRoute, legalTab?: LegalTab) => void;
  posts: PostItem[];
  savedIds: Set<string>;
  directory?: UserProfile[];
  mediaSettings?: MediaSettingsConfig;
  onOpenAuthor: (uid: string) => void;
}

type ProfileTab = 'posts' | 'about' | 'photos' | 'videos' | 'reels' | 'privacy' | 'account';

const VisBadge: React.FC<{ vis: ProfileFieldVisibility }> = ({ vis }) => {
  const Icon = vis === 'public' ? Globe : vis === 'followers' ? Users : Lock;
  const label = vis === 'public' ? 'Public' : vis === 'followers' ? 'Followers' : 'Only Me';
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400">
      <Icon className="h-2.5 w-2.5" />
      {label}
    </span>
  );
};

export const ProfilePage: React.FC<ProfilePageProps> = ({
  onNavigate,
  posts,
  savedIds,
  directory = [],
  mediaSettings = DEFAULT_MEDIA_SETTINGS,
  onOpenAuthor,
}) => {
  const { profile, privateInfo, user } = useAuth();
  const [tab, setTab] = useState<ProfileTab>('posts');
  const [details, setDetails] = useState<UserProfileDetails | null>(null);
  const [viewAsPublic, setViewAsPublic] = useState(false);

  useEffect(() => {
    if (!profile?.uid) return;
    let active = true;
    getUserProfileDetails(profile.uid).then((d) => {
      if (active) setDetails(d);
    });
    return () => {
      active = false;
    };
  }, [profile?.uid, profile?.updatedAt]);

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

  if (!profile) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Your profile record is not loaded yet.
        </p>
      </div>
    );
  }

  const accent =
    PROFILE_ACCENT_PRESETS.find((p) => p.id === (profile.accentPreset || 'sky')) ||
    PROFILE_ACCENT_PRESETS[0];

  const joinedDate = profile.createdAt?.toDate ? profile.createdAt.toDate() : null;
  const pubSummary = profile.publicDetailsSummary || {};
  const vis = details?.fieldVisibility;

  const canShow = (fieldVis?: ProfileFieldVisibility, hasPublicValue = false) => {
    if (viewAsPublic) return hasPublicValue;
    return true;
  };

  return (
    <div className="space-y-6">
      {viewAsPublic && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/40 px-4 py-2.5 text-xs text-sky-900 dark:text-sky-100">
          <span className="inline-flex items-center gap-2 font-medium">
            <Eye className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            Viewing your profile as a public visitor (private & followers-only fields hidden)
          </span>
          <button
            type="button"
            onClick={() => setViewAsPublic(false)}
            className="font-semibold text-sky-700 dark:text-sky-300 hover:underline"
          >
            Exit preview
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* Cover */}
        <div className={`h-36 sm:h-48 w-full bg-gradient-to-r ${accent.bannerGradient} relative`}>
          {profile.coverURL && (
            <img
              src={profile.coverURL}
              alt=""
              referrerPolicy="no-referrer"
              style={{ objectPosition: profile.coverPosition || '50% 50%' }}
              className="h-full w-full object-cover"
            />
          )}
        </div>

        <div className="px-5 sm:px-6 pb-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-14 mb-5 relative">
            <div
              className={`h-24 w-24 sm:h-28 sm:w-28 rounded-2xl ring-4 ring-white dark:ring-slate-900 bg-slate-950 overflow-hidden flex items-center justify-center shrink-0`}
            >
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  style={{ objectPosition: profile.photoPosition || '50% 50%' }}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="font-display font-bold text-3xl text-sky-400">
                  {profile.displayName.charAt(0).toUpperCase()}
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 self-start sm:self-end">
              <button
                type="button"
                onClick={() => setViewAsPublic((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                <Eye className="h-3.5 w-3.5" />
                {viewAsPublic ? 'Exit public view' : 'View as public'}
              </button>
              {!viewAsPublic && (
                <button
                  type="button"
                  onClick={() => onNavigate('settings')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  <Settings className="h-3.5 w-3.5" />
                  Edit Profile
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                {profile.displayName}
              </h1>
              {pubSummary.pronouns && (
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  ({pubSummary.pronouns})
                </span>
              )}
              {profile.isVerified && (
                <span className={`inline-flex items-center gap-1 text-xs font-medium ${accent.badgeClass}`}>
                  <ShieldCheck className="h-4 w-4" />
                  Verified
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <span className="font-mono">@{profile.username}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {profile.isPrivate ? (
                  <>
                    <Lock className="h-3.5 w-3.5" />
                    Private
                  </>
                ) : (
                  <>
                    <Globe className="h-3.5 w-3.5" />
                    Public
                  </>
                )}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{profile.role}</span>
            </div>

            {profile.bio ? (
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed max-w-2xl pt-2">
                {profile.bio}
              </p>
            ) : (
              <p className="text-sm text-slate-400 italic pt-2">
                No bio yet. Add one in Settings so members know what you care about.
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 text-xs text-slate-500 dark:text-slate-400">
              {(profile.locationPublic || pubSummary.city || pubSummary.country) && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {profile.locationPublic || [pubSummary.city, pubSummary.country].filter(Boolean).join(', ')}
                </span>
              )}
              {pubSummary.workplaces?.[0] && (
                <span className="inline-flex items-center gap-1.5">
                  <Briefcase className="h-3.5 w-3.5" />
                  {pubSummary.workplaces[0].title}
                  {pubSummary.workplaces[0].company ? ` at ${pubSummary.workplaces[0].company}` : ''}
                </span>
              )}
              {profile.website && (
                <a
                  href={profile.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sky-600 dark:text-sky-400 hover:underline"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  {profile.website.replace(/^https?:\/\//, '')}
                </a>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                Joined {formatRelativeDate(joinedDate)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-4 border-t border-slate-100 dark:border-slate-800 mt-4 text-sm">
              <div>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {profile.postsCount}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">Posts</span>
              </div>
              <div>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {profile.followersCount}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">Followers</span>
              </div>
              <div>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {profile.followingCount}
                </span>{' '}
                <span className="text-slate-500 dark:text-slate-400">Following</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Tabs */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 min-w-max">
          {(
            [
              ['posts', 'Posts'],
              ['about', 'About'],
              ['photos', `Photos (${photoItems.length})`],
              ['videos', `Videos (${videoPosts.length})`],
              ['reels', `Reels (${reelPosts.length})`],
              ...(!viewAsPublic
                ? ([
                    ['privacy', 'Privacy'],
                    ['account', 'Private Record'],
                  ] as [ProfileTab, string][])
                : []),
            ] as [ProfileTab, string][]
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
          {!viewAsPublic && (
            <PostComposer
              directory={directory}
              mediaSettings={mediaSettings}
              placeholder={`Share an update with your network, ${profile.displayName.split(' ')[0]}...`}
            />
          )}

          {posts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-1">
                No posts yet
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Publish your first text, photo, or video update above to appear on your profile and the feed.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {posts
                .filter((p) => !viewAsPublic || p.visibility === 'public')
                .map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    isSaved={savedIds.has(post.id)}
                    onOpenAuthor={onOpenAuthor}
                  />
                ))}
            </div>
          )}
        </div>
      )}

      {tab === 'about' && (
        <div className="grid gap-4">
          {/* Work & Education */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-sky-500" />
              Work & Education
            </h2>
            {canShow(vis?.workplaces, Boolean(pubSummary.workplaces?.length)) &&
              (viewAsPublic ? pubSummary.workplaces : details?.workplaces)?.map((w, i) => (
                <div key={`w-${i}`} className="flex items-start justify-between gap-2 text-sm">
                  <div>
                    <p className="font-medium text-slate-900 dark:text-white">
                      {w.title}{w.company ? ` at ${w.company}` : ''}
                    </p>
                    {(w.period || w.isCurrent) && (
                      <p className="text-xs text-slate-500">{w.period || 'Current'}</p>
                    )}
                  </div>
                  {!viewAsPublic && vis?.workplaces && <VisBadge vis={vis.workplaces} />}
                </div>
              ))}
            {canShow(vis?.education, Boolean(pubSummary.education?.length)) &&
              (viewAsPublic ? pubSummary.education : details?.education)?.map((e, i) => (
                <div key={`e-${i}`} className="flex items-start justify-between gap-2 text-sm">
                  <div className="flex items-start gap-2">
                    <GraduationCap className="h-4 w-4 text-slate-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-slate-900 dark:text-white">{e.school}</p>
                      <p className="text-xs text-slate-500">
                        {[e.degree, e.subject, e.graduationYear].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  {!viewAsPublic && vis?.education && <VisBadge vis={vis.education} />}
                </div>
              ))}
            {!(viewAsPublic ? pubSummary.workplaces?.length || pubSummary.education?.length : details?.workplaces.length || details?.education.length) && (
              <p className="text-xs text-slate-400">No work or education details visible.</p>
            )}
          </div>

          {/* Places */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <MapPin className="h-4 w-4 text-sky-500" />
              Places
            </h2>
            <div className="space-y-2 text-sm">
              {canShow(vis?.currentCity, Boolean(pubSummary.currentCity)) &&
                (viewAsPublic ? pubSummary.currentCity : details?.currentCity) && (
                  <div className="flex items-center justify-between gap-2">
                    <p>Lives in <span className="font-medium">{viewAsPublic ? pubSummary.currentCity : details?.currentCity}</span></p>
                    {!viewAsPublic && vis?.currentCity && <VisBadge vis={vis.currentCity} />}
                  </div>
                )}
              {canShow(vis?.hometown, Boolean(pubSummary.hometown)) &&
                (viewAsPublic ? pubSummary.hometown : details?.hometown) && (
                  <div className="flex items-center justify-between gap-2">
                    <p>From <span className="font-medium">{viewAsPublic ? pubSummary.hometown : details?.hometown}</span></p>
                    {!viewAsPublic && vis?.hometown && <VisBadge vis={vis.hometown} />}
                  </div>
                )}
              {canShow(vis?.placesLived, Boolean(pubSummary.placesLived?.length)) &&
                (viewAsPublic ? pubSummary.placesLived : details?.placesLived)?.length ? (
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Other places: {(viewAsPublic ? pubSummary.placesLived : details?.placesLived)?.join(', ')}
                    </p>
                    {!viewAsPublic && vis?.placesLived && <VisBadge vis={vis.placesLived} />}
                  </div>
                ) : null}
              {!(viewAsPublic ? pubSummary.currentCity || pubSummary.hometown || pubSummary.placesLived?.length : details?.currentCity || details?.hometown || details?.placesLived.length) && (
                <p className="text-xs text-slate-400">No places added yet.</p>
              )}
            </div>
          </div>

          {/* Interests & Hobbies */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-sky-500" />
              Interests & Hobbies
            </h2>
            {canShow(vis?.hobbies, Boolean(pubSummary.hobbies?.length)) &&
              (viewAsPublic ? pubSummary.hobbies : details?.hobbies)?.length ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Hobbies</span>
                    {!viewAsPublic && vis?.hobbies && <VisBadge vis={vis.hobbies} />}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(viewAsPublic ? pubSummary.hobbies : details?.hobbies)?.map((h) => (
                      <span key={h} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">{h}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            {canShow(vis?.interests, Boolean(pubSummary.interests?.length)) &&
              (viewAsPublic ? pubSummary.interests : details?.interests)?.length ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Interests</span>
                    {!viewAsPublic && vis?.interests && <VisBadge vis={vis.interests} />}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(viewAsPublic ? pubSummary.interests : details?.interests)?.map((i) => (
                      <span key={i} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">{i}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            {canShow(vis?.favoriteSports, Boolean(pubSummary.favoriteSports?.length)) &&
              (viewAsPublic ? pubSummary.favoriteSports : details?.favoriteSports)?.length ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Sports & Activities</span>
                    {!viewAsPublic && vis?.favoriteSports && <VisBadge vis={vis.favoriteSports} />}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(viewAsPublic ? pubSummary.favoriteSports : details?.favoriteSports)?.map((s) => (
                      <span key={s} className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">{s}</span>
                    ))}
                  </div>
                </div>
              ) : null}
            {!(viewAsPublic ? pubSummary.hobbies?.length || pubSummary.interests?.length || pubSummary.favoriteSports?.length : details?.hobbies.length || details?.interests.length || details?.favoriteSports.length) && (
              <p className="text-xs text-slate-400">No hobbies or interests visible.</p>
            )}
          </div>

          {/* Basic Info & Relationship */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
              <User className="h-4 w-4 text-sky-500" />
              Basic Information
            </h2>
            <dl className="space-y-2 text-sm">
              {canShow(vis?.pronouns, Boolean(pubSummary.pronouns)) &&
                (viewAsPublic ? pubSummary.pronouns : details?.pronouns) && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Pronouns</dt>
                    <dd className="flex items-center gap-2 font-medium">
                      {viewAsPublic ? pubSummary.pronouns : details?.pronouns}
                      {!viewAsPublic && vis?.pronouns && <VisBadge vis={vis.pronouns} />}
                    </dd>
                  </div>
                )}
              {canShow(vis?.relationshipStatus, Boolean(pubSummary.relationshipStatus)) &&
                (viewAsPublic ? pubSummary.relationshipStatus : details?.relationshipStatus) && (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 inline-flex items-center gap-1.5">
                      <Heart className="h-3.5 w-3.5" /> Relationship
                    </dt>
                    <dd className="flex items-center gap-2 font-medium">
                      {RELATIONSHIP_OPTIONS.find(
                        (o) =>
                          o.id ===
                          (viewAsPublic ? pubSummary.relationshipStatus : details?.relationshipStatus),
                      )?.label}
                      {!viewAsPublic && vis?.relationshipStatus && <VisBadge vis={vis.relationshipStatus} />}
                    </dd>
                  </div>
                )}
            </dl>
            {!viewAsPublic && (
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline pt-1"
              >
                Edit profile details & field privacy →
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'photos' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {photoItems.length === 0 ? (
            <div className="text-center py-8 space-y-1">
              <ImageIcon className="h-7 w-7 mx-auto text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No photos yet</p>
              <p className="text-xs text-slate-500">Photos shared in your posts will appear here.</p>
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
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-1">
              <Video className="h-7 w-7 mx-auto text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No videos yet</p>
              <p className="text-xs text-slate-500">Videos attached to your posts will appear here.</p>
            </div>
          ) : (
            videoPosts.map((post) => (
              <PostCard key={post.id} post={post} isSaved={savedIds.has(post.id)} onOpenAuthor={onOpenAuthor} />
            ))
          )}
        </div>
      )}

      {tab === 'reels' && (
        <div className="space-y-4">
          {reelPosts.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-1">
              <Film className="h-7 w-7 mx-auto text-slate-400" />
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No Reels yet</p>
              <p className="text-xs text-slate-500">Publish a Reel from the composer or Reels page.</p>
            </div>
          ) : (
            reelPosts.map((post) => (
              <PostCard key={post.id} post={post} isSaved={savedIds.has(post.id)} onOpenAuthor={onOpenAuthor} />
            ))
          )}
        </div>
      )}

      {tab === 'privacy' && !viewAsPublic && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
            Current Privacy Controls
          </h2>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Account visibility</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {profile.isPrivate ? 'Private' : 'Public'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Who can follow</dt>
              <dd className="font-medium capitalize text-slate-900 dark:text-white">
                {privateInfo?.whoCanFollow || 'everyone'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Who can message</dt>
              <dd className="font-medium capitalize text-slate-900 dark:text-white">
                {privateInfo?.whoCanMessage || 'everyone'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Who can comment</dt>
              <dd className="font-medium capitalize text-slate-900 dark:text-white">
                {privateInfo?.whoCanComment || 'everyone'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Who can tag</dt>
              <dd className="font-medium capitalize text-slate-900 dark:text-white">
                {privateInfo?.whoCanTag || 'followers'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Discoverable in search</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {privateInfo?.discoverable ? 'Enabled' : 'Disabled'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between">
              <dt className="text-slate-600 dark:text-slate-400">Public location sharing</dt>
              <dd className="font-medium text-slate-900 dark:text-white">
                {privateInfo?.showLocationPublicly ? 'Enabled' : 'Off by default'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {tab === 'account' && !viewAsPublic && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-1">
            Isolated Private Record
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Stored in <span className="font-mono">/users/{profile.uid}/private/info</span> — readable only by you and verified admins.
          </p>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Email</dt>
              <dd className="font-mono text-xs text-slate-900 dark:text-white truncate">
                {privateInfo?.email || user?.email}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Email verified</dt>
              <dd className="font-medium text-emerald-600 dark:text-emerald-400">
                {user?.emailVerified ? 'Verified' : 'Pending'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Birthday</dt>
              <dd className="font-mono text-xs text-slate-900 dark:text-white">
                {privateInfo?.birthday || 'Not provided'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Private location</dt>
              <dd className="text-slate-900 dark:text-white">
                {privateInfo?.location || 'Not provided'}
              </dd>
            </div>
            <div className="py-3 flex items-center justify-between gap-4">
              <dt className="text-slate-600 dark:text-slate-400">Lifecycle status</dt>
              <dd className="font-medium capitalize text-slate-900 dark:text-white">
                {profile.accountStatus.replace('_', ' ')}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
};
