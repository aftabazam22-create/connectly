import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  Video,
  Film,
  Globe,
  Users,
  Lock,
  X,
  AlertCircle,
  Palette,
  BarChart2,
  Smile,
  MapPin,
  UserPlus,
  AlertTriangle,
  Eye,
  Save,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Ban,
} from 'lucide-react';
import { UploadTask } from 'firebase/storage';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import { createPost } from '../lib/socialService';
import {
  deleteStorageObject,
  formatBytes,
  formatVideoLimitLabel,
  isStorageSetupError,
  resolveMediaMimeType,
  UploadedMedia,
  uploadMediaFile,
} from '../lib/storageService';
import { extractHashtags, parseStructuredError, sanitizeUrl } from '../lib/validation';
import { StorageSetupBanner } from './StorageSetupBanner';
import {
  DEFAULT_MEDIA_SETTINGS,
  FEELING_OPTIONS,
  MediaKind,
  MediaSettingsConfig,
  POST_BG_PRESETS,
  PostMediaMeta,
  PostPollData,
  PostVisibility,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/connectly';

interface PostComposerProps {
  defaultIsReel?: boolean;
  placeholder?: string;
  directory?: UserProfile[];
  mediaSettings?: MediaSettingsConfig;
  onCreated?: () => void;
}

interface PendingFile {
  id: string;
  file: File;
  previewUrl: string;
  kind: MediaKind;
  altText: string;
  caption: string;
  uploaded?: UploadedMedia;
}

const DRAFT_KEY = 'connectly_post_draft_v1';

interface SavedDraft {
  content: string;
  visibility: PostVisibility;
  feeling: string;
  locationLabel: string;
  backgroundStyle: string;
  contentWarning: string;
  pollEnabled: boolean;
  pollQuestion: string;
  pollOptions: string[];
  pollHours: number;
}

export const PostComposer: React.FC<PostComposerProps> = ({
  defaultIsReel = false,
  placeholder,
  directory = [],
  mediaSettings = DEFAULT_MEDIA_SETTINGS,
  onCreated,
}) => {
  const { profile, notify } = useAuth();
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<PostVisibility>('public');
  const [isReel, setIsReel] = useState(defaultIsReel);
  const [pending, setPending] = useState<PendingFile[]>([]);

  // Rich post tools
  const [activeTool, setActiveTool] = useState<
    'none' | 'bg' | 'poll' | 'feeling' | 'location' | 'tag' | 'cw'
  >('none');
  const [backgroundStyle, setBackgroundStyle] = useState('');
  const [feeling, setFeeling] = useState('');
  const [locationLabel, setLocationLabel] = useState('');
  const [contentWarning, setContentWarning] = useState('');
  const [taggedUsers, setTaggedUsers] = useState<UserProfile[]>([]);
  const [tagQuery, setTagQuery] = useState('');

  // Poll state
  const [pollEnabled, setPollEnabled] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollHours, setPollHours] = useState(24);

  // Upload & UX state
  const [progress, setProgress] = useState(0);
  const [bytesInfo, setBytesInfo] = useState('');
  const [posting, setPosting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsStorageSetup, setNeedsStorageSetup] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);

  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const vidInputRef = useRef<HTMLInputElement | null>(null);
  const activeTaskRef = useRef<UploadTask | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) setHasDraft(true);
    } catch {
      // ignore storage access errors
    }
  }, []);

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      pending.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const detectedLink = useMemo(() => {
    const match = content.match(/https?:\/\/[^\s]+/i);
    return match ? sanitizeUrl(match[0], 500) : '';
  }, [content]);

  const currentHashtags = useMemo(
    () => extractHashtags(content, VALIDATION_LIMITS.POST_HASHTAGS_MAX),
    [content],
  );

  const filteredTagMembers = useMemo(() => {
    const q = tagQuery.trim().toLowerCase();
    return directory
      .filter(
        (m) =>
          m.uid !== profile?.uid &&
          !taggedUsers.some((t) => t.uid === m.uid) &&
          (!q ||
            m.displayName.toLowerCase().includes(q) ||
            m.username.toLowerCase().includes(q)),
      )
      .slice(0, 6);
  }, [directory, profile?.uid, taggedUsers, tagQuery]);

  if (!profile) return null;

  const hasLargeVideo = pending.some(
    (p) => p.kind === 'video' && p.file.size > 200 * 1024 * 1024,
  );

  const handleSaveDraft = () => {
    const draft: SavedDraft = {
      content,
      visibility,
      feeling,
      locationLabel,
      backgroundStyle,
      contentWarning,
      pollEnabled,
      pollQuestion,
      pollOptions,
      pollHours,
    };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      setHasDraft(true);
      notify('Draft saved locally on this device.', 'info');
    } catch {
      notify('Could not save draft in browser storage.', 'error');
    }
  };

  const handleRestoreDraft = () => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const d = JSON.parse(raw) as SavedDraft;
      setContent(d.content || '');
      setVisibility(d.visibility || 'public');
      setFeeling(d.feeling || '');
      setLocationLabel(d.locationLabel || '');
      setBackgroundStyle(d.backgroundStyle || '');
      setContentWarning(d.contentWarning || '');
      setPollEnabled(Boolean(d.pollEnabled));
      setPollQuestion(d.pollQuestion || '');
      setPollOptions(Array.isArray(d.pollOptions) && d.pollOptions.length >= 2 ? d.pollOptions : ['', '']);
      setPollHours(d.pollHours || 24);
      notify('Draft restored.', 'success');
    } catch {
      notify('Saved draft could not be read.', 'error');
    }
  };

  const clearDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
    setHasDraft(false);
  };

  const handlePickFiles = (e: React.ChangeEvent<HTMLInputElement>, forceVideo = false) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setErrorMsg(null);

    const remaining = VALIDATION_LIMITS.POST_MEDIA_MAX - pending.length;
    if (remaining <= 0) {
      setErrorMsg(`You can attach up to ${VALIDATION_LIMITS.POST_MEDIA_MAX} files per post.`);
      return;
    }

    const added: PendingFile[] = [];
    for (const file of files.slice(0, remaining)) {
      const mime = resolveMediaMimeType(file);
      const isVid = mime.startsWith('video/') || forceVideo;
      if (isVid && mediaSettings.maxVideoSizeMB > 0) {
        const limitBytes = mediaSettings.maxVideoSizeMB * 1024 * 1024;
        if (file.size > limitBytes) {
          setErrorMsg(
            `"${file.name}" is ${formatBytes(file.size)}, exceeding the current ${formatVideoLimitLabel(mediaSettings.maxVideoSizeMB)} limit.`,
          );
          continue;
        }
      }
      added.push({
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: URL.createObjectURL(file),
        kind: isVid ? 'video' : 'image',
        altText: '',
        caption: '',
      });
    }

    if (added.length > 0) {
      setPending((prev) => [...prev, ...added]);
      setBackgroundStyle(''); // backgrounds apply to text-only posts
      if (forceVideo) setIsReel(true);
    }
    e.target.value = '';
  };

  const removePending = (idx: number) => {
    setPending((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const movePending = (idx: number, dir: -1 | 1) => {
    setPending((prev) => {
      const next = [...prev];
      const swap = idx + dir;
      if (swap < 0 || swap >= next.length) return prev;
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
  };

  const handleCancelUpload = () => {
    activeTaskRef.current?.cancel();
    activeTaskRef.current = null;
    setPosting(false);
    setProgress(0);
    setBytesInfo('');
    setErrorMsg('Upload canceled. Your attachments are kept so you can retry.');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setNeedsStorageSetup(false);

    const validPollOpts = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (pollEnabled) {
      if (!pollQuestion.trim()) {
        setErrorMsg('Enter a poll question or disable the poll.');
        return;
      }
      if (validPollOpts.length < 2) {
        setErrorMsg('Add at least two answer choices for your poll.');
        return;
      }
    }

    if (!content.trim() && pending.length === 0 && !pollEnabled) {
      setErrorMsg('Write something, add a poll, or attach a photo/video before publishing.');
      return;
    }

    setPosting(true);
    setProgress(0);
    setBytesInfo('');
    const newlyUploadedPaths: string[] = [];
    let firestoreCommitted = false;

    try {
      const mediaUrls: string[] = [];
      const mediaTypes: MediaKind[] = [];
      const mediaMeta: PostMediaMeta[] = [];

      for (let i = 0; i < pending.length; i += 1) {
        const item = pending[i];
        // Reuse already-uploaded media on retry so successful files are never duplicated
        let uploaded = item.uploaded;
        if (!uploaded) {
          uploaded = await uploadMediaFile(
            'posts',
            profile.uid,
            item.file,
            true,
            undefined,
            {
              maxVideoMB: mediaSettings.maxVideoSizeMB,
              maxImageMB: mediaSettings.maxImageSizeMB,
              onTaskCreated: (task) => {
                activeTaskRef.current = task;
              },
              onProgressDetail: ({ percent, bytesTransferred, totalBytes }) => {
                const overall = Math.round(((i + percent / 100) / pending.length) * 100);
                setProgress(overall);
                setBytesInfo(
                  `File ${i + 1}/${pending.length}: ${formatBytes(bytesTransferred)} / ${formatBytes(totalBytes)}`,
                );
              },
            },
          );
          activeTaskRef.current = null;
          newlyUploadedPaths.push(uploaded.storagePath);
          const savedUploaded = uploaded;
          setPending((prev) =>
            prev.map((p) => (p.id === item.id ? { ...p, uploaded: savedUploaded } : p)),
          );
        }

        mediaUrls.push(uploaded.url);
        mediaTypes.push(uploaded.type);
        mediaMeta.push({
          url: uploaded.url,
          storagePath: uploaded.storagePath,
          mediaType: uploaded.type,
          contentType: uploaded.contentType,
          altText: item.altText.trim().slice(0, VALIDATION_LIMITS.POST_ALT_TEXT_MAX),
          caption: item.caption.trim().slice(0, VALIDATION_LIMITS.POST_VIDEO_CAPTION_MAX),
          sizeBytes: uploaded.sizeBytes,
          durationSeconds: uploaded.durationSeconds,
        });
      }

      const pollData: PostPollData | null =
        pollEnabled && pollQuestion.trim() && validPollOpts.length >= 2
          ? {
              question: pollQuestion.trim().slice(0, VALIDATION_LIMITS.POLL_QUESTION_MAX),
              options: validPollOpts.slice(0, VALIDATION_LIMITS.POLL_OPTIONS_MAX).map((label, idx) => ({
                id: `opt_${idx}`,
                label: label.slice(0, VALIDATION_LIMITS.POLL_OPTION_MAX),
                votes: 0,
              })),
              expiresAtMs: pollHours > 0 ? Date.now() + pollHours * 3600 * 1000 : 0,
            }
          : null;

      await createPost({
        author: profile,
        content,
        mediaUrls,
        mediaTypes,
        mediaMeta,
        visibility,
        isReel: isReel && mediaTypes.includes('video'),
        feeling: feeling.trim(),
        locationLabel: locationLabel.trim(),
        backgroundStyle: pending.length === 0 ? backgroundStyle : '',
        contentWarning: contentWarning.trim(),
        taggedUserIds: taggedUsers.map((u) => u.uid),
        taggedUserNames: taggedUsers.map((u) => u.displayName),
        linkUrl: detectedLink,
        poll: pollData,
      });
      firestoreCommitted = true;

      pending.forEach((p) => URL.revokeObjectURL(p.previewUrl));
      setPending([]);
      setContent('');
      setFeeling('');
      setLocationLabel('');
      setBackgroundStyle('');
      setContentWarning('');
      setTaggedUsers([]);
      setPollEnabled(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      setActiveTool('none');
      setProgress(0);
      setBytesInfo('');
      setPreviewOpen(false);
      setNeedsStorageSetup(false);
      clearDraft();
      if (!defaultIsReel) setIsReel(false);
      notify(isReel && mediaTypes.includes('video') ? 'Reel published with original audio.' : 'Post published.', 'success');
      onCreated?.();
    } catch (err) {
      activeTaskRef.current = null;
      // Clean up orphaned Storage objects only if the upload succeeded but the Firestore write failed
      if (!firestoreCommitted && newlyUploadedPaths.length > 0) {
        newlyUploadedPaths.forEach((path) => void deleteStorageObject(path));
        setPending((prev) => prev.map((p) => ({ ...p, uploaded: undefined })));
      }
      setNeedsStorageSetup(isStorageSetupError(err));
      setErrorMsg(parseStructuredError(err).message);
    } finally {
      setPosting(false);
    }
  };

  const activeBgPreset = POST_BG_PRESETS.find((b) => b.id === backgroundStyle);

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3.5"
    >
      {/* Top row: Avatar, Name, Audience, Draft controls */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Avatar src={profile.photoURL} name={profile.displayName} size="sm" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
              {profile.displayName}
              {feeling && (
                <span className="font-normal text-slate-500 dark:text-slate-400">
                  {' '}— {feeling}
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <div className="relative inline-flex items-center">
                {visibility === 'public' ? (
                  <Globe className="h-3 w-3 text-sky-500 absolute left-2 pointer-events-none" />
                ) : visibility === 'followers' ? (
                  <Users className="h-3 w-3 text-sky-500 absolute left-2 pointer-events-none" />
                ) : (
                  <Lock className="h-3 w-3 text-slate-400 absolute left-2 pointer-events-none" />
                )}
                <select
                  aria-label="Post audience"
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as PostVisibility)}
                  className="pl-6 pr-2 py-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                >
                  <option value="public">Public</option>
                  <option value="followers">Followers / Friends</option>
                  <option value="private">Only Me</option>
                </select>
              </div>
              {locationLabel && (
                <span className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-0.5">
                  <MapPin className="h-3 w-3" /> {locationLabel}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {hasDraft && !content && (
            <button
              type="button"
              onClick={handleRestoreDraft}
              className="text-[11px] font-medium text-sky-600 dark:text-sky-400 hover:underline px-2 py-1"
            >
              Restore draft
            </button>
          )}
          {(content.trim() || pollQuestion.trim()) && (
            <button
              type="button"
              onClick={handleSaveDraft}
              title="Save draft locally"
              aria-label="Save draft"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Save className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Main Textarea (renders selected gradient background for text-only posts) */}
      <div
        className={`rounded-xl transition-colors ${
          activeBgPreset?.className && pending.length === 0
            ? `${activeBgPreset.className} p-5 min-h-[140px] flex items-center`
            : ''
        }`}
      >
        <textarea
          rows={activeBgPreset?.className && pending.length === 0 ? 3 : 3}
          maxLength={VALIDATION_LIMITS.POST_CONTENT_MAX}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            placeholder || `Share a thought, photo, video, or poll...`
          }
          className={`w-full rounded-xl px-3.5 py-2.5 focus:outline-none resize-none ${
            activeBgPreset?.className && pending.length === 0
              ? 'bg-transparent text-center font-display font-bold text-xl text-white placeholder:text-white/70'
              : 'bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500'
          }`}
        />
      </div>

      {/* Character guidance + detected tags/link */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          {currentHashtags.slice(0, 4).map((t) => (
            <span key={t} className="text-sky-600 dark:text-sky-400 font-mono">
              #{t}
            </span>
          ))}
          {taggedUsers.length > 0 && (
            <span className="text-slate-500 dark:text-slate-400">
              Tagged: {taggedUsers.map((u) => `@${u.username}`).join(', ')}
            </span>
          )}
          {contentWarning && (
            <span className="text-amber-600 dark:text-amber-400 inline-flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" /> CW: {contentWarning}
            </span>
          )}
        </div>
        <span className="font-mono tabular-nums">
          {content.length}/{VALIDATION_LIMITS.POST_CONTENT_MAX}
        </span>
      </div>

      {detectedLink && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 px-3 py-2 text-xs text-sky-600 dark:text-sky-400 truncate">
          Link detected: <span className="font-mono">{detectedLink}</span>
        </div>
      )}

      {/* Expandable Tool Panels */}
      {activeTool === 'bg' && pending.length === 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2">
          <p className="text-[11px] font-medium text-slate-500">Background for text-only post</p>
          <div className="flex flex-wrap gap-2">
            {POST_BG_PRESETS.map((preset) => (
              <button
                key={preset.id || 'none'}
                type="button"
                onClick={() => setBackgroundStyle(preset.id)}
                className={`h-8 px-3 rounded-lg text-[11px] font-semibold border transition-all ${
                  preset.className ? `${preset.className} text-white` : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                } ${
                  backgroundStyle === preset.id
                    ? 'ring-2 ring-sky-500 border-sky-500'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTool === 'feeling' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500">Feeling or activity</p>
            {feeling && (
              <button
                type="button"
                onClick={() => setFeeling('')}
                className="text-[11px] text-rose-500 hover:underline"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FEELING_OPTIONS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFeeling(f)}
                className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                  feeling === f
                    ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTool === 'location' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2">
          <p className="text-[11px] font-medium text-slate-500">
            Optional location label (never collected automatically via GPS)
          </p>
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.POST_LOCATION_MAX}
            value={locationLabel}
            onChange={(e) => setLocationLabel(e.target.value)}
            placeholder="e.g. Dhaka, Bangladesh"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
        </div>
      )}

      {activeTool === 'tag' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3 space-y-2">
          <p className="text-[11px] font-medium text-slate-500">Tag CONNECTLY members</p>
          <input
            type="text"
            value={tagQuery}
            onChange={(e) => setTagQuery(e.target.value)}
            placeholder="Search by name or @username..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          {taggedUsers.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {taggedUsers.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => setTaggedUsers((prev) => prev.filter((x) => x.uid !== u.uid))}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-xs"
                >
                  @{u.username} <X className="h-3 w-3" />
                </button>
              ))}
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-1.5">
            {filteredTagMembers.map((m) => (
              <button
                key={m.uid}
                type="button"
                onClick={() => setTaggedUsers((prev) => [...prev.slice(0, 9), m])}
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-800 text-left text-xs"
              >
                <Avatar src={m.photoURL} name={m.displayName} size="xs" />
                <span className="truncate font-medium">{m.displayName}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTool === 'cw' && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2">
          <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
            Optional content warning (hides post body until viewer clicks reveal)
          </p>
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.POST_CONTENT_WARNING_MAX}
            value={contentWarning}
            onChange={(e) => setContentWarning(e.target.value)}
            placeholder="e.g. Spoilers, flashing visuals..."
            className="w-full rounded-lg border border-amber-300 dark:border-amber-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
        </div>
      )}

      {pollEnabled && (
        <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/40 dark:bg-sky-950/25 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">Poll Builder</p>
            <button
              type="button"
              onClick={() => setPollEnabled(false)}
              className="text-xs text-slate-500 hover:text-rose-500"
            >
              Remove poll
            </button>
          </div>
          <input
            type="text"
            maxLength={VALIDATION_LIMITS.POLL_QUESTION_MAX}
            value={pollQuestion}
            onChange={(e) => setPollQuestion(e.target.value)}
            placeholder="Ask a question..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium"
          />
          <div className="space-y-1.5">
            {pollOptions.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.POLL_OPTION_MAX}
                  value={opt}
                  onChange={(e) =>
                    setPollOptions((prev) =>
                      prev.map((v, i) => (i === idx ? e.target.value : v)),
                    )
                  }
                  placeholder={`Choice ${idx + 1}`}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                />
                {pollOptions.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove option"
                    className="p-1.5 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            {pollOptions.length < VALIDATION_LIMITS.POLL_OPTIONS_MAX ? (
              <button
                type="button"
                onClick={() => setPollOptions((prev) => [...prev, ''])}
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add choice
              </button>
            ) : (
              <span />
            )}
            <select
              aria-label="Poll duration"
              value={pollHours}
              onChange={(e) => setPollHours(Number(e.target.value))}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[11px]"
            >
              <option value={6}>Ends in 6h</option>
              <option value={24}>Ends in 24h</option>
              <option value={72}>Ends in 3 days</option>
              <option value={168}>Ends in 7 days</option>
              <option value={0}>No expiry</option>
            </select>
          </div>
        </div>
      )}

      {/* Media Attachments Preview with Reorder & Alt Text / Caption */}
      {pending.length > 0 && (
        <div className="space-y-2.5">
          <div className={`grid gap-2.5 ${pending.length > 1 ? 'sm:grid-cols-2' : 'grid-cols-1'}`}>
            {pending.map((item, idx) => (
              <div
                key={item.id}
                className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex flex-col"
              >
                <div className="relative bg-black">
                  {item.kind === 'video' ? (
                    <video src={item.previewUrl} controls playsInline className="w-full max-h-64 object-contain" />
                  ) : (
                    <img src={item.previewUrl} alt="Upload preview" className="w-full h-48 object-cover" />
                  )}
                  <div className="absolute top-2 right-2 flex items-center gap-1">
                    {pending.length > 1 && idx > 0 && (
                      <button
                        type="button"
                        onClick={() => movePending(idx, -1)}
                        aria-label="Move earlier"
                        className="p-1.5 rounded-full bg-black/70 text-white hover:bg-sky-600"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {pending.length > 1 && idx < pending.length - 1 && (
                      <button
                        type="button"
                        onClick={() => movePending(idx, 1)}
                        aria-label="Move later"
                        className="p-1.5 rounded-full bg-black/70 text-white hover:bg-sky-600"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removePending(idx)}
                      aria-label="Remove attachment"
                      className="p-1.5 rounded-full bg-black/70 text-white hover:bg-rose-600"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-mono text-white">
                    {formatBytes(item.file.size)}
                    {item.kind === 'video' ? ' · original audio' : ''}
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={item.kind === 'video' ? VALIDATION_LIMITS.POST_VIDEO_CAPTION_MAX : VALIDATION_LIMITS.POST_ALT_TEXT_MAX}
                  value={item.kind === 'video' ? item.caption : item.altText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPending((prev) =>
                      prev.map((p, i) =>
                        i === idx
                          ? item.kind === 'video'
                            ? { ...p, caption: val }
                            : { ...p, altText: val }
                          : p,
                      ),
                    );
                  }}
                  placeholder={item.kind === 'video' ? 'Optional video caption / description...' : 'Optional alt text for accessibility...'}
                  className="w-full px-3 py-2 text-[11px] bg-transparent border-t border-slate-200 dark:border-slate-800 focus:outline-none"
                />
              </div>
            ))}
          </div>

          {hasLargeVideo && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 rounded-xl px-3 py-2">
              Large video selected ({formatBytes(pending.find((p) => p.kind === 'video')!.file.size)}). Upload streams in resumable chunks preserving the original audio track — keep this tab open on a stable connection.
            </p>
          )}
        </div>
      )}

      {/* Upload Progress + Cancel */}
      {posting && progress > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
              Uploading {progress}% {bytesInfo ? `· ${bytesInfo}` : ''}
            </span>
            <button
              type="button"
              onClick={handleCancelUpload}
              className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 font-medium hover:underline"
            >
              <Ban className="h-3.5 w-3.5" /> Cancel
            </button>
          </div>
          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-sky-600 transition-transform origin-left"
              style={{ transform: `scaleX(${Math.max(0.02, progress / 100)})` }}
            />
          </div>
        </div>
      )}

      {errorMsg && needsStorageSetup && (
        <StorageSetupBanner compact errorMessage={errorMsg} />
      )}
      {errorMsg && !needsStorageSetup && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2.5 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      {/* Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-0.5">
          <button
            type="button"
            onClick={() => imgInputRef.current?.click()}
            title="Attach photos"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Image className="h-4 w-4 text-emerald-500" />
            <span className="hidden sm:inline">Photo</span>
          </button>
          <button
            type="button"
            onClick={() => vidInputRef.current?.click()}
            title={`Attach video (max ${formatVideoLimitLabel(mediaSettings.maxVideoSizeMB)})`}
            className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Video className="h-4 w-4 text-sky-500" />
            <span className="hidden sm:inline">Video</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsReel((v) => !v);
              if (!pending.some((p) => p.kind === 'video')) vidInputRef.current?.click();
            }}
            title="Publish as Reel"
            className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-medium ${
              isReel
                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Film className="h-4 w-4 text-cyan-500" />
            <span className="hidden sm:inline">Reel</span>
          </button>
          <button
            type="button"
            onClick={() => setPollEnabled((v) => !v)}
            title="Add poll"
            className={`p-2 rounded-xl ${
              pollEnabled
                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <BarChart2 className="h-4 w-4" />
          </button>
          {pending.length === 0 && (
            <button
              type="button"
              onClick={() => setActiveTool((t) => (t === 'bg' ? 'none' : 'bg'))}
              title="Text background"
              className={`p-2 rounded-xl ${
                activeTool === 'bg' || backgroundStyle
                  ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                  : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Palette className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTool((t) => (t === 'feeling' ? 'none' : 'feeling'))}
            title="Feeling / activity"
            className={`p-2 rounded-xl ${
              activeTool === 'feeling' || feeling
                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Smile className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTool((t) => (t === 'location' ? 'none' : 'location'))}
            title="Optional location label"
            className={`p-2 rounded-xl ${
              activeTool === 'location' || locationLabel
                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <MapPin className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTool((t) => (t === 'tag' ? 'none' : 'tag'))}
            title="Tag people"
            className={`p-2 rounded-xl ${
              activeTool === 'tag' || taggedUsers.length > 0
                ? 'bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <UserPlus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setActiveTool((t) => (t === 'cw' ? 'none' : 'cw'))}
            title="Content warning"
            className={`p-2 rounded-xl ${
              activeTool === 'cw' || contentWarning
                ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
          </button>

          <input
            ref={imgInputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => handlePickFiles(e, false)}
            className="hidden"
          />
          <input
            ref={vidInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/x-matroska,video/3gpp,video/x-m4v,video/ogg,video/mpeg,.mp4,.mov,.webm,.mkv,.3gp,.m4v"
            onChange={(e) => handlePickFiles(e, true)}
            className="hidden"
          />
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <span className="hidden md:inline text-[11px] text-slate-400 font-mono">
            Max video: {formatVideoLimitLabel(mediaSettings.maxVideoSizeMB)}
          </span>
          {(content.trim() || pending.length > 0 || pollEnabled) && (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Preview post"
              aria-label="Preview post"
            >
              <Eye className="h-4 w-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={posting || (!content.trim() && pending.length === 0 && !pollEnabled)}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {posting ? 'Publishing...' : isReel && pending.some((p) => p.kind === 'video') ? 'Publish Reel' : 'Publish'}
          </button>
        </div>
      </div>

      {/* Preview Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Post Preview
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center gap-2.5">
                <Avatar src={profile.photoURL} name={profile.displayName} size="sm" />
                <div>
                  <p className="text-sm font-semibold">
                    {profile.displayName} {feeling ? `— ${feeling}` : ''}
                  </p>
                  <p className="text-xs text-slate-500 capitalize">
                    {visibility} {locationLabel ? `· ${locationLabel}` : ''}
                  </p>
                </div>
              </div>
              {activeBgPreset?.className && pending.length === 0 ? (
                <div className={`${activeBgPreset.className} rounded-xl p-8 text-center font-display font-bold text-xl text-white`}>
                  {content || 'Your post text'}
                </div>
              ) : (
                content && <p className="text-sm whitespace-pre-wrap break-words">{content}</p>
              )}
              {pollEnabled && pollQuestion && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 space-y-1.5">
                  <p className="text-xs font-semibold">{pollQuestion}</p>
                  {pollOptions.filter(Boolean).map((o, i) => (
                    <div key={i} className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs">
                      {o}
                    </div>
                  ))}
                </div>
              )}
              {pending.length > 0 && (
                <p className="text-xs text-slate-500">
                  {pending.length} media attachment{pending.length === 1 ? '' : 's'} ready (original audio preserved for videos).
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold"
            >
              Back to editor
            </button>
          </div>
        </div>
      )}
    </form>
  );
};
