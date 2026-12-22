import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Image as ImageIcon,
  Trash2,
  Upload,
  X,
  Move,
  Check,
  AlertCircle,
} from 'lucide-react';
import { UploadTask } from 'firebase/storage';
import {
  deleteStorageObject,
  formatBytes,
  isStorageSetupError,
  uploadMediaFile,
  validateMediaFile,
} from '../lib/storageService';
import { ConfirmDialog } from './ConfirmDialog';
import { StorageSetupBanner } from './StorageSetupBanner';

interface GalleryPhotoPickerProps {
  label: string;
  variant: 'avatar' | 'cover';
  currentUrl: string;
  currentPath?: string;
  currentPosition?: string;
  fallbackName: string;
  maxImageMB?: number;
  ownerUid: string;
  onUploaded: (result: { url: string; storagePath: string; position: string }) => Promise<void>;
  onRemoved: () => Promise<void>;
}

function parsePosition(pos?: string): { x: number; y: number } {
  if (!pos) return { x: 50, y: 50 };
  const parts = pos.replace(/%/g, '').trim().split(/\s+/);
  const x = Number(parts[0]);
  const y = Number(parts[1]);
  return {
    x: Number.isFinite(x) ? Math.min(100, Math.max(0, x)) : 50,
    y: Number.isFinite(y) ? Math.min(100, Math.max(0, y)) : 50,
  };
}

export const GalleryPhotoPicker: React.FC<GalleryPhotoPickerProps> = ({
  label,
  variant,
  currentUrl,
  currentPath,
  currentPosition,
  fallbackName,
  maxImageMB = 15,
  ownerUid,
  onUploaded,
  onRemoved,
}) => {
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const activeTaskRef = useRef<UploadTask | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [focal, setFocal] = useState<{ x: number; y: number }>(() => parsePosition(currentPosition));
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [bytesText, setBytesText] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    setFocal(parsePosition(currentPosition));
  }, [currentPosition]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const clearSelection = () => {
    if (activeTaskRef.current) {
      activeTaskRef.current.cancel();
      activeTaskRef.current = null;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setSelectedFile(null);
    setProgress(0);
    setBytesText('');
    setUploading(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setNeedsSetup(false);
    const check = validateMediaFile(file, false, 0, maxImageMB);
    if (!check.ok) {
      setErrorMsg(check.error);
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setFocal({ x: 50, y: 50 });
  };

  const handleUploadAndSave = async () => {
    if (!selectedFile) return;
    setUploading(true);
    setProgress(0);
    setBytesText('');
    setErrorMsg(null);
    setNeedsSetup(false);

    const positionStr = `${focal.x}% ${focal.y}%`;
    let uploadedPath = '';
    try {
      const uploaded = await uploadMediaFile(
        variant === 'avatar' ? 'profile' : 'cover',
        ownerUid,
        selectedFile,
        false,
        undefined,
        {
          maxImageMB,
          onTaskCreated: (task) => {
            activeTaskRef.current = task;
          },
          onProgressDetail: ({ percent, bytesTransferred, totalBytes }) => {
            setProgress(percent);
            setBytesText(`${formatBytes(bytesTransferred)} / ${formatBytes(totalBytes)}`);
          },
        },
      );
      activeTaskRef.current = null;
      uploadedPath = uploaded.storagePath;

      await onUploaded({
        url: uploaded.url,
        storagePath: uploaded.storagePath,
        position: positionStr,
      });

      // Best-effort cleanup of replaced previous photo stored in our bucket
      if (currentPath && currentPath !== uploaded.storagePath) {
        void deleteStorageObject(currentPath);
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      setSelectedFile(null);
      setProgress(0);
      setBytesText('');
    } catch (err) {
      activeTaskRef.current = null;
      // Clean up newly uploaded file if Firestore save failed afterward
      if (uploadedPath) {
        void deleteStorageObject(uploadedPath);
      }
      const msg = err instanceof Error ? err.message : 'Unable to upload photo.';
      setErrorMsg(msg);
      setNeedsSetup(isStorageSetupError(err));
    } finally {
      setUploading(false);
    }
  };

  const handleConfirmRemove = async () => {
    setRemoving(true);
    setErrorMsg(null);
    try {
      await onRemoved();
      if (currentPath) {
        void deleteStorageObject(currentPath);
      }
      setConfirmRemove(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to remove photo.');
    } finally {
      setRemoving(false);
    }
  };

  const displaySrc = previewUrl || currentUrl;
  const objectPosition = `${focal.x}% ${focal.y}%`;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-4 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{label}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            JPG, PNG, WebP or GIF · Max {maxImageMB} MB · Saved securely to Firebase Storage
          </p>
        </div>
        {currentUrl && !selectedFile && (
          <button
            type="button"
            onClick={() => setConfirmRemove(true)}
            className="inline-flex items-center gap-1 text-xs font-medium text-rose-600 dark:text-rose-400 hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Remove
          </button>
        )}
      </div>

      {/* Preview area */}
      {variant === 'avatar' ? (
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          <div className="h-24 w-24 rounded-2xl bg-slate-950 border border-slate-200 dark:border-slate-700 overflow-hidden flex items-center justify-center shrink-0">
            {displaySrc ? (
              <img
                src={displaySrc}
                alt={label}
                referrerPolicy="no-referrer"
                style={{ objectPosition }}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="font-display font-bold text-3xl text-sky-400">
                {fallbackName.charAt(0).toUpperCase() || 'C'}
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Choose from Gallery
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              Take Photo
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="h-32 sm:h-40 w-full rounded-xl bg-gradient-to-r from-sky-900 via-blue-900 to-cyan-900 overflow-hidden relative border border-slate-200 dark:border-slate-800">
            {displaySrc ? (
              <img
                src={displaySrc}
                alt={label}
                referrerPolicy="no-referrer"
                style={{ objectPosition }}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center text-xs text-white/75">
                Default CONNECTLY banner
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => galleryInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <ImageIcon className="h-3.5 w-3.5" />
              Choose from Gallery
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => cameraInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors disabled:opacity-50"
            >
              <Camera className="h-3.5 w-3.5" />
              Take Photo
            </button>
          </div>
        </div>
      )}

      {/* Hidden user-initiated file inputs */}
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture={variant === 'avatar' ? 'user' : 'environment'}
        onChange={handleFileChange}
        className="hidden"
      />

      {/* Active staged preview: crop position + Save/Cancel */}
      {selectedFile && previewUrl && (
        <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-white dark:bg-slate-900 p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
              Selected: {selectedFile.name} ({formatBytes(selectedFile.size)})
            </span>
            <span className="text-[10px] text-sky-600 dark:text-sky-400 shrink-0">
              Preview only — not saved yet
            </span>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 text-[11px] text-slate-600 dark:text-slate-400">
            <label className="flex items-center gap-2">
              <Move className="h-3.5 w-3.5 shrink-0" />
              <span className="w-16 shrink-0">Horizontal</span>
              <input
                type="range"
                min={0}
                max={100}
                value={focal.x}
                onChange={(e) => setFocal((f) => ({ ...f, x: Number(e.target.value) }))}
                className="flex-1 accent-sky-600"
              />
            </label>
            <label className="flex items-center gap-2">
              <Move className="h-3.5 w-3.5 shrink-0" />
              <span className="w-16 shrink-0">Vertical</span>
              <input
                type="range"
                min={0}
                max={100}
                value={focal.y}
                onChange={(e) => setFocal((f) => ({ ...f, y: Number(e.target.value) }))}
                className="flex-1 accent-sky-600"
              />
            </label>
          </div>

          {uploading && (
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 dark:text-slate-300">
                <span>Uploading {progress}%</span>
                <span>{bytesText}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-sky-600 transition-transform origin-left"
                  style={{ transform: `scaleX(${Math.max(0.03, progress / 100)})` }}
                />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleUploadAndSave()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              {uploading ? <Upload className="h-3.5 w-3.5 animate-pulse" /> : <Check className="h-3.5 w-3.5" />}
              {uploading ? 'Uploading...' : 'Upload & Save Photo'}
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {errorMsg && needsSetup && (
        <StorageSetupBanner compact errorMessage={errorMsg} />
      )}
      {errorMsg && !needsSetup && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-300"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <p>{errorMsg}</p>
        </div>
      )}

      <ConfirmDialog
        open={confirmRemove}
        title={`Remove ${variant === 'avatar' ? 'profile photo' : 'cover image'}?`}
        description="Your profile will revert to the default fallback visual. You can upload a new photo from your gallery anytime."
        confirmLabel="Remove"
        tone="danger"
        busy={removing}
        onConfirm={() => void handleConfirmRemove()}
        onCancel={() => setConfirmRemove(false)}
      />
    </div>
  );
};
