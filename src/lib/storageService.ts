import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
  UploadTask,
} from 'firebase/storage';
import { auth, storage } from './firebase';
import { VALIDATION_LIMITS } from '../types/connectly';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const HEIC_TYPES = ['image/heic', 'image/heif'];
const VIDEO_TYPES = [
  'video/mp4',
  'video/webm',
  'video/quicktime',
  'video/x-matroska',
  'video/3gpp',
  'video/x-m4v',
  'video/ogg',
  'video/mpeg',
];

const VIDEO_EXT_MIME: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/x-m4v',
  webm: 'video/webm',
  mov: 'video/quicktime',
  qt: 'video/quicktime',
  mkv: 'video/x-matroska',
  '3gp': 'video/3gpp',
  ogv: 'video/ogg',
  ogg: 'video/ogg',
  mpeg: 'video/mpeg',
  mpg: 'video/mpeg',
};

const IMAGE_EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  heic: 'image/heic',
  heif: 'image/heif',
};

export type StorageFolder =
  | 'profile'
  | 'cover'
  | 'posts'
  | 'stories'
  | 'avatars'
  | 'covers'
  | 'messages';

export interface UploadProgressDetail {
  percent: number;
  bytesTransferred: number;
  totalBytes: number;
}

export interface UploadedMedia {
  url: string;
  storagePath: string;
  type: 'image' | 'video';
  contentType: string;
  sizeBytes: number;
  durationSeconds: number;
}

export interface UploadMediaOptions {
  /** 0 = no client-side size limit (unlimited); otherwise max MB for videos */
  maxVideoMB?: number;
  maxImageMB?: number;
  onProgressDetail?: (detail: UploadProgressDetail) => void;
  onTaskCreated?: (task: UploadTask) => void;
}

export class StorageUploadError extends Error {
  code: string;
  needsConsoleSetup: boolean;

  constructor(message: string, code: string, needsConsoleSetup = false) {
    super(message);
    this.name = 'StorageUploadError';
    this.code = code;
    this.needsConsoleSetup = needsConsoleSetup;
  }
}

export function isStorageSetupError(err: unknown): boolean {
  if (err instanceof StorageUploadError) return err.needsConsoleSetup;
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('firebase storage is enabled') ||
    msg.includes('storage/bucket-not-found') ||
    msg.includes('storage/unknown') ||
    msg.includes('storage/unauthorized') ||
    msg.includes('storage setup') ||
    msg.includes('storage rules')
  );
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, i);
  return `${value >= 100 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function formatVideoLimitLabel(maxVideoMB: number): string {
  if (!maxVideoMB || maxVideoMB <= 0) return 'Unlimited';
  if (maxVideoMB >= 1024) {
    const gb = maxVideoMB / 1024;
    return `${gb % 1 === 0 ? gb.toFixed(0) : gb.toFixed(1)} GB (${maxVideoMB.toLocaleString()} MB)`;
  }
  return `${maxVideoMB.toLocaleString()} MB`;
}

/**
 * Resolves a canonical MIME type even when mobile browsers (e.g. Android Chrome)
 * send an empty file.type or a codec-qualified string like "video/mp4; codecs=...".
 */
export function resolveMediaMimeType(file: File): string {
  const baseType = (file.type || '').split(';')[0].trim().toLowerCase();
  if (
    baseType &&
    (IMAGE_TYPES.includes(baseType) ||
      VIDEO_TYPES.includes(baseType) ||
      HEIC_TYPES.includes(baseType))
  ) {
    return baseType;
  }
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  if (VIDEO_EXT_MIME[ext]) return VIDEO_EXT_MIME[ext];
  if (IMAGE_EXT_MIME[ext]) return IMAGE_EXT_MIME[ext];
  return baseType;
}

export function validateMediaFile(
  file: File,
  allowVideo = true,
  maxVideoMB: number = VALIDATION_LIMITS.DEFAULT_MAX_VIDEO_MB,
  maxImageMB: number = VALIDATION_LIMITS.DEFAULT_MAX_IMAGE_MB,
):
  | { ok: true; kind: 'image' | 'video'; contentType: string }
  | { ok: false; error: string } {
  const contentType = resolveMediaMimeType(file);
  if (HEIC_TYPES.includes(contentType)) {
    return {
      ok: false,
      error:
        'HEIC/HEIF photos are not supported reliably in all browsers yet. Please save or export this photo as JPG, PNG, or WebP from your gallery and try again.',
    };
  }

  const isImage = IMAGE_TYPES.includes(contentType);
  const isVideo = VIDEO_TYPES.includes(contentType);

  if (!isImage && !(allowVideo && isVideo)) {
    return {
      ok: false,
      error: allowVideo
        ? 'Unsupported file type. Use JPG, PNG, WebP, GIF, MP4, WebM, MOV, MKV, M4V, or 3GP.'
        : 'Unsupported image type. Use JPG, PNG, WebP, or GIF.',
    };
  }

  if (isImage && maxImageMB > 0 && file.size > maxImageMB * 1024 * 1024) {
    return {
      ok: false,
      error: `Image is ${formatBytes(file.size)}. Please choose an image ${maxImageMB} MB or smaller.`,
    };
  }
  if (isVideo && maxVideoMB > 0 && file.size > maxVideoMB * 1024 * 1024) {
    return {
      ok: false,
      error: `This video is ${formatBytes(file.size)}, which exceeds the current limit of ${formatVideoLimitLabel(maxVideoMB)}. An admin can raise this limit anytime.`,
    };
  }
  return { ok: true, kind: isVideo ? 'video' : 'image', contentType };
}

/**
 * Safely reads video duration from local file metadata without transcoding or stripping audio.
 */
export function probeLocalVideoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    let settled = false;
    const done = (val: number) => {
      if (settled) return;
      settled = true;
      resolve(Number.isFinite(val) && val > 0 ? Math.round(val) : 0);
    };
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    const timer = window.setTimeout(() => {
      URL.revokeObjectURL(url);
      done(0);
    }, 3500);

    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = video.duration;
      URL.revokeObjectURL(url);
      done(dur);
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      URL.revokeObjectURL(url);
      done(0);
    };
    video.src = url;
  });
}

function safeFileName(name: string, contentType: string): string {
  const rawExt = name.split('.').pop()?.toLowerCase().replace(/[^a-z0-9]/g, '') || '';
  const fallbackExt = contentType.split('/')[1]?.replace('jpeg', 'jpg').replace('quicktime', 'mov') || 'bin';
  const ext = rawExt && rawExt.length <= 5 ? rawExt : fallbackExt;
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 12);
  return `${Date.now()}_${rand}.${ext}`;
}

function buildStoragePath(folder: StorageFolder, ownerScope: string, fileName: string): string {
  if (folder === 'messages') {
    return `messages/${ownerScope}/${fileName}`;
  }
  const currentUid = auth.currentUser?.uid;
  if (!currentUid) {
    throw new StorageUploadError(
      'You must be signed in to upload media.',
      'storage/unauthenticated',
      false,
    );
  }
  // Always scope user-owned uploads to the authenticated UID, never trusting a client-supplied UID.
  const mappedSubfolder =
    folder === 'avatars'
      ? 'profile'
      : folder === 'covers'
      ? 'cover'
      : folder;
  return `users/${currentUid}/${mappedSubfolder}/${fileName}`;
}

function mapStorageError(error: { code?: string; message?: string }): StorageUploadError {
  const code = error.code || 'storage/unknown';
  switch (code) {
    case 'storage/unauthenticated':
      return new StorageUploadError(
        'Please sign in with a verified email before uploading media.',
        code,
        false,
      );
    case 'storage/unauthorized':
      return new StorageUploadError(
        'Upload was denied by Firebase Storage rules (storage/unauthorized). Verify your email and publish the updated storage.rules in your Firebase Console.',
        code,
        true,
      );
    case 'storage/bucket-not-found':
    case 'storage/project-not-found':
      return new StorageUploadError(
        'Firebase Storage bucket was not found. Enable Build → Storage in your Firebase Console for this project and verify your bucket config.',
        code,
        true,
      );
    case 'storage/canceled':
      return new StorageUploadError('Upload canceled.', code, false);
    case 'storage/retry-limit-exceeded':
      return new StorageUploadError(
        'Upload timed out due to a slow or unstable network connection. Please retry.',
        code,
        false,
      );
    case 'storage/quota-exceeded':
      return new StorageUploadError(
        'Firebase Storage quota has been exceeded for this project. Check your Firebase billing plan or storage usage.',
        code,
        true,
      );
    case 'storage/invalid-checksum':
      return new StorageUploadError(
        'The uploaded file was corrupted during transfer. Please retry.',
        code,
        false,
      );
    case 'storage/unknown':
    default:
      return new StorageUploadError(
        `Media uploads need Firebase Storage setup (${code}). Open Build → Storage in your Firebase Console, click Get started, and publish storage.rules. Text-only posts still work right now.`,
        code,
        true,
      );
  }
}

/**
 * Best-effort cleanup of an uploaded Storage object (e.g., if the Firestore write fails afterward
 * or when a user removes/replaces their profile photo).
 */
export async function deleteStorageObject(storagePath: string): Promise<void> {
  if (!storagePath || storagePath.startsWith('http') || storagePath.startsWith('blob:')) return;
  try {
    await deleteObject(ref(storage, storagePath));
  } catch {
    // Non-fatal cleanup; never block primary user action if old object was already removed
  }
}

/**
 * Uploads the ORIGINAL binary File directly via Firebase Storage resumable upload.
 * Preserves audio tracks bit-for-bit (never transcodes, re-encodes, or strips audio).
 */
export function uploadMediaFile(
  folder: StorageFolder,
  ownerScope: string,
  file: File,
  allowVideo = true,
  onProgress?: (percent: number) => void,
  options?: UploadMediaOptions,
): Promise<UploadedMedia> {
  return new Promise(async (resolve, reject) => {
    if (!auth.currentUser) {
      reject(
        new StorageUploadError(
          'Please sign in with a verified email before uploading media.',
          'storage/unauthenticated',
          false,
        ),
      );
      return;
    }
    if (!auth.currentUser.emailVerified) {
      reject(
        new StorageUploadError(
          'Please verify your email address before uploading media.',
          'storage/unauthorized',
          false,
        ),
      );
      return;
    }

    const maxVideoMB =
      options?.maxVideoMB !== undefined
        ? options.maxVideoMB
        : VALIDATION_LIMITS.DEFAULT_MAX_VIDEO_MB;
    const maxImageMB =
      options?.maxImageMB !== undefined
        ? options.maxImageMB
        : VALIDATION_LIMITS.DEFAULT_MAX_IMAGE_MB;

    const check = validateMediaFile(file, allowVideo, maxVideoMB, maxImageMB);
    if (!check.ok) {
      reject(new StorageUploadError(check.error, 'validation/invalid-file', false));
      return;
    }

    let storagePath = '';
    try {
      storagePath = buildStoragePath(
        folder,
        ownerScope,
        safeFileName(file.name, check.contentType),
      );
    } catch (err) {
      reject(err);
      return;
    }

    const durationSeconds = check.kind === 'video' ? await probeLocalVideoDuration(file) : 0;
    const storageRef = ref(storage, storagePath);

    // Explicitly upload the original File object so audio streams are untouched
    const task = uploadBytesResumable(storageRef, file, {
      contentType: check.contentType,
      customMetadata: {
        originalName: file.name.slice(0, 120),
        mediaKind: check.kind,
        uploadedBy: auth.currentUser.uid,
      },
    });
    options?.onTaskCreated?.(task);

    task.on(
      'state_changed',
      (snap) => {
        if (snap.totalBytes > 0) {
          const percent = Math.round((snap.bytesTransferred / snap.totalBytes) * 100);
          onProgress?.(percent);
          options?.onProgressDetail?.({
            percent,
            bytesTransferred: snap.bytesTransferred,
            totalBytes: snap.totalBytes,
          });
        }
      },
      (error) => {
        reject(mapStorageError(error));
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({
            url,
            storagePath,
            type: check.kind,
            contentType: check.contentType,
            sizeBytes: file.size,
            durationSeconds,
          });
        } catch (err) {
          await deleteStorageObject(storagePath);
          reject(
            mapStorageError(
              typeof err === 'object' && err !== null
                ? (err as { code?: string; message?: string })
                : { code: 'storage/unknown' },
            ),
          );
        }
      },
    );
  });
}
