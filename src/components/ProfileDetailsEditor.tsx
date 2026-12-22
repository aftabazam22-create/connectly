import React, { useEffect, useState } from 'react';
import {
  Briefcase,
  Eye,
  GraduationCap,
  Heart,
  Lock,
  MapPin,
  Plus,
  Save,
  Sparkles,
  Trash2,
  User,
  Users,
  Globe,
  X,
  Palette,
} from 'lucide-react';
import {
  buildPublicDetailsSummary,
  getUserProfileDetails,
  saveProfileDetails,
} from '../lib/profileService';
import { parseStructuredError } from '../lib/validation';
import {
  createEmptyProfileDetails,
  EducationEntry,
  PROFILE_ACCENT_PRESETS,
  ProfileAccentPreset,
  ProfileFieldVisibility,
  ProfileFieldVisibilityMap,
  RELATIONSHIP_OPTIONS,
  RelationshipStatusOption,
  UserProfile,
  UserProfileDetails,
  WorkplaceEntry,
} from '../types/connectly';

interface ProfileDetailsEditorProps {
  profile: UserProfile;
  onProfileUpdated: (next: UserProfile) => void;
  notify: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

const VisibilitySelect: React.FC<{
  value: ProfileFieldVisibility;
  onChange: (next: ProfileFieldVisibility) => void;
  label: string;
}> = ({ value, onChange, label }) => {
  const Icon = value === 'public' ? Globe : value === 'followers' ? Users : Lock;
  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 shrink-0">
      <Icon className="h-3 w-3 text-slate-400" />
      <select
        aria-label={`Visibility for ${label}`}
        value={value}
        onChange={(e) => onChange(e.target.value as ProfileFieldVisibility)}
        className="bg-transparent text-[11px] font-medium text-slate-700 dark:text-slate-200 focus:outline-none"
      >
        <option value="public">Public</option>
        <option value="followers">Followers</option>
        <option value="only_me">Only Me</option>
      </select>
    </div>
  );
};

const TagEditor: React.FC<{
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  placeholder: string;
  maxItems?: number;
  visibility: ProfileFieldVisibility;
  onVisibilityChange: (next: ProfileFieldVisibility) => void;
}> = ({
  label,
  items,
  onChange,
  placeholder,
  maxItems = 12,
  visibility,
  onVisibilityChange,
}) => {
  const [draft, setDraft] = useState('');

  const add = () => {
    const clean = draft.trim().slice(0, 40);
    if (!clean) return;
    if (items.length >= maxItems) return;
    if (!items.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      onChange([...items, clean]);
    }
    setDraft('');
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {label} <span className="font-normal text-slate-400">({items.length}/{maxItems})</span>
        </label>
        <VisibilitySelect value={visibility} onChange={onVisibilityChange} label={label} />
      </div>
      <div className="flex gap-2">
        <input
          type="text"
          maxLength={40}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
        />
        <button
          type="button"
          onClick={add}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5" /> Add
        </button>
      </div>
      {items.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200"
            >
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() => onChange(items.filter((x) => x !== item))}
                className="text-slate-400 hover:text-rose-500"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export const ProfileDetailsEditor: React.FC<ProfileDetailsEditorProps> = ({
  profile,
  onProfileUpdated,
  notify,
}) => {
  const [details, setDetails] = useState<UserProfileDetails>(() =>
    createEmptyProfileDetails(profile.uid),
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getUserProfileDetails(profile.uid)
      .then((loaded) => {
        if (!active) return;
        if (loaded) {
          setDetails(loaded);
        } else {
          const empty = createEmptyProfileDetails(profile.uid);
          if (profile.accentPreset) empty.accentPreset = profile.accentPreset;
          setDetails(empty);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile.uid, profile.accentPreset]);

  const setVis = (key: keyof ProfileFieldVisibilityMap, val: ProfileFieldVisibility) => {
    setDetails((prev) => ({
      ...prev,
      fieldVisibility: {
        ...prev.fieldVisibility,
        [key]: val,
      },
    }));
  };

  const addWorkplace = () => {
    if (details.workplaces.length >= 6) return;
    setDetails((prev) => ({
      ...prev,
      workplaces: [
        ...prev.workplaces,
        { company: '', title: '', period: '', isCurrent: prev.workplaces.length === 0 },
      ],
    }));
  };

  const updateWorkplace = (idx: number, patch: Partial<WorkplaceEntry>) => {
    setDetails((prev) => ({
      ...prev,
      workplaces: prev.workplaces.map((w, i) => (i === idx ? { ...w, ...patch } : w)),
    }));
  };

  const addEducation = () => {
    if (details.education.length >= 6) return;
    setDetails((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        { school: '', degree: '', subject: '', graduationYear: '' },
      ],
    }));
  };

  const updateEducation = (idx: number, patch: Partial<EducationEntry>) => {
    setDetails((prev) => ({
      ...prev,
      education: prev.education.map((e, i) => (i === idx ? { ...e, ...patch } : e)),
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const result = await saveProfileDetails(profile.uid, {
        pronouns: details.pronouns,
        city: details.city,
        country: details.country,
        workplaces: details.workplaces,
        education: details.education,
        currentCity: details.currentCity,
        hometown: details.hometown,
        placesLived: details.placesLived,
        hobbies: details.hobbies,
        interests: details.interests,
        favoriteTopics: details.favoriteTopics,
        favoriteMusic: details.favoriteMusic,
        favoriteMovies: details.favoriteMovies,
        favoriteBooks: details.favoriteBooks,
        favoriteSports: details.favoriteSports,
        relationshipStatus: details.relationshipStatus,
        fieldVisibility: details.fieldVisibility,
        accentPreset: details.accentPreset,
      });
      setDetails(result.details);
      onProfileUpdated(result.profile);
      notify(
        'Extended profile saved. Only fields set to Public were published to your public profile.',
        'success',
      );
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  const publicPreview = buildPublicDetailsSummary(details);
  const publicEntriesCount = Object.keys(publicPreview).length;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
        <div>
          <h2 className="font-display font-semibold text-lg text-slate-900 dark:text-white">
            Profile Details & Per-Field Privacy
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
            Every field below is optional and stored inside your owner-only private record (<span className="font-mono">/users/{profile.uid}/private/profileDetails</span>). Only items marked <span className="font-semibold">Public</span> are copied to your public profile summary—private items are never sent to public viewers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPreviewOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
        >
          <Eye className="h-3.5 w-3.5" />
          Preview as Public
        </button>
      </div>

      {/* 1. Basic Information */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <User className="h-4 w-4 text-sky-500" />
          Basic Information
        </h3>
        <div className="grid sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Pronouns</label>
              <VisibilitySelect value={details.fieldVisibility.pronouns} onChange={(v) => setVis('pronouns', v)} label="Pronouns" />
            </div>
            <input
              type="text"
              maxLength={40}
              value={details.pronouns}
              onChange={(e) => setDetails((p) => ({ ...p, pronouns: e.target.value }))}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">City / town</label>
              <VisibilitySelect value={details.fieldVisibility.city} onChange={(v) => setVis('city', v)} label="City" />
            </div>
            <input
              type="text"
              maxLength={80}
              value={details.city}
              onChange={(e) => setDetails((p) => ({ ...p, city: e.target.value }))}
              placeholder="e.g. Dhaka"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Country</label>
              <VisibilitySelect value={details.fieldVisibility.country} onChange={(v) => setVis('country', v)} label="Country" />
            </div>
            <input
              type="text"
              maxLength={80}
              value={details.country}
              onChange={(e) => setDetails((p) => ({ ...p, country: e.target.value }))}
              placeholder="e.g. Bangladesh"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
        </div>
      </section>

      {/* 2. Work & Education */}
      <section className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Briefcase className="h-4 w-4 text-sky-500" />
            Work Experience
          </h3>
          <div className="flex items-center gap-2">
            <VisibilitySelect value={details.fieldVisibility.workplaces} onChange={(v) => setVis('workplaces', v)} label="Work" />
            <button
              type="button"
              onClick={addWorkplace}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="h-3 w-3" /> Add role
            </button>
          </div>
        </div>

        {details.workplaces.length === 0 ? (
          <p className="text-xs text-slate-400">No workplace entries added yet.</p>
        ) : (
          <div className="space-y-3">
            {details.workplaces.map((w, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-2.5">
                <div className="grid sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    maxLength={80}
                    value={w.title}
                    onChange={(e) => updateWorkplace(idx, { title: e.target.value })}
                    placeholder="Job title"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={w.company}
                    onChange={(e) => updateWorkplace(idx, { company: e.target.value })}
                    placeholder="Workplace / organization"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={40}
                    value={w.period}
                    onChange={(e) => updateWorkplace(idx, { period: e.target.value })}
                    placeholder="Years (e.g. 2023–Present)"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={w.isCurrent}
                      onChange={(e) => updateWorkplace(idx, { isCurrent: e.target.checked })}
                      className="rounded text-sky-600"
                    />
                    Current workplace
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setDetails((prev) => ({
                        ...prev,
                        workplaces: prev.workplaces.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-rose-500 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <GraduationCap className="h-4 w-4 text-sky-500" />
            Education
          </h3>
          <div className="flex items-center gap-2">
            <VisibilitySelect value={details.fieldVisibility.education} onChange={(v) => setVis('education', v)} label="Education" />
            <button
              type="button"
              onClick={addEducation}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Plus className="h-3 w-3" /> Add school
            </button>
          </div>
        </div>

        {details.education.length === 0 ? (
          <p className="text-xs text-slate-400">No education entries added yet.</p>
        ) : (
          <div className="space-y-3">
            {details.education.map((ed, idx) => (
              <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 p-3 space-y-2.5">
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={100}
                    value={ed.school}
                    onChange={(e) => updateEducation(idx, { school: e.target.value })}
                    placeholder="School, college, or university"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={ed.degree}
                    onChange={(e) => updateEducation(idx, { degree: e.target.value })}
                    placeholder="Degree / course"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    value={ed.subject}
                    onChange={(e) => updateEducation(idx, { subject: e.target.value })}
                    placeholder="Study subject / major"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    maxLength={10}
                    value={ed.graduationYear}
                    onChange={(e) => updateEducation(idx, { graduationYear: e.target.value })}
                    placeholder="Graduation year (optional)"
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      setDetails((prev) => ({
                        ...prev,
                        education: prev.education.filter((_, i) => i !== idx),
                      }))
                    }
                    className="inline-flex items-center gap-1 text-xs text-rose-500 hover:underline"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. Places Lived */}
      <section className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <MapPin className="h-4 w-4 text-sky-500" />
            Places Lived
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
            Enter city or region labels manually. CONNECTLY never collects precise GPS coordinates or live location.
          </p>
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Current city</label>
              <VisibilitySelect value={details.fieldVisibility.currentCity} onChange={(v) => setVis('currentCity', v)} label="Current city" />
            </div>
            <input
              type="text"
              maxLength={80}
              value={details.currentCity}
              onChange={(e) => setDetails((p) => ({ ...p, currentCity: e.target.value }))}
              placeholder="City / region"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Hometown</label>
              <VisibilitySelect value={details.fieldVisibility.hometown} onChange={(v) => setVis('hometown', v)} label="Hometown" />
            </div>
            <input
              type="text"
              maxLength={80}
              value={details.hometown}
              onChange={(e) => setDetails((p) => ({ ...p, hometown: e.target.value }))}
              placeholder="Where you grew up"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
        </div>
        <TagEditor
          label="Other places lived"
          items={details.placesLived}
          onChange={(next) => setDetails((p) => ({ ...p, placesLived: next }))}
          placeholder="Add a city or region and press Enter"
          maxItems={10}
          visibility={details.fieldVisibility.placesLived}
          onVisibilityChange={(v) => setVis('placesLived', v)}
        />
      </section>

      {/* 4. Interests & Hobbies */}
      <section className="space-y-4 border-t border-slate-100 dark:border-slate-800 pt-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-sky-500" />
          Interests, Hobbies & Favorites
        </h3>
        <TagEditor
          label="Hobbies"
          items={details.hobbies}
          onChange={(next) => setDetails((p) => ({ ...p, hobbies: next }))}
          placeholder="e.g. Coding, Photography, Cricket..."
          maxItems={15}
          visibility={details.fieldVisibility.hobbies}
          onVisibilityChange={(v) => setVis('hobbies', v)}
        />
        <TagEditor
          label="Interests"
          items={details.interests}
          onChange={(next) => setDetails((p) => ({ ...p, interests: next }))}
          placeholder="e.g. Open source, UI design, Travel..."
          maxItems={15}
          visibility={details.fieldVisibility.interests}
          onVisibilityChange={(v) => setVis('interests', v)}
        />
        <TagEditor
          label="Favorite topics"
          items={details.favoriteTopics}
          onChange={(next) => setDetails((p) => ({ ...p, favoriteTopics: next }))}
          placeholder="e.g. AI, History, Technology..."
          maxItems={12}
          visibility={details.fieldVisibility.favoriteTopics}
          onVisibilityChange={(v) => setVis('favoriteTopics', v)}
        />
        <TagEditor
          label="Favorite sports / activities"
          items={details.favoriteSports}
          onChange={(next) => setDetails((p) => ({ ...p, favoriteSports: next }))}
          placeholder="e.g. Football, Running, Chess..."
          maxItems={12}
          visibility={details.fieldVisibility.favoriteSports}
          onVisibilityChange={(v) => setVis('favoriteSports', v)}
        />
        <div className="grid sm:grid-cols-3 gap-4 pt-1">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Music</label>
              <VisibilitySelect value={details.fieldVisibility.favoriteMusic} onChange={(v) => setVis('favoriteMusic', v)} label="Music" />
            </div>
            <input
              type="text"
              maxLength={140}
              value={details.favoriteMusic}
              onChange={(e) => setDetails((p) => ({ ...p, favoriteMusic: e.target.value }))}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Movies</label>
              <VisibilitySelect value={details.fieldVisibility.favoriteMovies} onChange={(v) => setVis('favoriteMovies', v)} label="Movies" />
            </div>
            <input
              type="text"
              maxLength={140}
              value={details.favoriteMovies}
              onChange={(e) => setDetails((p) => ({ ...p, favoriteMovies: e.target.value }))}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">Books</label>
              <VisibilitySelect value={details.fieldVisibility.favoriteBooks} onChange={(v) => setVis('favoriteBooks', v)} label="Books" />
            </div>
            <input
              type="text"
              maxLength={140}
              value={details.favoriteBooks}
              onChange={(e) => setDetails((p) => ({ ...p, favoriteBooks: e.target.value }))}
              placeholder="Optional"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
          </div>
        </div>
      </section>

      {/* 5. Relationship Status (optional, Only Me by default) */}
      <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Heart className="h-4 w-4 text-sky-500" />
              Relationship Status (Optional)
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Defaults to <span className="font-semibold">Only Me</span>. Never required, and never collects or publishes another person&apos;s identity.
            </p>
          </div>
          <VisibilitySelect
            value={details.fieldVisibility.relationshipStatus}
            onChange={(v) => setVis('relationshipStatus', v)}
            label="Relationship status"
          />
        </div>
        <select
          value={details.relationshipStatus}
          onChange={(e) =>
            setDetails((p) => ({
              ...p,
              relationshipStatus: e.target.value as RelationshipStatusOption,
            }))
          }
          className="w-full sm:w-72 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
        >
          {RELATIONSHIP_OPTIONS.map((opt) => (
            <option key={opt.id || 'none'} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      </section>

      {/* 6. Profile Accent Customization */}
      <section className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Palette className="h-4 w-4 text-sky-500" />
          Profile Accent Theme
        </h3>
        <div className="flex flex-wrap gap-2">
          {PROFILE_ACCENT_PRESETS.map((preset) => {
            const active = details.accentPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  setDetails((p) => ({ ...p, accentPreset: preset.id as ProfileAccentPreset }))
                }
                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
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
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {publicEntriesCount} section{publicEntriesCount === 1 ? '' : 's'} currently set to Public.
        </p>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold transition-colors disabled:opacity-60"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving details...' : 'Save profile details'}
        </button>
      </div>

      {/* Preview as Public Modal */}
      {previewOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-slate-900 dark:text-white">
                Public Profile Preview
              </h3>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Only these fields will be stored inside your public document and shown to everyone. Fields marked Followers or Only Me stay strictly private.
            </p>
            {publicEntriesCount === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center border border-dashed border-slate-200 dark:border-slate-700 rounded-xl">
                No extended details are set to Public.
              </p>
            ) : (
              <dl className="space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-3 max-h-72 overflow-y-auto">
                {publicPreview.pronouns && (
                  <div><dt className="text-slate-400">Pronouns</dt><dd className="font-medium">{publicPreview.pronouns}</dd></div>
                )}
                {(publicPreview.city || publicPreview.country) && (
                  <div><dt className="text-slate-400">Location</dt><dd className="font-medium">{[publicPreview.city, publicPreview.country].filter(Boolean).join(', ')}</dd></div>
                )}
                {publicPreview.workplaces && (
                  <div><dt className="text-slate-400">Work</dt><dd className="space-y-1">{publicPreview.workplaces.map((w, i) => <p key={i} className="font-medium">{w.title}{w.company ? ` at ${w.company}` : ''}</p>)}</dd></div>
                )}
                {publicPreview.education && (
                  <div><dt className="text-slate-400">Education</dt><dd className="space-y-1">{publicPreview.education.map((e, i) => <p key={i} className="font-medium">{e.school}{e.degree ? ` — ${e.degree}` : ''}</p>)}</dd></div>
                )}
                {publicPreview.hobbies && (
                  <div><dt className="text-slate-400">Hobbies</dt><dd className="font-medium">{publicPreview.hobbies.join(', ')}</dd></div>
                )}
                {publicPreview.interests && (
                  <div><dt className="text-slate-400">Interests</dt><dd className="font-medium">{publicPreview.interests.join(', ')}</dd></div>
                )}
                {publicPreview.favoriteTopics && (
                  <div><dt className="text-slate-400">Topics</dt><dd className="font-medium">{publicPreview.favoriteTopics.join(', ')}</dd></div>
                )}
                {publicPreview.favoriteSports && (
                  <div><dt className="text-slate-400">Sports</dt><dd className="font-medium">{publicPreview.favoriteSports.join(', ')}</dd></div>
                )}
                {publicPreview.relationshipStatus && (
                  <div>
                    <dt className="text-slate-400">Relationship</dt>
                    <dd className="font-medium">
                      {RELATIONSHIP_OPTIONS.find((o) => o.id === publicPreview.relationshipStatus)?.label}
                    </dd>
                  </div>
                )}
              </dl>
            )}
            <button
              type="button"
              onClick={() => setPreviewOpen(false)}
              className="w-full py-2.5 rounded-xl bg-sky-600 text-white text-xs font-semibold"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
