import React, { useEffect, useRef, useState } from 'react';
import {
  Plus,
  X,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Eye,
  Upload,
  Type,
  AlertCircle,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import {
  createStory,
  deleteStory,
  listStoryViewers,
  recordStoryView,
} from '../lib/socialService';
import { uploadMediaFile } from '../lib/storageService';
import { formatTimeAgo, parseStructuredError } from '../lib/validation';
import { isDemoId } from '../data/demoShowcase';
import {
  STORY_BG_PRESETS,
  StoryItem,
  StoryViewerItem,
  VALIDATION_LIMITS,
} from '../types/connectly';

interface StoriesBarProps {
  stories: StoryItem[];
  onOpenAuthor: (uid: string) => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({ stories, onOpenAuthor }) => {
  const { profile, notify } = useAuth();
  const [composerOpen, setComposerOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [viewers, setViewers] = useState<StoryViewerItem[]>([]);
  const [showViewers, setShowViewers] = useState(false);

  // Composer state
  const [mode, setMode] = useState<'text' | 'media'>('text');
  const [caption, setCaption] = useState('');
  const [bgPreset, setBgPreset] = useState('ocean');
  const [visibility, setVisibility] = useState<'public' | 'followers'>('public');
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeStory = activeIndex !== null ? stories[activeIndex] || null : null;

  useEffect(() => {
    if (!activeStory || !profile) return;
    setShowViewers(false);
    setViewers([]);
    if (activeStory.authorId !== profile.uid && !isDemoId(activeStory.id)) {
      void recordStoryView(activeStory, profile);
    }
  }, [activeStory?.id, profile?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleLoadViewers = async () => {
    if (!activeStory) return;
    if (showViewers) {
      setShowViewers(false);
      return;
    }
    try {
      const list = await listStoryViewers(activeStory.id);
      setViewers(list);
      setShowViewers(true);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setErrorMsg(null);
    setFile(picked);
    const url = URL.createObjectURL(picked);
    setPreviewUrl(url);
    setMode('media');
  };

  const resetComposer = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setCaption('');
    setProgress(0);
    setErrorMsg(null);
    setMode('text');
  };

  const handlePublishStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setErrorMsg(null);

    if (mode === 'text' && !caption.trim()) {
      setErrorMsg('Write a short message for your story.');
      return;
    }
    if (mode === 'media' && !file) {
      setErrorMsg('Choose an image or video to upload.');
      return;
    }

    setSaving(true);
    try {
      let mediaUrl = '';
      let mediaType: 'image' | 'video' | 'text' = 'text';
      if (mode === 'media' && file) {
        const uploaded = await uploadMediaFile('stories', profile.uid, file, true, setProgress);
        mediaUrl = uploaded.url;
        mediaType = uploaded.type;
      }

      await createStory({
        author: profile,
        mediaUrl,
        mediaType,
        caption,
        bgPreset,
        visibility,
      });

      notify('Story shared for 24 hours.', 'success');
      resetComposer();
      setComposerOpen(false);
    } catch (err) {
      setErrorMsg(parseStructuredError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteActive = async () => {
    if (!activeStory) return;
    try {
      await deleteStory(activeStory.id);
      notify('Story deleted.', 'info');
      setActiveIndex(null);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const bgClass = (presetId: string) =>
    STORY_BG_PRESETS.find((p) => p.id === presetId)?.className || STORY_BG_PRESETS[0].className;

  return (
    <>
      <section
        aria-label="Stories"
        className="flex gap-3 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-none"
      >
        {/* Create Story Card */}
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="relative shrink-0 w-28 h-44 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col group text-left hover:border-sky-500/60 transition-colors"
        >
          <div className="flex-1 w-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
            <Avatar
              src={profile?.photoURL}
              name={profile?.displayName || 'You'}
              size="lg"
              className="group-hover:scale-105 transition-transform"
            />
          </div>
          <div className="relative pt-5 pb-3 px-2 text-center bg-white dark:bg-slate-900">
            <span className="absolute -top-4 left-1/2 -translate-x-1/2 h-8 w-8 rounded-full bg-sky-600 text-white ring-4 ring-white dark:ring-slate-900 flex items-center justify-center">
              <Plus className="h-4 w-4" />
            </span>
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 block">
              Create story
            </span>
          </div>
        </button>

        {/* Active Stories */}
        {stories.map((story, idx) => (
          <button
            key={story.id}
            type="button"
            onClick={() => setActiveIndex(idx)}
            className="relative shrink-0 w-28 h-44 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 group text-left"
          >
            {story.mediaType === 'image' && story.mediaUrl ? (
              <img
                src={story.mediaUrl}
                alt={story.caption || story.authorName}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            ) : story.mediaType === 'video' && story.mediaUrl ? (
              <video
                src={story.mediaUrl}
                muted
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className={`h-full w-full p-2.5 flex items-center justify-center ${bgClass(story.bgPreset)}`}
              >
                <p className="text-[11px] font-medium text-white leading-snug line-clamp-4 text-center">
                  {story.caption}
                </p>
              </div>
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />
            <div className="absolute top-2.5 left-2.5 ring-2 ring-sky-400 rounded-full">
              <Avatar src={story.authorPhotoURL} name={story.authorName} size="xs" />
            </div>
            {isDemoId(story.id) && (
              <span className="absolute top-2.5 right-2 rounded bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-300 backdrop-blur-sm">
                Demo
              </span>
            )}
            <div className="absolute bottom-2.5 left-2.5 right-2.5">
              <p className="text-xs font-semibold text-white truncate">{story.authorName}</p>
            </div>
          </button>
        ))}

        {stories.length === 0 && (
          <div className="flex-1 min-w-[200px] h-44 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center px-5 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">No active stories yet</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Share a photo, video, or note that expires in 24 hours.
            </p>
          </div>
        )}
      </section>

      {/* Create Story Modal */}
      {composerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create a story"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xl">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Create Story
              </h2>
              <button
                type="button"
                onClick={() => {
                  resetComposer();
                  setComposerOpen(false);
                }}
                aria-label="Close"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handlePublishStory} className="p-5 space-y-4">
              <div className="flex gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMode('text')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    mode === 'text'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Type className="h-3.5 w-3.5" />
                  Text story
                </button>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                    mode === 'media'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Photo / Video
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </div>

              {mode === 'text' ? (
                <>
                  <div className={`h-52 rounded-2xl p-5 flex items-center justify-center ${bgClass(bgPreset)}`}>
                    <textarea
                      rows={4}
                      maxLength={VALIDATION_LIMITS.STORY_CAPTION_MAX}
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                      placeholder="Write something for your story..."
                      className="w-full bg-transparent text-white placeholder:text-white/70 text-center font-display font-semibold text-lg resize-none focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    {STORY_BG_PRESETS.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setBgPreset(p.id)}
                        aria-label={p.label}
                        className={`h-8 w-8 rounded-full ${p.className} ${
                          bgPreset === p.id ? 'ring-2 ring-offset-2 ring-sky-500 dark:ring-offset-slate-900' : ''
                        }`}
                      />
                    ))}
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  {previewUrl && file && (
                    <div className="relative h-56 rounded-2xl overflow-hidden bg-black">
                      {file.type.startsWith('video/') ? (
                        <video src={previewUrl} controls className="h-full w-full object-contain" />
                      ) : (
                        <img src={previewUrl} alt="Story preview" className="h-full w-full object-cover" />
                      )}
                    </div>
                  )}
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.STORY_CAPTION_MAX}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Add a caption (optional)..."
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <label className="text-xs text-slate-500 dark:text-slate-400">Visibility</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as 'public' | 'followers')}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="public">Public</option>
                  <option value="followers">Followers</option>
                </select>
              </div>

              {saving && progress > 0 && progress < 100 && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-sky-600 transition-transform origin-left"
                      style={{ transform: `scaleX(${progress / 100})` }}
                    />
                  </div>
                  <p className="text-xs font-mono tabular-nums text-slate-500">Uploading {progress}%</p>
                </div>
              )}

              {errorMsg && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <p>{errorMsg}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-semibold transition-colors disabled:opacity-60"
              >
                {saving ? 'Sharing story...' : 'Share to Story'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Full-Screen Story Viewer */}
      {activeStory && activeIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Story viewer"
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setActiveIndex(null)}
            aria-label="Close story viewer"
            className="absolute top-4 right-4 z-10 p-2 rounded-full bg-white/10 hover:bg-white/20 text-white"
          >
            <X className="h-5 w-5" />
          </button>

          {activeIndex > 0 && (
            <button
              type="button"
              onClick={() => setActiveIndex(activeIndex - 1)}
              aria-label="Previous story"
              className="hidden sm:flex absolute left-6 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          {activeIndex < stories.length - 1 && (
            <button
              type="button"
              onClick={() => setActiveIndex(activeIndex + 1)}
              aria-label="Next story"
              className="hidden sm:flex absolute right-6 top-1/2 -translate-y-1/2 h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-white"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}

          <div className="relative w-full max-w-sm h-[80vh] max-h-[680px] rounded-3xl overflow-hidden bg-slate-900 flex flex-col">
            {/* Header */}
            <div className="absolute top-0 left-0 right-0 z-10 p-4 bg-gradient-to-b from-black/70 to-transparent flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setActiveIndex(null);
                  onOpenAuthor(activeStory.authorId);
                }}
                className="flex items-center gap-2.5 text-left min-w-0"
              >
                <Avatar src={activeStory.authorPhotoURL} name={activeStory.authorName} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate flex items-center gap-1.5">
                    <span className="truncate">{activeStory.authorName}</span>
                    {isDemoId(activeStory.id) && (
                      <span className="rounded bg-sky-500/30 border border-sky-400/50 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-200">
                        Demo
                      </span>
                    )}
                  </p>
                  <p className="text-xs text-white/75">
                    {formatTimeAgo(activeStory.createdAt?.toDate ? activeStory.createdAt.toDate() : null)}
                  </p>
                </div>
              </button>

              {activeStory.authorId === profile?.uid && (
                <button
                  type="button"
                  onClick={() => void handleDeleteActive()}
                  aria-label="Delete story"
                  className="p-2 rounded-full bg-black/40 hover:bg-rose-600/80 text-white transition-colors"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Body */}
            <div className="flex-1 flex items-center justify-center relative">
              {activeStory.mediaType === 'image' && activeStory.mediaUrl ? (
                <img
                  src={activeStory.mediaUrl}
                  alt={activeStory.caption || activeStory.authorName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : activeStory.mediaType === 'video' && activeStory.mediaUrl ? (
                <video
                  src={activeStory.mediaUrl}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-contain bg-black"
                />
              ) : (
                <div
                  className={`h-full w-full p-8 flex items-center justify-center ${bgClass(activeStory.bgPreset)}`}
                >
                  <p className="text-2xl font-display font-bold text-white text-center leading-snug">
                    {activeStory.caption}
                  </p>
                </div>
              )}
            </div>

            {/* Caption & Owner Viewers */}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 via-black/40 to-transparent space-y-2">
              {activeStory.mediaType !== 'text' && activeStory.caption && (
                <p className="text-sm text-white leading-snug">{activeStory.caption}</p>
              )}

              {activeStory.authorId === profile?.uid && (
                <button
                  type="button"
                  onClick={() => void handleLoadViewers()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white"
                >
                  <Eye className="h-4 w-4" />
                  <span className="tabular-nums">{activeStory.viewsCount}</span> views
                </button>
              )}

              {showViewers && (
                <div className="max-h-36 overflow-y-auto rounded-xl bg-black/80 p-3 space-y-2">
                  {viewers.length === 0 ? (
                    <p className="text-xs text-white/70">No viewers recorded yet.</p>
                  ) : (
                    viewers.map((v) => (
                      <div key={v.uid} className="flex items-center gap-2 text-white text-xs">
                        <Avatar src={v.photoURL} name={v.displayName} size="xs" />
                        <span className="font-medium truncate">{v.displayName}</span>
                        <span className="text-white/60 font-mono truncate">@{v.username}</span>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* Mobile Prev/Next controls */}
              <div className="flex sm:hidden items-center justify-between pt-1">
                <button
                  type="button"
                  disabled={activeIndex === 0}
                  onClick={() => setActiveIndex(activeIndex - 1)}
                  className="px-3 py-1.5 rounded-lg bg-white/15 text-white text-xs disabled:opacity-30"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={activeIndex >= stories.length - 1}
                  onClick={() => setActiveIndex(activeIndex + 1)}
                  className="px-3 py-1.5 rounded-lg bg-white/15 text-white text-xs disabled:opacity-30"
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
