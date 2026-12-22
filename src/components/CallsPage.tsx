import React, { useEffect, useState } from 'react';
import {
  Phone,
  Video,
  Shield,
  AlertCircle,
  Trash2,
  UserX,
  Save,
  Server,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import {
  DEFAULT_CALL_SETTINGS,
  deleteCallHistoryEntry,
  isCallingProviderConfigured,
  saveCallSettings,
  subscribeBlockedUsers,
  subscribeCallHistory,
  subscribeCallSettings,
  unblockUser,
} from '../lib/phase3Service';
import { formatTimeAgo, parseStructuredError } from '../lib/validation';
import { getDemoCallHistory, isDemoId } from '../data/demoShowcase';
import {
  AudienceSetting,
  BlockedUser,
  CallHistoryItem,
  CallSettings,
} from '../types/connectly';

interface CallsPageProps {
  demoMode?: boolean;
  onOpenMember: (uid: string) => void;
}

export const CallsPage: React.FC<CallsPageProps> = ({ demoMode = false, onOpenMember }) => {
  const { profile, notify } = useAuth();
  const [settings, setSettings] = useState<CallSettings | null>(null);
  const [allowedCallers, setAllowedCallers] = useState<AudienceSetting>('followers');
  const [showOnlineStatus, setShowOnlineStatus] = useState(false);
  const [history, setHistory] = useState<CallHistoryItem[]>([]);
  const [dismissedDemoIds, setDismissedDemoIds] = useState<Set<string>>(new Set());
  const [blocked, setBlocked] = useState<BlockedUser[]>([]);
  const [saving, setSaving] = useState(false);

  const configured = isCallingProviderConfigured();

  useEffect(() => {
    if (!profile) return;
    const unsubSettings = subscribeCallSettings(profile.uid, (s) => {
      setSettings(s);
      setAllowedCallers(s.allowedCallers);
      setShowOnlineStatus(s.showOnlineStatus);
    });
    const unsubHistory = subscribeCallHistory(profile.uid, setHistory);
    const unsubBlocked = subscribeBlockedUsers(profile.uid, setBlocked);
    return () => {
      unsubSettings();
      unsubHistory();
      unsubBlocked();
    };
  }, [profile?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!profile) return null;

  const handleSavePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveCallSettings(profile.uid, allowedCallers, showOnlineStatus);
      notify('Call privacy settings saved to Firestore.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUnblock = async (entry: BlockedUser) => {
    try {
      await unblockUser(profile.uid, entry.blockedUid);
      notify(`Unblocked @${entry.username}.`, 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleDeleteHistory = async (entryId: string) => {
    if (isDemoId(entryId)) {
      setDismissedDemoIds((prev) => new Set(prev).add(entryId));
      notify('Demo call log hidden.', 'info');
      return;
    }
    try {
      await deleteCallHistoryEntry(profile.uid, entryId);
      notify('Call log removed.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const mergedHistory = demoMode
    ? [...history, ...getDemoCallHistory().filter((d) => !dismissedDemoIds.has(d.id))].sort(
        (a, b) =>
          (b.createdAt?.toMillis ? b.createdAt.toMillis() : 0) -
          (a.createdAt?.toMillis ? a.createdAt.toMillis() : 0),
      )
    : history;

  const formatDuration = (secs: number) => {
    if (!secs || secs <= 0) return '—';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white flex items-center gap-2">
          <Phone className="h-6 w-6 text-sky-600 dark:text-sky-400" />
          Voice & Video Calls
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Privacy controls, blocked contacts, call history, and real-time provider setup boundary.
        </p>
      </div>

      {/* Honest Provider Status Banner */}
      {!configured ? (
        <section className="rounded-2xl border border-amber-300/70 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/35 p-5 space-y-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h2 className="font-display font-semibold text-sm text-amber-950 dark:text-amber-200">
                Calls are not configured yet
              </h2>
              <p className="text-xs text-amber-900/90 dark:text-amber-200/90 leading-relaxed">
                CONNECTLY will never fake a connected call. Real-time audio and video calling requires a trusted backend token service and WebRTC/provider infrastructure (such as LiveKit, Agora, Daily, Twilio, or self-hosted coturn TURN servers).
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-white/80 dark:bg-slate-900/70 border border-amber-200/80 dark:border-amber-900/50 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1.5">
            <p className="font-semibold flex items-center gap-1.5 text-slate-900 dark:text-white">
              <Server className="h-3.5 w-3.5 text-sky-500" />
              Required setup steps to activate live calls:
            </p>
            <ol className="list-decimal pl-5 space-y-1 leading-relaxed">
              <li>Create an account with a real-time communications provider (e.g., LiveKit Cloud, Agora, Daily, or Twilio Video).</li>
              <li>Deploy a trusted server endpoint / Cloud Function that verifies Firebase Auth ID tokens, checks block &amp; <span className="font-mono">callSettings</span> rules, and mints short-lived room tokens.</li>
              <li>Store provider API secrets strictly in server-side environment secrets (never in frontend code).</li>
              <li>Set <span className="font-mono">VITE_CALLING_PROVIDER_ENABLED=true</span> once the token endpoint is connected.</li>
            </ol>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-xs text-emerald-800 dark:text-emerald-200">
          Calling provider flag is enabled. Launch voice or video calls directly from a member&apos;s profile or Messenger conversation.
        </section>
      )}

      {/* Privacy Settings */}
      <form
        onSubmit={handleSavePrivacy}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Shield className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Call Privacy & Safety Controls
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 items-start">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
              Who can call me
            </label>
            <select
              value={allowedCallers}
              onChange={(e) => setAllowedCallers(e.target.value as AudienceSetting)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="everyone">Everyone</option>
              <option value="followers">Followers / Friends only</option>
              <option value="nobody">Nobody</option>
            </select>
          </div>

          <label className="flex items-start gap-3 pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={showOnlineStatus}
              onChange={(e) => setShowOnlineStatus(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600"
            />
            <div>
              <span className="text-xs font-medium text-slate-900 dark:text-white block">
                Share online status
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Off by default. Camera &amp; microphone permissions are never requested before you start a call.
              </span>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Calls are never recorded by default.
            {settings ? '' : ` Default: ${DEFAULT_CALL_SETTINGS(profile.uid).allowedCallers}.`}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold disabled:opacity-60"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save call settings'}
          </button>
        </div>
      </form>

      {/* Call History */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Call History
          </h2>
          {demoMode && (
            <span className="rounded-md bg-sky-100 dark:bg-sky-950/70 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
              Includes Demo Logs
            </span>
          )}
        </div>
        {mergedHistory.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            No call history recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {mergedHistory.map((item) => (
              <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpenMember(item.otherUserId)}
                  className="flex items-center gap-3 text-left min-w-0"
                >
                  <Avatar src={item.otherUserPhotoURL} name={item.otherUserName} size="sm" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                      <span className="truncate">{item.otherUserName}</span>
                      {isDemoId(item.id) && (
                        <span className="rounded bg-sky-100 dark:bg-sky-950/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                          Demo
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      {item.callType === 'video' ? (
                        <Video className="h-3 w-3" />
                      ) : (
                        <Phone className="h-3 w-3" />
                      )}
                      <span className="capitalize">
                        {item.direction} · {item.status}
                      </span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">{formatDuration(item.durationSeconds)}</span>
                      <span>·</span>
                      <span>
                        {formatTimeAgo(item.createdAt?.toDate ? item.createdAt.toDate() : null)}
                      </span>
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDeleteHistory(item.id)}
                  aria-label="Remove call log"
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Blocked Users */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-center gap-2">
          <UserX className="h-4.5 w-4.5 text-slate-500" />
          <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
            Blocked Users
          </h2>
        </div>
        {blocked.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            You have not blocked anyone. Blocked users cannot call or contact you once calling is active.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {blocked.map((b) => (
              <div key={b.blockedUid} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Avatar src={b.photoURL} name={b.displayName} size="xs" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{b.displayName}</p>
                    <p className="text-xs font-mono text-slate-500 truncate">@{b.username}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleUnblock(b)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Unblock
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
