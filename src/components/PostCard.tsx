import React, { useEffect, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import {
  ThumbsUp,
  MessageCircle,
  Share2,
  Bookmark,
  Globe,
  Users,
  Lock,
  MoreHorizontal,
  Trash2,
  Edit3,
  Flag,
  Send,
  CornerDownRight,
  Copy,
  X,
  MapPin,
  AlertTriangle,
  EyeOff,
  ExternalLink,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';
import { ReelVideoPlayer } from './ReelVideoPlayer';
import { useAuth } from '../contexts/AuthContext';
import {
  addComment,
  createPost,
  deleteComment,
  deletePost,
  editComment,
  submitReport,
  subscribePostComments,
  toggleSavePost,
  updatePostContent,
} from '../lib/socialService';
import {
  getUserPollVote,
  getUserPostReaction,
  setOrRemovePostReaction,
  voteInPostPoll,
} from '../lib/phase3Service';
import { formatTimeAgo, parseStructuredError } from '../lib/validation';
import { DEMO_COMMENTS, DEMO_POST_POSTERS, isDemoId } from '../data/demoShowcase';
import {
  POST_BG_PRESETS,
  PostComment,
  PostItem,
  PostVisibility,
  REACTION_OPTIONS,
  ReactionType,
  ReportReason,
  VALIDATION_LIMITS,
} from '../types/connectly';

interface PostCardProps {
  post: PostItem;
  isSaved: boolean;
  onOpenAuthor: (uid: string) => void;
  onHashtagClick?: (tag: string) => void;
  onHide?: (postId: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  isSaved,
  onOpenAuthor,
  onHashtagClick,
  onHide,
}) => {
  const { profile, isAdmin, notify } = useAuth();
  const [reaction, setReaction] = useState<ReactionType | null>(null);
  const [reactionPickerOpen, setReactionPickerOpen] = useState(false);
  const [likeBusy, setLikeBusy] = useState(false);

  const [pollState, setPollState] = useState(post.poll || null);
  const [votedOptionId, setVotedOptionId] = useState<string | null>(null);
  const [cwRevealed, setCwRevealed] = useState(false);

  // Per-post video playback state
  const [videoMuted, setVideoMuted] = useState(true);
  const [videoVolume, setVideoVolume] = useState(0.85);
  const [videoActive, setVideoActive] = useState(false);

  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentLimit, setCommentLimit] = useState(10);
  const [commentText, setCommentText] = useState('');
  const [replyTarget, setReplyTarget] = useState<PostComment | null>(null);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');

  const [menuOpen, setMenuOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editVisibility, setEditVisibility] = useState<PostVisibility>(post.visibility);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareCaption, setShareCaption] = useState('');

  const [reportOpen, setReportOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ type: 'post' | 'comment'; id: string }>({
    type: 'post',
    id: post.id,
  });
  const [reportReason, setReportReason] = useState<ReportReason>('spam');
  const [reportDetails, setReportDetails] = useState('');

  const isAuthor = profile?.uid === post.authorId;
  const isDemo = isDemoId(post.id);
  const [localLikesDelta, setLocalLikesDelta] = useState(0);
  const [localCommentsDelta, setLocalCommentsDelta] = useState(0);
  const [localSaved, setLocalSaved] = useState(false);

  useEffect(() => {
    setPollState(post.poll || null);
  }, [post.poll]);

  useEffect(() => {
    if (!profile || isDemo) return;
    let active = true;
    getUserPostReaction(post.id, profile.uid).then((res) => {
      if (active) setReaction(res);
    });
    if (post.poll) {
      getUserPollVote(post.id, profile.uid).then((opt) => {
        if (active) setVotedOptionId(opt);
      });
    }
    return () => {
      active = false;
    };
  }, [post.id, post.poll, profile?.uid, isDemo]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!showComments) return;
    if (isDemo) {
      setComments((prev) => (prev.length > 0 ? prev : DEMO_COMMENTS[post.id] || []));
      return;
    }
    const unsub = subscribePostComments(post.id, setComments);
    return unsub;
  }, [showComments, post.id, isDemo]);

  const handleSelectReaction = async (next: ReactionType) => {
    if (!profile || likeBusy) return;
    setReactionPickerOpen(false);
    const prev = reaction;
    const resolved: ReactionType | null = prev === next ? null : next;
    if (isDemo) {
      setReaction(resolved);
      if (!prev && resolved) setLocalLikesDelta((d) => d + 1);
      else if (prev && !resolved) setLocalLikesDelta((d) => d - 1);
      return;
    }
    setLikeBusy(true);
    setReaction(resolved);
    try {
      await setOrRemovePostReaction(post, profile, prev, resolved);
    } catch (err) {
      setReaction(prev);
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setLikeBusy(false);
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!profile || !pollState) return;
    if (isDemo) {
      const nextOpts = pollState.options.map((opt) => {
        if (opt.id === optionId && optionId !== votedOptionId) {
          return { ...opt, votes: opt.votes + 1 };
        }
        if (opt.id === votedOptionId && optionId !== votedOptionId) {
          return { ...opt, votes: Math.max(0, opt.votes - 1) };
        }
        return opt;
      });
      setPollState({ ...pollState, options: nextOpts });
      setVotedOptionId(optionId);
      notify('Vote recorded locally on this demo poll.', 'info');
      return;
    }
    try {
      const updated = await voteInPostPoll(
        { ...post, poll: pollState },
        profile.uid,
        optionId,
        votedOptionId,
      );
      if (updated) {
        setPollState(updated);
        setVotedOptionId(optionId);
      }
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleToggleSave = async () => {
    if (!profile) return;
    if (isDemo) {
      const next = !localSaved;
      setLocalSaved(next);
      notify(next ? 'Demo post saved locally.' : 'Removed from saved.', 'info');
      return;
    }
    try {
      const next = await toggleSavePost(profile.uid, post.id, isSaved);
      notify(next ? 'Post saved to bookmarks.' : 'Removed from saved posts.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !commentText.trim()) return;
    if (isDemo) {
      const newCmt: PostComment = {
        id: `demo_local_${Date.now()}`,
        postId: post.id,
        authorId: profile.uid,
        authorName: profile.displayName,
        authorUsername: profile.username,
        authorPhotoURL: profile.photoURL,
        content: commentText.trim(),
        parentCommentId: replyTarget ? replyTarget.id : '',
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      setComments((prev) => [...prev, newCmt]);
      setLocalCommentsDelta((d) => d + 1);
      setCommentText('');
      setReplyTarget(null);
      return;
    }
    setBusy(true);
    try {
      await addComment(
        post,
        profile,
        commentText,
        replyTarget ? replyTarget.id : '',
        replyTarget ? replyTarget.authorId : '',
      );
      setCommentText('');
      setReplyTarget(null);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveCommentEdit = async (commentId: string) => {
    if (!editingCommentText.trim()) return;
    if (isDemo) {
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? { ...c, content: editingCommentText.trim() } : c)),
      );
      setEditingCommentId(null);
      setEditingCommentText('');
      return;
    }
    try {
      await editComment(post.id, commentId, editingCommentText);
      setEditingCommentId(null);
      setEditingCommentText('');
      notify('Comment updated.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (isDemo) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setLocalCommentsDelta((d) => d - 1);
      return;
    }
    try {
      await deleteComment(post.id, commentId);
      notify('Comment removed.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleSavePostEdit = async () => {
    setBusy(true);
    try {
      await updatePostContent(post.id, editContent, editVisibility);
      setEditingPost(false);
      notify('Post updated.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeletePost = async () => {
    setBusy(true);
    try {
      await deletePost(post.id, post.authorId);
      setConfirmDelete(false);
      notify('Post deleted.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleShareRepost = async () => {
    if (!profile) return;
    if (isDemo) {
      setShareCaption('');
      setShareOpen(false);
      notify('Demo post preview cannot be reposted to live Firestore. Copy its link instead.', 'info');
      return;
    }
    setBusy(true);
    try {
      await createPost({
        author: profile,
        content: shareCaption,
        mediaUrls: [],
        mediaTypes: [],
        visibility: post.visibility === 'public' ? 'public' : 'followers',
        sharedPost: post,
      });
      setShareCaption('');
      setShareOpen(false);
      notify('Shared to your feed.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#/home?post=${encodeURIComponent(post.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      notify('Post link copied to clipboard.', 'success');
    } catch {
      notify('Could not copy link automatically.', 'info');
    }
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (isDemo) {
      setReportOpen(false);
      setReportDetails('');
      notify('This is a sample Showtime Demo post — toggle Demo Mode off to hide it.', 'info');
      return;
    }
    setBusy(true);
    try {
      await submitReport(
        profile.uid,
        reportTarget.type,
        reportTarget.id,
        reportReason,
        reportDetails,
      );
      setReportOpen(false);
      setReportDetails('');
      notify('Report submitted for moderation review.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const topComments = comments.filter((c) => !c.parentCommentId);
  const visibleTopComments = topComments.slice(0, commentLimit);
  const repliesByParent = new Map<string, PostComment[]>();
  comments
    .filter((c) => Boolean(c.parentCommentId))
    .forEach((c) => {
      const list = repliesByParent.get(c.parentCommentId) || [];
      list.push(c);
      repliesByParent.set(c.parentCommentId, list);
    });

  const renderContentWithTags = (text: string) => {
    const parts = text.split(/(#[a-zA-Z0-9_]+)/g);
    return parts.map((part, i) => {
      if (part.startsWith('#') && part.length > 1) {
        const tag = part.slice(1).toLowerCase();
        return (
          <button
            key={i}
            type="button"
            onClick={() => onHashtagClick?.(tag)}
            className="underline-offset-2 hover:underline font-medium opacity-95"
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  const activeReactionMeta = REACTION_OPTIONS.find((r) => r.id === reaction) || null;
  const bgPreset = post.backgroundStyle
    ? POST_BG_PRESETS.find((b) => b.id === post.backgroundStyle)
    : undefined;
  const totalPollVotes = pollState
    ? pollState.options.reduce((sum, o) => sum + o.votes, 0)
    : 0;
  const pollExpired = Boolean(pollState?.expiresAtMs && Date.now() > pollState.expiresAtMs);

  const showBody = !post.contentWarning || cwRevealed;

  return (
    <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Header */}
      <div className="p-4 sm:p-5 pb-3 flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenAuthor(post.authorId)}
          className="flex items-center gap-3 text-left min-w-0 group"
        >
          <Avatar src={post.authorPhotoURL} name={post.authorName} size="md" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors leading-snug">
              {post.authorName}
              {post.feeling && (
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  {' '}— {post.feeling}
                </span>
              )}
              {post.isReel && (
                <span className="ml-2 text-[11px] font-medium text-sky-600 dark:text-sky-400">
                  · Reel
                </span>
              )}
              {isDemo && (
                <span className="ml-2 inline-flex items-center rounded bg-sky-100 dark:bg-sky-950/70 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                  Demo
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <span className="font-mono truncate">@{post.authorUsername}</span>
              <span aria-hidden="true">·</span>
              <span>{formatTimeAgo(post.createdAt?.toDate ? post.createdAt.toDate() : null)}</span>
              <span aria-hidden="true">·</span>
              {post.visibility === 'public' ? (
                <Globe className="h-3.5 w-3.5" aria-label="Public" />
              ) : post.visibility === 'followers' ? (
                <Users className="h-3.5 w-3.5" aria-label="Followers / Friends" />
              ) : (
                <Lock className="h-3.5 w-3.5" aria-label="Only me" />
              )}
              {post.locationLabel && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-0.5">
                    <MapPin className="h-3 w-3" /> {post.locationLabel}
                  </span>
                </>
              )}
            </div>
          </div>
        </button>

        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label="Post options"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <MoreHorizontal className="h-4.5 w-4.5" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1 w-48 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-20 py-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void handleCopyLink();
                }}
                className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Copy className="h-4 w-4" />
                Copy link
              </button>
              {isAuthor && (
                <button
                  type="button"
                  onClick={() => {
                    setEditContent(post.content);
                    setEditVisibility(post.visibility);
                    setEditingPost(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit post
                </button>
              )}
              {onHide && !isAuthor && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onHide(post.id);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <EyeOff className="h-4 w-4" />
                  Hide post
                </button>
              )}
              {(isAuthor || isAdmin) && !isDemo && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete post
                </button>
              )}
              {!isAuthor && (
                <button
                  type="button"
                  onClick={() => {
                    setReportTarget({ type: 'post', id: post.id });
                    setReportOpen(true);
                    setMenuOpen(false);
                  }}
                  className="w-full px-3.5 py-2 text-left flex items-center gap-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Flag className="h-4 w-4" />
                  Report post
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Content warning gate */}
      {post.contentWarning && !cwRevealed ? (
        <div className="mx-4 sm:mx-5 mb-3 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2 text-xs text-amber-800 dark:text-amber-200">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Content Warning</p>
              <p className="mt-0.5">{post.contentWarning}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCwRevealed(true)}
            className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0"
          >
            Show
          </button>
        </div>
      ) : null}

      {showBody && (
        <>
          {/* Body */}
          <div className="px-4 sm:px-5 pb-3 space-y-3">
            {editingPost ? (
              <div className="space-y-3">
                <textarea
                  rows={3}
                  maxLength={VALIDATION_LIMITS.POST_CONTENT_MAX}
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as PostVisibility)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                  >
                    <option value="public">Public</option>
                    <option value="followers">Followers / Friends</option>
                    <option value="private">Only me</option>
                  </select>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingPost(false)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSavePostEdit()}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 text-white text-xs font-medium hover:bg-sky-700"
                    >
                      Save
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              post.content &&
              (bgPreset?.className && post.mediaUrls.length === 0 ? (
                <div
                  className={`${bgPreset.className} rounded-2xl px-6 py-10 text-center font-display font-bold text-xl sm:text-2xl text-white leading-snug whitespace-pre-wrap break-words`}
                >
                  {renderContentWithTags(post.content)}
                </div>
              ) : (
                <p className="text-[15px] text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap break-words">
                  {renderContentWithTags(post.content)}
                </p>
              ))
            )}

            {/* Tagged users */}
            {post.taggedUserNames && post.taggedUserNames.length > 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                With{' '}
                {post.taggedUserNames.map((name, idx) => (
                  <React.Fragment key={idx}>
                    {idx > 0 && ', '}
                    <button
                      type="button"
                      onClick={() =>
                        post.taggedUserIds?.[idx] && onOpenAuthor(post.taggedUserIds[idx])
                      }
                      className="font-medium text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      {name}
                    </button>
                  </React.Fragment>
                ))}
              </p>
            )}

            {/* Safe link preview */}
            {post.linkUrl && (
              <a
                href={post.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3.5 py-2.5 text-xs hover:border-sky-500/50 transition-colors"
              >
                <span className="font-mono text-sky-600 dark:text-sky-400 truncate">
                  {post.linkUrl}
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </a>
            )}

            {/* Poll */}
            {pollState && pollState.options.length >= 2 && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-2.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {pollState.question}
                </p>
                <div className="space-y-2">
                  {pollState.options.map((opt) => {
                    const pct =
                      totalPollVotes > 0 ? Math.round((opt.votes / totalPollVotes) * 100) : 0;
                    const chosen = votedOptionId === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={pollExpired}
                        onClick={() => void handleVotePoll(opt.id)}
                        className={`relative w-full text-left rounded-xl border px-3.5 py-2 overflow-hidden transition-colors text-xs ${
                          chosen
                            ? 'border-sky-500 bg-sky-50/60 dark:bg-sky-950/50'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-sky-400'
                        }`}
                      >
                        {(votedOptionId || pollExpired) && (
                          <div
                            className="absolute inset-y-0 left-0 bg-sky-500/15 dark:bg-sky-400/20 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <div className="relative flex items-center justify-between gap-2">
                          <span className="font-medium text-slate-800 dark:text-slate-100">
                            {opt.label} {chosen ? '✓' : ''}
                          </span>
                          {(votedOptionId || pollExpired) && (
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {pct}%
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'}
                  {pollExpired ? ' · Poll ended' : ''}
                </p>
              </div>
            )}

            {/* Shared / Quoted Post Preview */}
            {post.sharedPostId && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-2">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Shared from{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {post.sharedAuthorName}
                  </span>{' '}
                  <span className="font-mono">@{post.sharedAuthorUsername}</span>
                </p>
                {post.sharedContent && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-4">
                    {post.sharedContent}
                  </p>
                )}
                {post.sharedMediaUrl && (
                  <img
                    src={post.sharedMediaUrl}
                    alt="Shared attachment"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-60 object-cover rounded-lg"
                  />
                )}
              </div>
            )}
          </div>

          {/* Media Gallery */}
          {post.mediaUrls.length > 0 && (
            <div className={`grid gap-1 ${post.mediaUrls.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {post.mediaUrls.map((url, idx) => {
                const type = post.mediaTypes[idx] || 'image';
                const meta = post.mediaMeta?.[idx];
                return type === 'video' ? (
                  <ReelVideoPlayer
                    key={url}
                    id={`${post.id}_${idx}`}
                    src={url}
                    poster={DEMO_POST_POSTERS[post.id]}
                    contentType={meta?.contentType || ''}
                    caption={meta?.caption || ''}
                    isActive={videoActive}
                    muted={videoMuted}
                    volume={videoVolume}
                    dataSaver={false}
                    compact
                    onActivate={() => setVideoActive(true)}
                    onToggleMute={() => setVideoMuted((m) => !m)}
                    onVolumeChange={setVideoVolume}
                  />
                ) : (
                  <img
                    key={url}
                    src={url}
                    alt={meta?.altText || `Post media by ${post.authorName}`}
                    referrerPolicy="no-referrer"
                    className={`w-full object-cover bg-slate-100 dark:bg-slate-800 ${
                      post.mediaUrls.length === 1 ? 'max-h-[520px]' : 'h-64'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Counts row */}
      <div className="px-4 sm:px-5 py-2.5 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
        <span className="tabular-nums">
          {activeReactionMeta ? `${activeReactionMeta.emoji} ` : ''}
          {Math.max(0, post.likesCount + localLikesDelta)}{' '}
          {Math.max(0, post.likesCount + localLikesDelta) === 1 ? 'reaction' : 'reactions'}
        </span>
        <div className="flex items-center gap-3 tabular-nums">
          <button
            type="button"
            onClick={() => setShowComments((v) => !v)}
            className="hover:underline"
          >
            {Math.max(0, post.commentsCount + localCommentsDelta)}{' '}
            {Math.max(0, post.commentsCount + localCommentsDelta) === 1 ? 'comment' : 'comments'}
          </button>
          <span>
            {post.sharesCount} {post.sharesCount === 1 ? 'share' : 'shares'}
          </span>
        </div>
      </div>

      {/* Actions */}
      <div className="px-2 py-1.5 grid grid-cols-4 gap-1 relative">
        <div className="relative">
          {reactionPickerOpen && (
            <div
              role="menu"
              aria-label="Choose a reaction"
              className="absolute bottom-full left-0 mb-2 flex items-center gap-1 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl px-2 py-1.5 z-30"
            >
              {REACTION_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="menuitem"
                  title={opt.label}
                  aria-label={opt.label}
                  onClick={() => void handleSelectReaction(opt.id)}
                  className={`h-9 w-9 rounded-xl text-lg flex items-center justify-center hover:scale-125 transition-transform ${
                    reaction === opt.id ? 'bg-sky-100 dark:bg-sky-900/60' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.emoji}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleSelectReaction(reaction || 'like')}
            onContextMenu={(e) => {
              e.preventDefault();
              setReactionPickerOpen((v) => !v);
            }}
            onMouseEnter={() => setReactionPickerOpen(true)}
            onFocus={() => setReactionPickerOpen(true)}
            disabled={likeBusy}
            aria-label={activeReactionMeta ? `${activeReactionMeta.label} (click to remove)` : 'React'}
            className={`w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium transition-colors min-h-[40px] ${
              activeReactionMeta
                ? activeReactionMeta.activeClass
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {activeReactionMeta ? (
              <span className="text-sm leading-none">{activeReactionMeta.emoji}</span>
            ) : (
              <ThumbsUp className="h-4 w-4" />
            )}
            <span>{activeReactionMeta ? activeReactionMeta.label : 'React'}</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            setReactionPickerOpen(false);
            setShowComments((v) => !v);
          }}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Comment</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setReactionPickerOpen(false);
            setShareOpen(true);
          }}
          className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors min-h-[40px]"
        >
          <Share2 className="h-4 w-4" />
          <span>Share</span>
        </button>

        <button
          type="button"
          onClick={() => void handleToggleSave()}
          className={`flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-medium transition-colors min-h-[40px] ${
            (isDemo ? localSaved : isSaved)
              ? 'text-sky-600 dark:text-sky-400 bg-sky-50/70 dark:bg-sky-950/30'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Bookmark className={`h-4 w-4 ${(isDemo ? localSaved : isSaved) ? 'fill-current' : ''}`} />
          <span>{(isDemo ? localSaved : isSaved) ? 'Saved' : 'Save'}</span>
        </button>
      </div>

      {/* Comments & Replies */}
      {showComments && (
        <div
          onMouseLeave={() => setReactionPickerOpen(false)}
          className="px-4 sm:px-5 py-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-4"
        >
          <form onSubmit={handleAddComment} className="space-y-2">
            {replyTarget && (
              <div className="flex items-center justify-between text-xs text-sky-600 dark:text-sky-400 px-1">
                <span>Replying to @{replyTarget.authorUsername}</span>
                <button
                  type="button"
                  onClick={() => setReplyTarget(null)}
                  className="hover:underline"
                >
                  Cancel
                </button>
              </div>
            )}
            <div className="flex items-center gap-2.5">
              <Avatar src={profile?.photoURL} name={profile?.displayName || 'You'} size="xs" />
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.COMMENT_MAX}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={
                  replyTarget
                    ? `Write a reply to @${replyTarget.authorUsername}...`
                    : 'Write a comment...'
                }
                className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              <button
                type="submit"
                disabled={busy || !commentText.trim()}
                aria-label="Send comment"
                className="p-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </form>

          {topComments.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              No comments yet. Start the conversation.
            </p>
          ) : (
            <div className="space-y-3">
              {visibleTopComments.map((comment) => {
                const replies = repliesByParent.get(comment.id) || [];
                const canDelete = comment.authorId === profile?.uid || isAuthor || isAdmin;
                const canEdit = comment.authorId === profile?.uid;

                return (
                  <div key={comment.id} className="space-y-2">
                    <div className="flex items-start gap-2.5">
                      <button type="button" onClick={() => onOpenAuthor(comment.authorId)}>
                        <Avatar src={comment.authorPhotoURL} name={comment.authorName} size="xs" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2">
                          <div className="flex items-center gap-1.5 text-xs mb-0.5">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {comment.authorName}
                            </span>
                            <span className="text-slate-400 font-mono">
                              @{comment.authorUsername}
                            </span>
                            <span aria-hidden="true" className="text-slate-400">·</span>
                            <span className="text-slate-400">
                              {formatTimeAgo(
                                comment.createdAt?.toDate ? comment.createdAt.toDate() : null,
                              )}
                            </span>
                          </div>
                          {editingCommentId === comment.id ? (
                            <div className="flex gap-2 mt-1">
                              <input
                                type="text"
                                value={editingCommentText}
                                onChange={(e) => setEditingCommentText(e.target.value)}
                                className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => void handleSaveCommentEdit(comment.id)}
                                className="text-xs font-medium text-sky-600"
                              >
                                Save
                              </button>
                            </div>
                          ) : (
                            <p className="text-sm text-slate-800 dark:text-slate-200 break-words">
                              {comment.content}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-3 px-2 mt-1 text-xs text-slate-500 dark:text-slate-400">
                          <button
                            type="button"
                            onClick={() => setReplyTarget(comment)}
                            className="hover:text-sky-600 dark:hover:text-sky-400 font-medium"
                          >
                            Reply
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCommentId(comment.id);
                                setEditingCommentText(comment.content);
                              }}
                              className="hover:text-slate-800 dark:hover:text-slate-200"
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDeleteComment(comment.id)}
                              className="hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              Delete
                            </button>
                          )}
                          {comment.authorId !== profile?.uid && (
                            <button
                              type="button"
                              onClick={() => {
                                setReportTarget({ type: 'comment', id: comment.id });
                                setReportOpen(true);
                              }}
                              className="hover:text-amber-600 dark:hover:text-amber-400"
                            >
                              Report
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {replies.length > 0 && (
                      <div className="pl-9 space-y-2">
                        {replies.map((reply) => (
                          <div key={reply.id} className="flex items-start gap-2">
                            <CornerDownRight className="h-3.5 w-3.5 text-slate-400 mt-2 shrink-0" />
                            <Avatar src={reply.authorPhotoURL} name={reply.authorName} size="xs" />
                            <div className="flex-1 min-w-0">
                              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3 py-1.5">
                                <div className="flex items-center gap-1.5 text-xs mb-0.5">
                                  <span className="font-semibold text-slate-900 dark:text-white">
                                    {reply.authorName}
                                  </span>
                                  <span className="text-slate-400">
                                    {formatTimeAgo(
                                      reply.createdAt?.toDate ? reply.createdAt.toDate() : null,
                                    )}
                                  </span>
                                </div>
                                <p className="text-sm text-slate-800 dark:text-slate-200 break-words">
                                  {reply.content}
                                </p>
                              </div>
                              {(reply.authorId === profile?.uid || isAuthor || isAdmin) && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteComment(reply.id)}
                                  className="text-xs text-slate-500 hover:text-rose-600 px-2 mt-0.5"
                                >
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {topComments.length > commentLimit && (
                <button
                  type="button"
                  onClick={() => setCommentLimit((v) => v + 15)}
                  className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Show more comments ({topComments.length - commentLimit} remaining)
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Share Modal */}
      {shareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Share Post
              </h3>
              <button
                type="button"
                onClick={() => setShareOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <textarea
              rows={2}
              maxLength={VALIDATION_LIMITS.POST_CONTENT_MAX}
              value={shareCaption}
              onChange={(e) => setShareCaption(e.target.value)}
              placeholder="Add your thoughts (optional)..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm resize-none"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Copy className="h-4 w-4" />
                Copy link
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleShareRepost()}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold disabled:opacity-60"
              >
                {busy ? 'Sharing...' : 'Share to Feed'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <form
            onSubmit={handleReportSubmit}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Report {reportTarget.type === 'comment' ? 'Comment' : 'Post'}
              </h3>
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Reason
              </label>
              <select
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as ReportReason)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm"
              >
                <option value="spam">Spam or scam</option>
                <option value="harassment">Harassment or bullying</option>
                <option value="hate">Hate speech</option>
                <option value="nudity">Inappropriate content</option>
                <option value="misinformation">Misinformation</option>
                <option value="other">Other</option>
              </select>
            </div>
            <textarea
              rows={3}
              maxLength={VALIDATION_LIMITS.REPORT_DETAILS_MAX}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Optional context for moderators..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm resize-none"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold disabled:opacity-60"
            >
              Submit Report
            </button>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this post?"
        description="This will permanently remove your post from the CONNECTLY feed."
        confirmLabel="Delete"
        tone="danger"
        busy={busy}
        onConfirm={() => void handleConfirmDeletePost()}
        onCancel={() => setConfirmDelete(false)}
      />
    </article>
  );
};
