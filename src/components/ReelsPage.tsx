import React, { useEffect, useRef, useState } from 'react';
import { Film, Plus, X, Wifi, Volume2, Heart, MessageCircle, Share2, Bookmark } from 'lucide-react';
import { PostComposer } from './PostComposer';
import { ReelVideoPlayer } from './ReelVideoPlayer';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import { setOrRemovePostReaction, getUserPostReaction } from '../lib/phase3Service';
import { toggleSavePost } from '../lib/socialService';
import { formatVideoLimitLabel } from '../lib/storageService';
import { formatTimeAgo, parseStructuredError } from '../lib/validation';
import { DEMO_POST_POSTERS, isDemoId } from '../data/demoShowcase';
import {
  DEFAULT_MEDIA_SETTINGS,
  MediaSettingsConfig,
  PostItem,
  ReactionType,
  UserProfile,
} from '../types/connectly';

interface ReelsPageProps {
  posts: PostItem[];
  savedIds: Set<string>;
  directory?: UserProfile[];
  mediaSettings?: MediaSettingsConfig;
  onOpenAuthor: (uid: string) => void;
}

export const ReelsPage: React.FC<ReelsPageProps> = ({
  posts,
  savedIds,
  directory = [],
  mediaSettings = DEFAULT_MEDIA_SETTINGS,
  onOpenAuthor,
}) => {
  const { profile, notify } = useAuth();
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeReelId, setActiveReelId] = useState<string | null>(null);
  // Track which single Reel is explicitly unmuted so unmuting one never unmutes every Reel
  const [unmutedReelId, setUnmutedReelId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.85);
  const [dataSaver, setDataSaver] = useState(mediaSettings.dataSaverDefault);
  const [reactions, setReactions] = useState<Record<string, ReactionType | null>>({});
  const [localSavedIds, setLocalSavedIds] = useState<Set<string>>(new Set());

  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  const reels = posts.filter(
    (p) => p.isReel || p.mediaTypes.includes('video'),
  );

  // Set initial active reel when reels load
  useEffect(() => {
    if (!activeReelId && reels.length > 0) {
      setActiveReelId(reels[0].id);
    }
  }, [reels, activeReelId]);

  // Pause off-screen Reels automatically using IntersectionObserver
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined' || reels.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        let bestId: string | null = null;
        let bestRatio = 0;
        entries.forEach((entry) => {
          const rid = entry.target.getAttribute('data-reel-id');
          if (rid && entry.isIntersecting && entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            bestId = rid;
          }
        });
        if (bestId && bestRatio >= 0.55) {
          setActiveReelId(bestId);
        }
      },
      { threshold: [0.25, 0.55, 0.8] },
    );

    cardRefs.current.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [reels.length]);

  // Load user's reactions for visible reels
  useEffect(() => {
    if (!profile) return;
    let active = true;
    reels.slice(0, 20).forEach((r) => {
      if (isDemoId(r.id)) return;
      if (reactions[r.id] !== undefined) return;
      getUserPostReaction(r.id, profile.uid).then((res) => {
        if (active) {
          setReactions((prev) => ({ ...prev, [r.id]: res }));
        }
      });
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reels.length, profile?.uid]);

  const handleToggleLike = async (post: PostItem) => {
    if (!profile) return;
    const prev = reactions[post.id] ?? null;
    const next: ReactionType | null = prev ? null : 'like';
    setReactions((m) => ({ ...m, [post.id]: next }));
    if (isDemoId(post.id)) return;
    try {
      await setOrRemovePostReaction(post, profile, prev, next);
    } catch (err) {
      setReactions((m) => ({ ...m, [post.id]: prev }));
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleToggleSave = async (post: PostItem) => {
    if (!profile) return;
    if (isDemoId(post.id)) {
      setLocalSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(post.id)) {
          next.delete(post.id);
          notify('Removed from saved.', 'info');
        } else {
          next.add(post.id);
          notify('Demo Reel saved locally.', 'info');
        }
        return next;
      });
      return;
    }
    try {
      const saved = await toggleSavePost(profile.uid, post.id, savedIds.has(post.id));
      notify(saved ? 'Reel saved.' : 'Removed from saved.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleShareCopy = async (post: PostItem) => {
    const url = `${window.location.origin}${window.location.pathname}#/reels?post=${encodeURIComponent(post.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Reel link copied.', 'success');
    } catch {
      notify('Could not copy link automatically.', 'info');
    }
  };

  const handleToggleMute = (id: string) => {
    setUnmutedReelId((prev) => (prev === id ? null : id));
    setActiveReelId(id);
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white flex items-center gap-2">
            <Film className="h-6 w-6 text-sky-600 dark:text-sky-400" />
            Reels
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Max video upload: <span className="font-mono font-medium text-slate-700 dark:text-slate-300">{formatVideoLimitLabel(mediaSettings.maxVideoSizeMB)}</span> · Original audio preserved
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDataSaver((v) => !v)}
            aria-pressed={dataSaver}
            title="Avoid preloading off-screen videos to save mobile data"
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
              dataSaver
                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            Data saver
          </button>

          <button
            type="button"
            onClick={() => setComposerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            {composerOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {composerOpen ? 'Close' : 'Upload Reel'}
          </button>
        </div>
      </div>

      {/* Sound tip */}
      <div className="flex items-center gap-2 rounded-xl bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-900/60 px-3.5 py-2.5 text-xs text-sky-900 dark:text-sky-200">
        <Volume2 className="h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
        <span>
          Tap any Reel or its <strong>Sound</strong> button to enable audio (browsers pause audible autoplay until you interact). Only one Reel plays at a time.
        </span>
      </div>

      {composerOpen && (
        <PostComposer
          defaultIsReel
          directory={directory}
          mediaSettings={mediaSettings}
          placeholder="Add a caption and #hashtags for your video..."
          onCreated={() => setComposerOpen(false)}
        />
      )}

      {reels.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <Film className="h-10 w-10 text-slate-400 mx-auto" />
          <p className="font-medium text-sm text-slate-800 dark:text-slate-200">
            No reels uploaded yet
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Upload an MP4, WebM, MOV, MKV, or 3GP video (up to {formatVideoLimitLabel(mediaSettings.maxVideoSizeMB)}) with full original audio.
          </p>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" />
            Upload first Reel
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {reels.map((post) => {
            const videoIdx = post.mediaTypes.findIndex((t) => t === 'video');
            const videoUrl = videoIdx >= 0 ? post.mediaUrls[videoIdx] : '';
            const meta = videoIdx >= 0 ? post.mediaMeta?.[videoIdx] : undefined;
            const liked = Boolean(reactions[post.id]);
            const isDemo = isDemoId(post.id);
            const isSaved = isDemo ? localSavedIds.has(post.id) : savedIds.has(post.id);

            return (
              <article
                key={post.id}
                data-reel-id={post.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(post.id, el);
                  else cardRefs.current.delete(post.id);
                }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <div className="px-4 py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenAuthor(post.authorId)}
                    className="flex items-center gap-2.5 text-left min-w-0 group"
                  >
                    <Avatar src={post.authorPhotoURL} name={post.authorName} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 truncate flex items-center gap-1.5">
                        <span className="truncate">{post.authorName}</span>
                        {isDemo && (
                          <span className="rounded bg-sky-100 dark:bg-sky-950/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                            Demo
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        @{post.authorUsername} · {formatTimeAgo(post.createdAt?.toDate ? post.createdAt.toDate() : null)}
                      </p>
                    </div>
                  </button>
                  {activeReelId === post.id && (
                    <span className="text-[11px] font-medium text-sky-600 dark:text-sky-400">
                      Active
                    </span>
                  )}
                </div>

                {videoUrl && (
                  <ReelVideoPlayer
                    id={post.id}
                    src={videoUrl}
                    poster={DEMO_POST_POSTERS[post.id]}
                    contentType={meta?.contentType || ''}
                    caption={meta?.caption || post.content}
                    isActive={activeReelId === post.id}
                    muted={unmutedReelId !== post.id}
                    volume={volume}
                    dataSaver={dataSaver}
                    onActivate={(id) => setActiveReelId(id)}
                    onToggleMute={handleToggleMute}
                    onVolumeChange={setVolume}
                  />
                )}

                {post.content && (
                  <p className="px-4 pt-3 text-sm text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
                    {post.content}
                  </p>
                )}

                <div className="px-3 py-2 mt-2 border-t border-slate-100 dark:border-slate-800 grid grid-cols-4 gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => void handleToggleLike(post)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-medium min-h-[40px] ${
                      liked
                        ? 'text-rose-600 dark:text-rose-400 bg-rose-50/70 dark:bg-rose-950/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Heart className={`h-4 w-4 ${liked ? 'fill-current' : ''}`} />
                    <span className="tabular-nums">{post.likesCount + (isDemo && liked ? 1 : 0)}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenAuthor(post.authorId)}
                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span className="tabular-nums">{post.commentsCount}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleShareCopy(post)}
                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[40px]"
                  >
                    <Share2 className="h-4 w-4" />
                    <span>Share</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleSave(post)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl font-medium min-h-[40px] ${
                      isSaved
                        ? 'text-sky-600 dark:text-sky-400 bg-sky-50/70 dark:bg-sky-950/30'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark className={`h-4 w-4 ${isSaved ? 'fill-current' : ''}`} />
                    <span>{isSaved ? 'Saved' : 'Save'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
