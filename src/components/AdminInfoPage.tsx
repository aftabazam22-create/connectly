import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Code2,
  Globe,
  Mail,
  ShieldCheck,
  Edit3,
  Save,
  X,
  ExternalLink,
  ArrowLeft,
  ClipboardList,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { AdminMediaSettingsCard } from './AdminMediaSettingsCard';
import { useAuth } from '../contexts/AuthContext';
import {
  listAdminAuditLogs,
  listAllAccountRequestsForAdmin,
  reviewAccountRequest,
  saveAdminInfoConfig,
} from '../lib/profileService';
import { formatRelativeDate, isValidOptionalUrl, parseStructuredError } from '../lib/validation';
import {
  AccountRequest,
  AccountRequestStatus,
  AdminAuditLog,
  AdminInfoConfig,
  AppRoute,
  LegalTab,
  MediaSettingsConfig,
  VALIDATION_LIMITS,
} from '../types/connectly';

interface AdminInfoPageProps {
  adminInfo: AdminInfoConfig;
  onAdminInfoUpdated: (next: AdminInfoConfig) => void;
  mediaSettings?: MediaSettingsConfig;
  onMediaSettingsUpdated?: (next: MediaSettingsConfig) => void;
  onNavigate: (route: AppRoute, legalTab?: LegalTab) => void;
  standalone?: boolean;
}

export const AdminInfoPage: React.FC<AdminInfoPageProps> = ({
  adminInfo,
  onAdminInfoUpdated,
  mediaSettings,
  onMediaSettingsUpdated,
  onNavigate,
  standalone = false,
}) => {
  const { user, isAdmin, notify } = useAuth();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state synced with adminInfo
  const [fullName, setFullName] = useState(adminInfo.fullName);
  const [roleTitle, setRoleTitle] = useState(adminInfo.roleTitle);
  const [country, setCountry] = useState(adminInfo.country);
  const [city, setCity] = useState(adminInfo.city);
  const [bio, setBio] = useState(adminInfo.bio);
  const [skillsText, setSkillsText] = useState(adminInfo.skills.join(', '));
  const [contactEmail, setContactEmail] = useState(adminInfo.contactEmail);
  const [website, setWebsite] = useState(adminInfo.website);
  const [github, setGithub] = useState(adminInfo.github);
  const [linkedin, setLinkedin] = useState(adminInfo.linkedin);
  const [socialHandle, setSocialHandle] = useState(adminInfo.socialHandle);
  const [missionStatement, setMissionStatement] = useState(adminInfo.missionStatement);

  // Admin-only management panels
  const [adminRequests, setAdminRequests] = useState<AccountRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [loadingAdminPanels, setLoadingAdminPanels] = useState(false);

  useEffect(() => {
    setFullName(adminInfo.fullName);
    setRoleTitle(adminInfo.roleTitle);
    setCountry(adminInfo.country);
    setCity(adminInfo.city);
    setBio(adminInfo.bio);
    setSkillsText(adminInfo.skills.join(', '));
    setContactEmail(adminInfo.contactEmail);
    setWebsite(adminInfo.website);
    setGithub(adminInfo.github);
    setLinkedin(adminInfo.linkedin);
    setSocialHandle(adminInfo.socialHandle);
    setMissionStatement(adminInfo.missionStatement);
  }, [adminInfo]);

  const loadAdminPanels = async () => {
    if (!isAdmin) return;
    setLoadingAdminPanels(true);
    try {
      const [reqs, logs] = await Promise.all([
        listAllAccountRequestsForAdmin(),
        listAdminAuditLogs(),
      ]);
      setAdminRequests(reqs);
      setAuditLogs(logs);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setLoadingAdminPanels(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadAdminPanels();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isAdmin) return;

    if (
      !isValidOptionalUrl(website) ||
      !isValidOptionalUrl(github) ||
      !isValidOptionalUrl(linkedin)
    ) {
      notify('Please provide valid URLs for website, GitHub, and LinkedIn.', 'error');
      return;
    }

    const skills = skillsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, VALIDATION_LIMITS.ADMIN_SKILLS_MAX);

    setSaving(true);
    try {
      const updated = await saveAdminInfoConfig(user.uid, {
        fullName,
        roleTitle,
        country,
        city,
        bio,
        skills,
        contactEmail,
        website,
        github,
        linkedin,
        socialHandle,
        missionStatement,
      });
      onAdminInfoUpdated(updated);
      setEditing(false);
      notify('Admin Information updated and logged.', 'success');
      await loadAdminPanels();
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateRequestStatus = async (requestId: string, nextStatus: AccountRequestStatus) => {
    if (!user || !isAdmin) return;
    try {
      await reviewAccountRequest(user.uid, requestId, nextStatus);
      notify(`Request marked ${nextStatus}.`, 'success');
      await loadAdminPanels();
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const lastUpdated = adminInfo.updatedAt?.toDate ? adminInfo.updatedAt.toDate() : null;
  const locationLabel = adminInfo.city
    ? `${adminInfo.city}, ${adminInfo.country}`
    : adminInfo.country;

  const content = (
    <div className="space-y-8">
      {standalone && (
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to CONNECTLY
          </button>
          <button
            type="button"
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors"
          >
            Sign In
          </button>
        </div>
      )}

      {/* Hero Header Card */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="h-32 sm:h-40 bg-gradient-to-r from-slate-950 via-blue-950 to-sky-900 relative flex items-center px-6 sm:px-10">
          <div className="flex items-center gap-4 text-white">
            <BrandMark size="lg" className="ring-white/20" />
            <div>
              <p className="text-xs font-medium text-sky-300">CONNECTLY Administration</p>
              <p className="font-display font-semibold text-sm sm:text-base text-white/90">
                Founder & Platform Creator Profile
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-10">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
            <div>
              <h1 className="font-display font-bold text-3xl sm:text-4xl text-slate-900 dark:text-white tracking-tight">
                {adminInfo.fullName}
              </h1>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600 dark:text-slate-300 mt-2">
                <span className="inline-flex items-center gap-1.5">
                  <Code2 className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  {adminInfo.roleTitle}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-sky-600 dark:text-sky-400" />
                  {locationLabel}
                </span>
                {adminInfo.socialHandle && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                      {adminInfo.socialHandle}
                    </span>
                  </>
                )}
              </div>
            </div>

            {isAdmin && !editing && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="self-start inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-4 w-4" />
                Edit Information
              </button>
            )}
          </div>

          {!editing ? (
            <div className="grid lg:grid-cols-12 gap-8 pt-6 border-t border-slate-100 dark:border-slate-800">
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-2">
                    About the Creator
                  </h2>
                  <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                    {adminInfo.bio}
                  </p>
                </div>

                {adminInfo.missionStatement && (
                  <div>
                    <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-2">
                      Mission for CONNECTLY
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                      {adminInfo.missionStatement}
                    </p>
                  </div>
                )}

                {adminInfo.skills.length > 0 && (
                  <div>
                    <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-3">
                      Core Engineering Focus
                    </h2>
                    <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                      {adminInfo.skills.map((skill) => (
                        <li
                          key={skill}
                          className="pb-2 border-b border-slate-100 dark:border-slate-800/80"
                        >
                          {skill}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 space-y-6">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-6">
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white mb-4">
                    Quick Details
                  </h2>
                  <dl className="space-y-3.5 text-sm">
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Name</dt>
                      <dd className="font-medium text-slate-900 dark:text-white text-right">
                        {adminInfo.fullName}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Role</dt>
                      <dd className="font-medium text-slate-900 dark:text-white text-right">
                        {adminInfo.roleTitle}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Location</dt>
                      <dd className="font-medium text-slate-900 dark:text-white text-right">
                        {locationLabel}
                      </dd>
                    </div>
                    <div className="flex items-start justify-between gap-3">
                      <dt className="text-slate-500 dark:text-slate-400">Platform</dt>
                      <dd className="font-medium text-slate-900 dark:text-white text-right">
                        CONNECTLY
                      </dd>
                    </div>
                    {lastUpdated && (
                      <div className="flex items-start justify-between gap-3">
                        <dt className="text-slate-500 dark:text-slate-400">Last updated</dt>
                        <dd className="font-mono text-xs text-slate-700 dark:text-slate-300 text-right">
                          {formatRelativeDate(lastUpdated)}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-6 space-y-3">
                  <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                    Contact & Links
                  </h2>

                  {adminInfo.contactEmail || adminInfo.website || adminInfo.github || adminInfo.linkedin ? (
                    <div className="space-y-2.5 text-sm">
                      {adminInfo.contactEmail && (
                        <a
                          href={`mailto:${adminInfo.contactEmail}`}
                          className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
                        >
                          <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                          <span className="truncate">{adminInfo.contactEmail}</span>
                        </a>
                      )}
                      {adminInfo.website && (
                        <a
                          href={adminInfo.website}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <Globe className="h-4 w-4 shrink-0" />
                          <span className="truncate">{adminInfo.website.replace(/^https?:\/\//, '')}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}
                      {adminInfo.github && (
                        <a
                          href={adminInfo.github}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <Code2 className="h-4 w-4 shrink-0" />
                          <span className="truncate">GitHub Profile</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}
                      {adminInfo.linkedin && (
                        <a
                          href={adminInfo.linkedin}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 hover:underline"
                        >
                          <ShieldCheck className="h-4 w-4 shrink-0" />
                          <span className="truncate">LinkedIn Profile</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                      Public contact email and external links can be added anytime by the verified
                      administrator using the Edit Information button.
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-200/80 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => onNavigate('legal', 'support')}
                      className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      Need help? Open Support & Contact
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSave}
              className="pt-6 border-t border-slate-100 dark:border-slate-800 space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
                  Edit Admin Information (Saved to Firestore)
                </h2>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                >
                  <X className="h-4 w-4" />
                  Cancel
                </button>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.ADMIN_FULL_NAME_MAX}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Role / Title
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.ADMIN_ROLE_TITLE_MAX}
                    value={roleTitle}
                    onChange={(e) => setRoleTitle(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Country
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VALIDATION_LIMITS.ADMIN_COUNTRY_MAX}
                    value={country}
                    onChange={(e) => setCountry(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    City (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.ADMIN_CITY_MAX}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g. Dhaka"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Biography
                </label>
                <textarea
                  rows={4}
                  required
                  maxLength={VALIDATION_LIMITS.ADMIN_BIO_MAX}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Mission Statement
                </label>
                <textarea
                  rows={2}
                  maxLength={VALIDATION_LIMITS.ADMIN_MISSION_MAX}
                  value={missionStatement}
                  onChange={(e) => setMissionStatement(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  Skills (comma-separated, up to 12)
                </label>
                <input
                  type="text"
                  value={skillsText}
                  onChange={(e) => setSkillsText(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Public Handle
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.ADMIN_SOCIAL_MAX}
                    value={socialHandle}
                    onChange={(e) => setSocialHandle(e.target.value)}
                    placeholder="@ayhejaj"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Public Contact Email (optional)
                  </label>
                  <input
                    type="email"
                    maxLength={VALIDATION_LIMITS.EMAIL_MAX}
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    Website URL (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.WEBSITE_MAX}
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    GitHub URL (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.WEBSITE_MAX}
                    value={github}
                    onChange={(e) => setGithub(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    LinkedIn URL (optional)
                  </label>
                  <input
                    type="text"
                    maxLength={VALIDATION_LIMITS.WEBSITE_MAX}
                    value={linkedin}
                    onChange={(e) => setLinkedin(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {saving ? 'Saving...' : 'Save Admin Information'}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Admin-only Review Queue & Audit Log */}
      {isAdmin && (
        <div className="grid lg:grid-cols-2 gap-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center gap-2 mb-4">
              <ClipboardList className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Account & Support Requests
              </h2>
            </div>

            {loadingAdminPanels ? (
              <div className="space-y-2.5">
                <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : adminRequests.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No pending requests in Firestore.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {adminRequests.map((req) => (
                  <div key={req.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                          {req.subject}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {req.type.replace('_', ' ')} · Status: {req.status}
                        </p>
                      </div>
                      {req.status !== 'closed' && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {req.status === 'open' && (
                            <button
                              type="button"
                              onClick={() => void handleUpdateRequestStatus(req.id, 'reviewed')}
                              className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Mark reviewed
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleUpdateRequestStatus(req.id, 'closed')}
                            className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium hover:opacity-90"
                          >
                            Close
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {req.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="h-4.5 w-4.5 text-sky-600 dark:text-sky-400" />
              <h2 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Immutable Admin Audit Log
              </h2>
            </div>

            {loadingAdminPanels ? (
              <div className="space-y-2.5">
                <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-12 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : auditLogs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No administrative edits recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm text-slate-900 dark:text-white">{log.summary}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                      {log.action} · {formatRelativeDate(log.createdAt?.toDate ? log.createdAt.toDate() : null)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {isAdmin && mediaSettings && onMediaSettingsUpdated && (
        <AdminMediaSettingsCard
          mediaSettings={mediaSettings}
          onUpdated={onMediaSettingsUpdated}
        />
      )}
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">{content}</div>
      </div>
    );
  }

  return content;
};
