import React, { useState } from 'react';
import { Check, AlertCircle, Search, Shield, LogOut } from 'lucide-react';
import { BrandMark } from './BrandMark';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import { isUsernameAvailable } from '../lib/profileService';
import {
  isValidOptionalUrl,
  normalizeUsername,
  parseStructuredError,
  validateDisplayName,
  validateUsername,
} from '../lib/validation';
import { VALIDATION_LIMITS } from '../types/connectly';

export const ProfileSetupView: React.FC = () => {
  const { user, completeProfileSetup, logout } = useAuth();
  const { theme } = useTheme();

  const initialName = user?.displayName?.slice(0, VALIDATION_LIMITS.DISPLAY_NAME_MAX) || '';
  const [displayName, setDisplayName] = useState(initialName);
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [website, setWebsite] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);

  const [checking, setChecking] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'available' | 'taken' | 'invalid'>('idle');
  const [usernameNote, setUsernameNote] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleCheckUsername = async () => {
    const clean = normalizeUsername(username);
    setUsername(clean);
    const formatErr = validateUsername(clean);
    if (formatErr) {
      setUsernameStatus('invalid');
      setUsernameNote(formatErr);
      return;
    }

    setChecking(true);
    setUsernameNote(null);
    try {
      const available = await isUsernameAvailable(clean);
      setUsernameStatus(available ? 'available' : 'taken');
      setUsernameNote(
        available
          ? `@${clean} is available.`
          : `@${clean} is already reserved. Please choose another handle.`,
      );
    } catch (err) {
      const parsed = parseStructuredError(err);
      setUsernameStatus('invalid');
      setUsernameNote(parsed.message);
    } finally {
      setChecking(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const nameErr = validateDisplayName(displayName);
    if (nameErr) {
      setSubmitError(nameErr);
      return;
    }

    const cleanUsername = normalizeUsername(username);
    const userErr = validateUsername(cleanUsername);
    if (userErr) {
      setSubmitError(userErr);
      return;
    }

    if (!isValidOptionalUrl(website)) {
      setSubmitError('Please enter a valid website URL or leave it blank.');
      return;
    }

    setSaving(true);
    try {
      const available = await isUsernameAvailable(cleanUsername);
      if (!available) {
        setUsernameStatus('taken');
        setUsernameNote(`@${cleanUsername} is already taken.`);
        setSubmitError('Please choose an available username.');
        setSaving(false);
        return;
      }

      await completeProfileSetup({
        displayName,
        username: cleanUsername,
        bio,
        website,
        photoURL: user?.photoURL || '',
        isPrivate,
        themePreference: theme,
      });
    } catch (err) {
      const parsed = parseStructuredError(err);
      setSubmitError(parsed.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="max-w-lg w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <BrandMark size="md" />
            <div>
              <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                Set up your profile
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {user?.email} · Reserve your unique handle
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void logout()}
            aria-label="Sign out"
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-2 rounded-lg transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {submitError && (
          <div
            role="alert"
            className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-3 text-sm text-rose-700 dark:text-rose-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <p>{submitError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label
              htmlFor="setup-display-name"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Display name
            </label>
            <input
              id="setup-display-name"
              type="text"
              required
              maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="How others will see you"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
            />
          </div>

          <div>
            <label
              htmlFor="setup-username"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Username
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">
                  @
                </span>
                <input
                  id="setup-username"
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.USERNAME_MAX}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                    setUsernameStatus('idle');
                    setUsernameNote(null);
                  }}
                  placeholder="your_handle"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3.5 py-2.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
                />
              </div>
              <button
                type="button"
                onClick={handleCheckUsername}
                disabled={checking || !username}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Search className="h-4 w-4" />
                {checking ? 'Checking...' : 'Check'}
              </button>
            </div>
            {usernameNote ? (
              <p
                className={`mt-1.5 text-xs flex items-center gap-1.5 ${
                  usernameStatus === 'available'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {usernameStatus === 'available' ? (
                  <Check className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                {usernameNote}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                3–30 characters using lowercase letters, numbers, and underscores.
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="setup-bio"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                Bio (optional)
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                {bio.length}/{VALIDATION_LIMITS.BIO_MAX}
              </span>
            </div>
            <textarea
              id="setup-bio"
              rows={3}
              maxLength={VALIDATION_LIMITS.BIO_MAX}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short introduction about yourself..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500 resize-none"
            />
          </div>

          <div>
            <label
              htmlFor="setup-website"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Website (optional)
            </label>
            <input
              id="setup-website"
              type="text"
              maxLength={VALIDATION_LIMITS.WEBSITE_MAX}
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://example.com"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500"
            />
          </div>

          <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-4 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors">
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <div className="text-sm">
              <span className="font-medium text-slate-900 dark:text-white flex items-center gap-1.5">
                <Shield className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                Start as a private account
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Private accounts are excluded from public discovery. Public location sharing is
                always off by default.
              </p>
            </div>
          </label>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-3 px-4 text-sm font-semibold transition-colors disabled:opacity-60"
          >
            {saving ? 'Saving profile to Firestore...' : 'Complete setup'}
          </button>
        </form>
      </div>
    </div>
  );
};
