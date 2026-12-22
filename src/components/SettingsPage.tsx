import React, { useEffect, useState } from 'react';
import {
  Save,
  Shield,
  Sun,
  Moon,
  Monitor,
  AlertTriangle,
  Check,
  AlertCircle,
  Ban,
  ShieldCheck,
  MailCheck,
  Palette,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  subscribeBlockedUsers,
  unblockUser,
} from '../lib/phase3Service';
import {
  changeUsernameAtomic,
  isUsernameAvailable,
  listMyAccountRequests,
  submitAccountRequest,
  updateAccountLifecycleStatus,
  updatePrivateSettings,
  updateProfilePhotoFields,
  updatePublicProfile,
  updateThemePreferenceOnly,
} from '../lib/profileService';
import {
  formatRelativeDate,
  isValidOptionalUrl,
  normalizeUsername,
  parseStructuredError,
  validateDisplayName,
  validateUsername,
} from '../lib/validation';
import {
  AccountRequest,
  AudienceSetting,
  BlockedUser,
  PROFILE_ACCENT_PRESETS,
  ProfileAccentPreset,
  ProfileFieldVisibility,
  ThemePreference,
  VALIDATION_LIMITS,
} from '../types/connectly';
import { Avatar } from './Avatar';
import { ConfirmDialog } from './ConfirmDialog';
import { GalleryPhotoPicker } from './GalleryPhotoPicker';
import { ProfileDetailsEditor } from './ProfileDetailsEditor';

type SettingsTab = 'profile' | 'privacy' | 'appearance' | 'requests' | 'lifecycle';

export const SettingsPage: React.FC = () => {
  const {
    profile,
    privateInfo,
    user,
    notify,
    setProfileState,
    setPrivateInfoState,
  } = useAuth();
  const { theme, setTheme } = useTheme();

  const [tab, setTab] = useState<SettingsTab>('profile');

  // Public profile fields
  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [username, setUsername] = useState(profile?.username || '');
  const [bio, setBio] = useState(profile?.bio || '');
  const [website, setWebsite] = useState(profile?.website || '');
  const [locationPublic, setLocationPublic] = useState(profile?.locationPublic || '');
  const [isPrivate, setIsPrivate] = useState(Boolean(profile?.isPrivate));

  // Private fields
  const [birthday, setBirthday] = useState(privateInfo?.birthday || '');
  const [privateLocation, setPrivateLocation] = useState(privateInfo?.location || '');
  const [whoCanMessage, setWhoCanMessage] = useState<AudienceSetting>(
    privateInfo?.whoCanMessage || 'everyone',
  );
  const [whoCanComment, setWhoCanComment] = useState<AudienceSetting>(
    privateInfo?.whoCanComment || 'everyone',
  );
  const [whoCanTag, setWhoCanTag] = useState<AudienceSetting>(
    privateInfo?.whoCanTag || 'followers',
  );
  const [whoCanFollow, setWhoCanFollow] = useState<AudienceSetting>(
    privateInfo?.whoCanFollow || 'everyone',
  );
  const [whoCanViewFriends, setWhoCanViewFriends] = useState<AudienceSetting>(
    privateInfo?.whoCanViewFriends || 'everyone',
  );
  const [whoCanSeeBirthday, setWhoCanSeeBirthday] = useState<ProfileFieldVisibility>(
    privateInfo?.whoCanSeeBirthday || 'only_me',
  );
  const [whoCanSeeLocation, setWhoCanSeeLocation] = useState<ProfileFieldVisibility>(
    privateInfo?.whoCanSeeLocation || 'only_me',
  );
  const [discoverable, setDiscoverable] = useState(privateInfo?.discoverable ?? true);
  const [showLocationPublicly, setShowLocationPublicly] = useState(
    privateInfo?.showLocationPublicly ?? false,
  );
  const [emailUpdates, setEmailUpdates] = useState(privateInfo?.emailUpdates ?? true);
  const [mentionsAlerts, setMentionsAlerts] = useState(privateInfo?.mentionsAlerts ?? true);
  const [messagesAlerts, setMessagesAlerts] = useState(privateInfo?.messagesAlerts ?? true);
  const [followsAlerts, setFollowsAlerts] = useState(privateInfo?.followsAlerts ?? true);

  // Blocked users list
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);

  // Username check state
  const [checkingHandle, setCheckingHandle] = useState(false);
  const [handleNote, setHandleNote] = useState<string | null>(null);
  const [handleOk, setHandleOk] = useState<boolean | null>(null);

  // Saving state
  const [saving, setSaving] = useState(false);

  // Requests state
  const [requests, setRequests] = useState<AccountRequest[]>([]);
  const [loadingReqs, setLoadingReqs] = useState(false);
  const [reqSubject, setReqSubject] = useState('');
  const [reqMessage, setReqMessage] = useState('');
  const [reqType, setReqType] = useState<'data_export' | 'support' | 'verification_interest'>('data_export');

  // Lifecycle confirm dialog
  const [confirmMode, setConfirmMode] = useState<'deactivate' | 'delete' | null>(null);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio);
    setWebsite(profile.website);
    setLocationPublic(profile.locationPublic);
    setIsPrivate(profile.isPrivate);
  }, [profile]);

  useEffect(() => {
    if (!privateInfo) return;
    setBirthday(privateInfo.birthday);
    setPrivateLocation(privateInfo.location);
    setWhoCanMessage(privateInfo.whoCanMessage);
    setWhoCanComment(privateInfo.whoCanComment);
    setWhoCanTag(privateInfo.whoCanTag);
    setWhoCanFollow(privateInfo.whoCanFollow || 'everyone');
    setWhoCanViewFriends(privateInfo.whoCanViewFriends || 'everyone');
    setWhoCanSeeBirthday(privateInfo.whoCanSeeBirthday || 'only_me');
    setWhoCanSeeLocation(privateInfo.whoCanSeeLocation || 'only_me');
    setDiscoverable(privateInfo.discoverable);
    setShowLocationPublicly(privateInfo.showLocationPublicly);
    setEmailUpdates(privateInfo.emailUpdates);
    setMentionsAlerts(privateInfo.mentionsAlerts);
    setMessagesAlerts(privateInfo.messagesAlerts);
    setFollowsAlerts(privateInfo.followsAlerts);
  }, [privateInfo]);

  useEffect(() => {
    if (!user?.uid || tab !== 'privacy') return;
    return subscribeBlockedUsers(user.uid, setBlockedUsers);
  }, [user?.uid, tab]);

  const loadRequests = async () => {
    if (!user?.emailVerified) return;
    setLoadingReqs(true);
    try {
      const items = await listMyAccountRequests(user.uid);
      setRequests(items);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setLoadingReqs(false);
    }
  };

  useEffect(() => {
    if (tab === 'requests') {
      void loadRequests();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, user?.uid]);

  if (!profile || !privateInfo || !user) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-sm text-slate-600 dark:text-slate-400">
        Sign in and complete profile setup to manage account settings.
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameErr = validateDisplayName(displayName);
    if (nameErr) {
      notify(nameErr, 'error');
      return;
    }
    if (!isValidOptionalUrl(website)) {
      notify('Please enter a valid http(s) website URL.', 'error');
      return;
    }

    setSaving(true);
    try {
      const updated = await updatePublicProfile(profile.uid, {
        displayName,
        bio,
        photoURL: profile.photoURL,
        coverURL: profile.coverURL,
        website,
        locationPublic: showLocationPublicly ? locationPublic : '',
        isPrivate,
      });
      setProfileState(updated);
      notify('Basic profile updated and saved to Firestore.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleCheckUsername = async () => {
    const clean = normalizeUsername(username);
    setUsername(clean);
    if (clean === profile.username) {
      setHandleOk(true);
      setHandleNote('This is already your current handle.');
      return;
    }
    const err = validateUsername(clean);
    if (err) {
      setHandleOk(false);
      setHandleNote(err);
      return;
    }
    setCheckingHandle(true);
    try {
      const avail = await isUsernameAvailable(clean);
      setHandleOk(avail);
      setHandleNote(avail ? `@${clean} is available.` : `@${clean} is already taken.`);
    } catch (error) {
      setHandleOk(false);
      setHandleNote(parseStructuredError(error).message);
    } finally {
      setCheckingHandle(false);
    }
  };

  const handleChangeUsername = async () => {
    const clean = normalizeUsername(username);
    if (clean === profile.username) return;
    const err = validateUsername(clean);
    if (err) {
      notify(err, 'error');
      return;
    }
    setSaving(true);
    try {
      const updated = await changeUsernameAtomic(profile.uid, profile.username, clean);
      setProfileState(updated);
      setHandleOk(null);
      setHandleNote(null);
      notify(`Username updated to @${updated.username}.`, 'success');
    } catch (error) {
      notify(parseStructuredError(error).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrivacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const nextPrivate = await updatePrivateSettings(profile.uid, {
        birthday,
        location: privateLocation,
        themePreference: theme,
        whoCanMessage,
        whoCanComment,
        whoCanTag,
        whoCanFollow,
        whoCanViewFriends,
        whoCanSeeBirthday,
        whoCanSeeLocation,
        discoverable,
        showLocationPublicly,
        emailUpdates,
        mentionsAlerts,
        messagesAlerts,
        followsAlerts,
      });
      setPrivateInfoState(nextPrivate);

      const nextPublic = await updatePublicProfile(profile.uid, {
        displayName: profile.displayName,
        bio: profile.bio,
        photoURL: profile.photoURL,
        coverURL: profile.coverURL,
        website: profile.website,
        locationPublic: showLocationPublicly ? locationPublic : '',
        isPrivate,
      });
      setProfileState(nextPublic);
      notify('Privacy and safety settings saved.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSelectTheme = async (next: ThemePreference) => {
    setTheme(next);
    try {
      await updateThemePreferenceOnly(profile.uid, next);
      setPrivateInfoState({ ...privateInfo, themePreference: next });
      notify(`Theme set to ${next}.`, 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleSelectAccent = async (accent: ProfileAccentPreset) => {
    setSaving(true);
    try {
      const updated = await updateProfilePhotoFields(profile.uid, { accentPreset: accent });
      setProfileState(updated);
      notify('Profile accent theme updated.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reqSubject.trim().length < 2 || reqMessage.trim().length < 5) {
      notify('Please include a brief subject and message.', 'error');
      return;
    }
    setSaving(true);
    try {
      await submitAccountRequest(profile.uid, reqType, reqSubject, reqMessage);
      setReqSubject('');
      setReqMessage('');
      notify('Request submitted to CONNECTLY.', 'success');
      await loadRequests();
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReactivate = async () => {
    setSaving(true);
    try {
      const updated = await updateAccountLifecycleStatus(profile.uid, 'active');
      setProfileState(updated);
      notify('Your account is active again.', 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmLifecycle = async () => {
    if (!confirmMode) return;
    setSaving(true);
    try {
      if (confirmMode === 'deactivate') {
        const updated = await updateAccountLifecycleStatus(profile.uid, 'deactivated');
        setProfileState(updated);
        notify('Account deactivated and hidden from public discovery.', 'info');
      } else {
        const updated = await updateAccountLifecycleStatus(profile.uid, 'deletion_requested');
        setProfileState(updated);
        await submitAccountRequest(
          profile.uid,
          'deletion',
          'Account deletion request',
          `User @${profile.username} requested account deletion review and removal of associated profile data.`,
        );
        notify('Account deletion request recorded.', 'info');
      }
      setConfirmMode(null);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-5">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          Account Settings
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Manage your gallery photos, profile details, per-field privacy, theme, and account status.
        </p>
      </div>

      {/* Tab selector */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 min-w-max">
          {(
            [
              ['profile', 'Profile'],
              ['privacy', 'Privacy & Safety'],
              ['appearance', 'Theme'],
              ['requests', 'Requests'],
              ['lifecycle', 'Account Status'],
            ] as [SettingsTab, string][]
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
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

      {tab === 'profile' && (
        <div className="space-y-6">
          {/* Gallery Pickers for Profile & Cover Photos */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
                Profile & Cover Photos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Pick images directly from your phone gallery or camera. Photos upload to your private user folder in Firebase Storage.
              </p>
            </div>

            <div className="grid gap-4">
              <GalleryPhotoPicker
                label="Profile Photo"
                variant="avatar"
                currentUrl={profile.photoURL}
                currentPath={profile.photoPath}
                currentPosition={profile.photoPosition}
                fallbackName={profile.displayName}
                ownerUid={profile.uid}
                onUploaded={async ({ url, storagePath, position }) => {
                  const updated = await updateProfilePhotoFields(profile.uid, {
                    photoURL: url,
                    photoPath: storagePath,
                    photoPosition: position,
                  });
                  setProfileState(updated);
                  notify('Profile photo uploaded and saved.', 'success');
                }}
                onRemoved={async () => {
                  const updated = await updateProfilePhotoFields(profile.uid, {
                    photoURL: '',
                    photoPath: '',
                    photoPosition: '50% 50%',
                  });
                  setProfileState(updated);
                  notify('Profile photo removed.', 'info');
                }}
              />

              <GalleryPhotoPicker
                label="Cover Banner"
                variant="cover"
                currentUrl={profile.coverURL}
                currentPath={profile.coverPath}
                currentPosition={profile.coverPosition}
                fallbackName={profile.displayName}
                ownerUid={profile.uid}
                onUploaded={async ({ url, storagePath, position }) => {
                  const updated = await updateProfilePhotoFields(profile.uid, {
                    coverURL: url,
                    coverPath: storagePath,
                    coverPosition: position,
                  });
                  setProfileState(updated);
                  notify('Cover banner uploaded and saved.', 'success');
                }}
                onRemoved={async () => {
                  const updated = await updateProfilePhotoFields(profile.uid, {
                    coverURL: '',
                    coverPath: '',
                    coverPosition: '50% 50%',
                  });
                  setProfileState(updated);
                  notify('Cover banner removed.', 'info');
                }}
              />
            </div>
          </div>

          {/* Core Public Profile Form */}
          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5"
          >
            <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
              Basic Public Identity
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Display name
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Website / personal link (optional)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.WEBSITE_MAX}
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://example.com"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Bio / About
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {bio.length}/{VALIDATION_LIMITS.BIO_MAX}
                </span>
              </div>
              <textarea
                rows={3}
                maxLength={VALIDATION_LIMITS.BIO_MAX}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Tell people a little about yourself..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40 resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Public location label (city or country, shown only when opted in under Privacy)
              </label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.LOCATION_PUBLIC_MAX}
                value={locationPublic}
                onChange={(e) => setLocationPublic(e.target.value)}
                placeholder="e.g. Dhaka, Bangladesh"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save basic profile'}
            </button>
          </form>

          {/* Extended Profile Details with Per-Field Privacy */}
          <ProfileDetailsEditor
            profile={profile}
            onProfileUpdated={setProfileState}
            notify={notify}
          />

          {/* Username change atomic section */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Change Username
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Updates your profile and swaps your unique handle claim atomically in one Firestore batch.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-mono text-sm">
                  @
                </span>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.USERNAME_MAX}
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''));
                    setHandleNote(null);
                    setHandleOk(null);
                  }}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 pl-8 pr-3.5 py-2.5 font-mono text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
              <button
                type="button"
                onClick={handleCheckUsername}
                disabled={checkingHandle}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
              >
                {checkingHandle ? 'Checking...' : 'Check'}
              </button>
              <button
                type="button"
                onClick={handleChangeUsername}
                disabled={saving || username === profile.username}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                Update handle
              </button>
            </div>

            {handleNote && (
              <p
                className={`text-xs flex items-center gap-1.5 ${
                  handleOk
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {handleOk ? <Check className="h-3.5 w-3.5" /> : <AlertCircle className="h-3.5 w-3.5" />}
                {handleNote}
              </p>
            )}
          </div>
        </div>
      )}

      {tab === 'privacy' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSavePrivacy}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6"
          >
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Shield className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                Privacy & Personal Details
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sensitive records stay strictly isolated inside your owner-only private Firestore document.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Birthday (optional, protected by default)
                </label>
                <input
                  type="date"
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Your full birth date is never published inside public profiles.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Private location (never public)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.LOCATION_PRIVATE_MAX}
                  value={privateLocation}
                  onChange={(e) => setPrivateLocation(e.target.value)}
                  placeholder="City / Country"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(
                [
                  ['Who can follow me', whoCanFollow, setWhoCanFollow],
                  ['Who can message me', whoCanMessage, setWhoCanMessage],
                  ['Who can comment', whoCanComment, setWhoCanComment],
                  ['Who can tag / mention', whoCanTag, setWhoCanTag],
                  ['Who can view friends list', whoCanViewFriends, setWhoCanViewFriends],
                ] as [string, AudienceSetting, (v: AudienceSetting) => void][]
              ).map(([label, value, setter]) => (
                <div key={label}>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    {label}
                  </label>
                  <select
                    value={value}
                    onChange={(e) => setter(e.target.value as AudienceSetting)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
                  >
                    <option value="everyone">Everyone</option>
                    <option value="followers">Followers / Friends</option>
                    <option value="nobody">Nobody</option>
                  </select>
                </div>
              ))}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Who can see birthday
                </label>
                <select
                  value={whoCanSeeBirthday}
                  onChange={(e) => setWhoCanSeeBirthday(e.target.value as ProfileFieldVisibility)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="only_me">Only Me (recommended)</option>
                  <option value="followers">Followers / Friends</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Who can see location
                </label>
                <select
                  value={whoCanSeeLocation}
                  onChange={(e) => setWhoCanSeeLocation(e.target.value as ProfileFieldVisibility)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="only_me">Only Me</option>
                  <option value="followers">Followers / Friends</option>
                  <option value="public">Public</option>
                </select>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 border-t border-slate-100 dark:border-slate-800 pt-2">
              {[
                {
                  label: 'Private account',
                  desc: 'Only approved followers can view your profile and future posts.',
                  checked: isPrivate,
                  onChange: setIsPrivate,
                },
                {
                  label: 'Discoverable in public directory',
                  desc: 'Allow verified members to find your public profile in search & directory.',
                  checked: discoverable,
                  onChange: setDiscoverable,
                },
                {
                  label: 'Share public location label',
                  desc: 'Off by default. Precise GPS location is never collected or displayed.',
                  checked: showLocationPublicly,
                  onChange: setShowLocationPublicly,
                },
                {
                  label: 'Product & security email updates',
                  desc: 'Important account security and platform announcements.',
                  checked: emailUpdates,
                  onChange: setEmailUpdates,
                },
                {
                  label: 'Mentions & replies alerts',
                  desc: 'In-app alerts when someone mentions your handle or replies.',
                  checked: mentionsAlerts,
                  onChange: setMentionsAlerts,
                },
                {
                  label: 'Messages & follows alerts',
                  desc: 'In-app alerts for new direct messages and follower activity.',
                  checked: messagesAlerts && followsAlerts,
                  onChange: (val: boolean) => {
                    setMessagesAlerts(val);
                    setFollowsAlerts(val);
                  },
                },
              ].map((item) => (
                <label key={item.label} className="py-3.5 flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="text-sm font-medium text-slate-900 dark:text-white block">
                      {item.label}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500 shrink-0"
                  />
                </label>
              ))}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save privacy preferences'}
            </button>
          </form>

          {/* Blocked Users Management */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Ban className="h-5 w-5 text-rose-500" />
              <div>
                <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Blocked Users ({blockedUsers.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage members you have blocked across profiles and calling settings.
                </p>
              </div>
            </div>
            {blockedUsers.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                You have not blocked anyone.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {blockedUsers.map((b) => (
                  <div key={b.blockedUid} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar src={b.photoURL} name={b.displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {b.displayName}
                        </p>
                        <p className="text-xs font-mono text-slate-500 truncate">@{b.username}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void unblockUser(profile.uid, b.blockedUid)
                          .then(() => notify(`Unblocked @${b.username}.`, 'info'))
                          .catch((err) => notify(parseStructuredError(err).message, 'error'))
                      }
                      className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                    >
                      Unblock
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'appearance' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
                Theme Preference
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                Saved to both this device and your private Firestore account settings.
              </p>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              {(
                [
                  ['light', 'Light', 'Crisp daylight canvas with high-contrast slate type.', Sun],
                  ['dark', 'Dark', 'Calm deep-navy workspace tuned for extended reading.', Moon],
                  ['system', 'System', 'Follows your operating system appearance automatically.', Monitor],
                ] as [ThemePreference, string, string, React.ComponentType<{ className?: string }>][]
              ).map(([id, label, desc, Icon]) => {
                const active = theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => void handleSelectTheme(id)}
                    className={`text-left rounded-2xl border p-5 transition-colors ${
                      active
                        ? 'border-sky-500 bg-sky-50/70 dark:bg-sky-950/40'
                        : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 mb-3 ${
                        active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    />
                    <p className="font-semibold text-sm text-slate-900 dark:text-white">{label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                      {desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-sky-600 dark:text-sky-400" />
              <div>
                <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                  Profile Accent Preset
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Customizes your profile banner fallback gradient and avatar border ring.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {PROFILE_ACCENT_PRESETS.map((preset) => {
                const active = (profile.accentPreset || 'sky') === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSelectAccent(preset.id)}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium transition-colors ${
                      active
                        ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 rounded-full ${preset.swatchClass}`} />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'requests' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSubmitRequest}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4"
          >
            <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
              Submit an Account or Support Request
            </h2>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Request type
                </label>
                <select
                  value={reqType}
                  onChange={(e) =>
                    setReqType(e.target.value as 'data_export' | 'support' | 'verification_interest')
                  }
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="data_export">Data export request</option>
                  <option value="support">Support inquiry</option>
                  <option value="verification_interest">Verification interest</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Subject
                </label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.REQUEST_SUBJECT_MAX}
                  value={reqSubject}
                  onChange={(e) => setReqSubject(e.target.value)}
                  placeholder="Short summary"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Details
              </label>
              <textarea
                rows={3}
                required
                maxLength={VALIDATION_LIMITS.REQUEST_MESSAGE_MAX}
                value={reqMessage}
                onChange={(e) => setReqMessage(e.target.value)}
                placeholder="Describe your request clearly..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {saving ? 'Submitting...' : 'Submit request'}
            </button>
          </form>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
            <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
              Your Submitted Requests
            </h3>
            {loadingReqs ? (
              <div className="space-y-3">
                <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : requests.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                You have not submitted any requests yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {requests.map((r) => (
                  <div key={r.id} className="py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        {r.subject}
                      </p>
                      <span className="text-xs font-medium capitalize text-sky-600 dark:text-sky-400">
                        {r.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {r.type.replace('_', ' ')} · {formatRelativeDate(r.createdAt?.toDate ? r.createdAt.toDate() : null)}
                    </p>
                    <p className="text-sm text-slate-600 dark:text-slate-300 mt-1.5">{r.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'lifecycle' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-5">
            <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
              Account Status & Lifecycle
            </h2>

            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
                <MailCheck className="h-5 w-5 text-emerald-500 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Email verification</p>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {user.emailVerified ? 'Verified' : 'Pending verification'}
                  </p>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex items-center gap-3">
                <ShieldCheck className="h-5 w-5 text-sky-500 shrink-0" />
                <div>
                  <p className="text-xs text-slate-500">Account status</p>
                  <p className="font-semibold capitalize text-slate-900 dark:text-white">
                    {profile.accountStatus.replace('_', ' ')}
                  </p>
                </div>
              </div>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Deactivating hides your profile from public discovery immediately without deleting your
              records. Requesting deletion flags your account and opens a review ticket; permanent
              removal of Firestore, Storage, and Auth records must be executed by the project
              administrator (or scheduled Cloud Functions). You can also submit a data export
              request anytime under the Requests tab.
            </p>

            {profile.accountStatus !== 'active' ? (
              <button
                type="button"
                disabled={saving}
                onClick={handleReactivate}
                className="px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
              >
                Reactivate account
              </button>
            ) : (
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmMode('deactivate')}
                  className="px-5 py-2.5 rounded-xl border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-sm font-medium transition-colors"
                >
                  Deactivate account
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmMode('delete')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-rose-300 dark:border-rose-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-sm font-medium transition-colors"
                >
                  <AlertTriangle className="h-4 w-4" />
                  Request account deletion
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmMode === 'deactivate'}
        title="Deactivate your account?"
        description="Your public profile will immediately be hidden from the CONNECTLY directory. You can reactivate it anytime by signing back in."
        confirmLabel="Deactivate"
        tone="primary"
        busy={saving}
        onConfirm={() => void handleConfirmLifecycle()}
        onCancel={() => setConfirmMode(null)}
      />

      <ConfirmDialog
        open={confirmMode === 'delete'}
        title="Request permanent account deletion?"
        description="Your profile status will change to deletion requested and a formal ticket will be created in accountRequests for administrator review and removal."
        confirmLabel="Submit deletion request"
        tone="danger"
        busy={saving}
        onConfirm={() => void handleConfirmLifecycle()}
        onCancel={() => setConfirmMode(null)}
      />
    </div>
  );
};
