import React, { useEffect, useState } from 'react';
import { HardDrive, Save, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { saveMediaSettings } from '../lib/phase3Service';
import { formatVideoLimitLabel } from '../lib/storageService';
import { parseStructuredError } from '../lib/validation';
import { MediaSettingsConfig } from '../types/connectly';

interface AdminMediaSettingsCardProps {
  mediaSettings: MediaSettingsConfig;
  onUpdated: (cfg: MediaSettingsConfig) => void;
}

const PRESETS = [
  { label: '10 MB', value: 10 },
  { label: '20 MB', value: 20 },
  { label: '50 MB', value: 50 },
  { label: '100 MB', value: 100 },
  { label: '500 MB', value: 500 },
  { label: '1 GB', value: 1024 },
  { label: '10 GB', value: 10000 },
  { label: 'Unlimited', value: 0 },
];

export const AdminMediaSettingsCard: React.FC<AdminMediaSettingsCardProps> = ({
  mediaSettings,
  onUpdated,
}) => {
  const { profile, isAdmin, notify } = useAuth();
  const [maxVideoSizeMB, setMaxVideoSizeMB] = useState<number>(mediaSettings.maxVideoSizeMB);
  const [maxImageSizeMB, setMaxImageSizeMB] = useState<number>(mediaSettings.maxImageSizeMB);
  const [dataSaverDefault, setDataSaverDefault] = useState<boolean>(mediaSettings.dataSaverDefault);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setMaxVideoSizeMB(mediaSettings.maxVideoSizeMB);
    setMaxImageSizeMB(mediaSettings.maxImageSizeMB);
    setDataSaverDefault(mediaSettings.dataSaverDefault);
  }, [mediaSettings]);

  if (!isAdmin || !profile) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await saveMediaSettings(profile.uid, {
        maxVideoSizeMB: Math.max(0, Math.floor(Number(maxVideoSizeMB) || 0)),
        maxImageSizeMB: Math.max(1, Math.min(100, Math.floor(Number(maxImageSizeMB) || 15))),
        allowVideoPosts: true,
        allowReels: true,
        dataSaverDefault,
      });
      onUpdated(updated);
      notify(
        `Video upload limit updated to ${formatVideoLimitLabel(updated.maxVideoSizeMB)}.`,
        'success',
      );
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSave}
      className="rounded-2xl border border-sky-200 dark:border-sky-900/70 bg-white dark:bg-slate-900 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white flex items-center gap-2">
            <HardDrive className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
            Admin Video &amp; Media Upload Limits
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Set any max video size you want (10 MB, 20 MB, 10,000 MB, or 0 for Unlimited). Stored in <span className="font-mono">appConfig/mediaSettings</span>.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-600 dark:text-sky-400">
          <ShieldCheck className="h-3.5 w-3.5" /> Admin only
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => setMaxVideoSizeMB(p.value)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
              maxVideoSizeMB === p.value
                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300 font-semibold'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            Custom max video size (MB) — enter 0 for Unlimited
          </label>
          <input
            type="number"
            min={0}
            step={1}
            value={maxVideoSizeMB}
            onChange={(e) => setMaxVideoSizeMB(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono tabular-nums"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Active limit: <span className="font-mono font-medium">{formatVideoLimitLabel(maxVideoSizeMB)}</span>
          </p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
            Max image size (MB)
          </label>
          <input
            type="number"
            min={1}
            max={100}
            step={1}
            value={maxImageSizeMB}
            onChange={(e) => setMaxImageSizeMB(Number(e.target.value))}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono tabular-nums"
          />
        </div>
      </div>

      <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
        <input
          type="checkbox"
          checked={dataSaverDefault}
          onChange={(e) => setDataSaverDefault(e.target.checked)}
          className="h-4 w-4 rounded border-slate-300 text-sky-600"
        />
        Default Reels to Data Saver mode (avoid preloading off-screen videos)
      </label>

      <p className="text-[11px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900/60 rounded-xl px-3 py-2">
        Note: The included <span className="font-mono">storage.rules</span> allows videos up to <strong>10 GB (10,240 MB)</strong>. Firebase Storage supports up to 5 TB per file; if you allow Unlimited (&gt;10 GB), update the byte cap in <span className="font-mono">storage.rules</span> before deploying it.
      </p>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:opacity-60"
      >
        <Save className="h-3.5 w-3.5" />
        {saving ? 'Saving...' : 'Save media limits'}
      </button>
    </form>
  );
};
