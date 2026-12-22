import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  setDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AccountRequest,
  AccountRequestStatus,
  AccountRequestType,
  AccountStatus,
  AdminAuditLog,
  AdminInfoConfig,
  AudienceSetting,
  DEFAULT_ADMIN_INFO,
  DEFAULT_FIELD_VISIBILITY,
  PROFILE_SCHEMA_VERSION,
  ProfileAccentPreset,
  ProfileFieldVisibility,
  PublicProfileDetailsSummary,
  ThemePreference,
  UserPrivateInfo,
  UserProfile,
  UserProfileDetails,
  VALIDATION_LIMITS,
} from '../types/connectly';
import { clampString, normalizeUsername, sanitizeUrl } from './validation';

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export async function checkIsAdminDoc(uid: string): Promise<boolean> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function isUsernameAvailable(rawUsername: string): Promise<boolean> {
  const username = normalizeUsername(rawUsername);
  if (!VALIDATION_LIMITS.USERNAME_PATTERN.test(username)) {
    return false;
  }
  const path = `usernames/${username}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', username));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserPrivateInfo(uid: string): Promise<UserPrivateInfo | null> {
  const path = `users/${uid}/private/info`;
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (!snap.exists()) return null;
    return snap.data() as UserPrivateInfo;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export interface CreateAccountProfileInput {
  uid: string;
  email: string;
  displayName: string;
  username: string;
  bio: string;
  website: string;
  photoURL: string;
  isPrivate: boolean;
  themePreference: ThemePreference;
}

export async function createUserAccountDocuments(
  input: CreateAccountProfileInput,
): Promise<{ profile: UserProfile; privateInfo: UserPrivateInfo }> {
  const username = normalizeUsername(input.username);
  const displayName = clampString(input.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX);
  const bio = clampString(input.bio, VALIDATION_LIMITS.BIO_MAX);
  const website = sanitizeUrl(input.website, VALIDATION_LIMITS.WEBSITE_MAX);
  const photoURL = sanitizeUrl(input.photoURL, VALIDATION_LIMITS.PHOTO_URL_MAX);
  const email = clampString(input.email, VALIDATION_LIMITS.EMAIL_MAX);

  const batch = writeBatch(db);
  const userRef = doc(db, 'users', input.uid);
  const privateRef = doc(db, 'users', input.uid, 'private', 'info');
  const usernameRef = doc(db, 'usernames', username);

  const profilePayload = {
    uid: input.uid,
    displayName,
    username,
    bio,
    photoURL,
    coverURL: '',
    website,
    locationPublic: '',
    isPrivate: input.isPrivate,
    accountStatus: 'active' as AccountStatus,
    isVerified: false,
    role: 'member' as const,
    followersCount: 0,
    followingCount: 0,
    postsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const privatePayload = {
    uid: input.uid,
    email,
    birthday: '',
    location: '',
    themePreference: input.themePreference,
    whoCanMessage: input.isPrivate ? ('followers' as AudienceSetting) : ('everyone' as AudienceSetting),
    whoCanComment: 'everyone' as AudienceSetting,
    whoCanTag: 'followers' as AudienceSetting,
    discoverable: !input.isPrivate,
    showLocationPublicly: false,
    emailUpdates: true,
    mentionsAlerts: true,
    messagesAlerts: true,
    followsAlerts: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const usernamePayload = {
    uid: input.uid,
    username,
    createdAt: serverTimestamp(),
  };

  batch.set(usernameRef, usernamePayload);
  batch.set(userRef, profilePayload);
  batch.set(privateRef, privatePayload);

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${input.uid}`);
  }

  const [freshProfile, freshPrivate] = await Promise.all([
    getUserProfile(input.uid),
    getUserPrivateInfo(input.uid),
  ]);

  if (!freshProfile || !freshPrivate) {
    throw new Error('Account profile was created, but could not be reloaded. Please refresh.');
  }

  return { profile: freshProfile, privateInfo: freshPrivate };
}

export interface UpdatePublicProfileInput {
  displayName: string;
  bio: string;
  photoURL: string;
  coverURL: string;
  website: string;
  locationPublic: string;
  isPrivate: boolean;
}

export async function updatePublicProfile(
  uid: string,
  input: UpdatePublicProfileInput,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampString(input.displayName, VALIDATION_LIMITS.DISPLAY_NAME_MAX),
      bio: clampString(input.bio, VALIDATION_LIMITS.BIO_MAX),
      photoURL: sanitizeUrl(input.photoURL, VALIDATION_LIMITS.PHOTO_URL_MAX),
      coverURL: sanitizeUrl(input.coverURL, VALIDATION_LIMITS.COVER_URL_MAX),
      website: sanitizeUrl(input.website, VALIDATION_LIMITS.WEBSITE_MAX),
      locationPublic: clampString(input.locationPublic, VALIDATION_LIMITS.LOCATION_PUBLIC_MAX),
      isPrivate: Boolean(input.isPrivate),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  const updated = await getUserProfile(uid);
  if (!updated) throw new Error('Unable to reload updated profile.');
  return updated;
}

export async function changeUsernameAtomic(
  uid: string,
  oldUsername: string,
  rawNewUsername: string,
): Promise<UserProfile> {
  const newUsername = normalizeUsername(rawNewUsername);
  const current = normalizeUsername(oldUsername);
  if (newUsername === current) {
    const existing = await getUserProfile(uid);
    if (!existing) throw new Error('Profile not found.');
    return existing;
  }

  const available = await isUsernameAvailable(newUsername);
  if (!available) {
    throw new Error('That username is already taken or invalid.');
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'usernames', newUsername), {
    uid,
    username: newUsername,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid), {
    username: newUsername,
    updatedAt: serverTimestamp(),
  });
  batch.delete(doc(db, 'usernames', current));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `usernames/${newUsername}`);
  }

  const updated = await getUserProfile(uid);
  if (!updated) throw new Error('Unable to reload profile after username update.');
  return updated;
}

export async function updateAccountLifecycleStatus(
  uid: string,
  status: AccountStatus,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      accountStatus: status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  const updated = await getUserProfile(uid);
  if (!updated) throw new Error('Unable to reload updated account status.');
  return updated;
}

export interface UpdatePrivateSettingsInput {
  birthday: string;
  location: string;
  themePreference: ThemePreference;
  whoCanMessage: AudienceSetting;
  whoCanComment: AudienceSetting;
  whoCanTag: AudienceSetting;
  whoCanFollow?: AudienceSetting;
  whoCanViewFriends?: AudienceSetting;
  whoCanSeeBirthday?: ProfileFieldVisibility;
  whoCanSeeLocation?: ProfileFieldVisibility;
  discoverable: boolean;
  showLocationPublicly: boolean;
  emailUpdates: boolean;
  mentionsAlerts: boolean;
  messagesAlerts: boolean;
  followsAlerts: boolean;
}

export async function updatePrivateSettings(
  uid: string,
  input: UpdatePrivateSettingsInput,
): Promise<UserPrivateInfo> {
  const path = `users/${uid}/private/info`;
  try {
    const patch: Record<string, unknown> = {
      birthday: clampString(input.birthday, VALIDATION_LIMITS.BIRTHDAY_MAX),
      location: clampString(input.location, VALIDATION_LIMITS.LOCATION_PRIVATE_MAX),
      themePreference: input.themePreference,
      whoCanMessage: input.whoCanMessage,
      whoCanComment: input.whoCanComment,
      whoCanTag: input.whoCanTag,
      discoverable: Boolean(input.discoverable),
      showLocationPublicly: Boolean(input.showLocationPublicly),
      emailUpdates: Boolean(input.emailUpdates),
      mentionsAlerts: Boolean(input.mentionsAlerts),
      messagesAlerts: Boolean(input.messagesAlerts),
      followsAlerts: Boolean(input.followsAlerts),
      updatedAt: serverTimestamp(),
    };
    if (input.whoCanFollow) patch.whoCanFollow = input.whoCanFollow;
    if (input.whoCanViewFriends) patch.whoCanViewFriends = input.whoCanViewFriends;
    if (input.whoCanSeeBirthday) patch.whoCanSeeBirthday = input.whoCanSeeBirthday;
    if (input.whoCanSeeLocation) patch.whoCanSeeLocation = input.whoCanSeeLocation;
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  const updated = await getUserPrivateInfo(uid);
  if (!updated) throw new Error('Unable to reload private settings.');
  return updated;
}

export async function updateThemePreferenceOnly(
  uid: string,
  themePreference: ThemePreference,
): Promise<void> {
  const path = `users/${uid}/private/info`;
  try {
    await updateDoc(doc(db, 'users', uid, 'private', 'info'), {
      themePreference,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface ProfilePhotoPatch {
  photoURL?: string;
  photoPath?: string;
  photoPosition?: string;
  coverURL?: string;
  coverPath?: string;
  coverPosition?: string;
  accentPreset?: ProfileAccentPreset;
}

/**
 * Updates only photo/cover URL, Storage object path, focal position, or accent preset
 * without touching unrelated profile fields or overwriting existing values.
 */
export async function updateProfilePhotoFields(
  uid: string,
  patch: ProfilePhotoPatch,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    schemaVersion: PROFILE_SCHEMA_VERSION,
    updatedAt: serverTimestamp(),
  };
  if (patch.photoURL !== undefined) {
    payload.photoURL = sanitizeUrl(patch.photoURL, VALIDATION_LIMITS.PHOTO_URL_MAX);
  }
  if (patch.photoPath !== undefined) {
    payload.photoPath = clampString(patch.photoPath, 300);
  }
  if (patch.photoPosition !== undefined) {
    payload.photoPosition = clampString(patch.photoPosition, 24);
  }
  if (patch.coverURL !== undefined) {
    payload.coverURL = sanitizeUrl(patch.coverURL, VALIDATION_LIMITS.COVER_URL_MAX);
  }
  if (patch.coverPath !== undefined) {
    payload.coverPath = clampString(patch.coverPath, 300);
  }
  if (patch.coverPosition !== undefined) {
    payload.coverPosition = clampString(patch.coverPosition, 24);
  }
  if (patch.accentPreset !== undefined) {
    payload.accentPreset = patch.accentPreset;
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  const updated = await getUserProfile(uid);
  if (!updated) throw new Error('Unable to reload updated profile.');
  return updated;
}

/**
 * Loads owner-isolated extended profile details from /users/{uid}/private/profileDetails.
 * Returns null cleanly for legacy accounts that have not added extended details yet.
 */
export async function getUserProfileDetails(uid: string): Promise<UserProfileDetails | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid, 'private', 'profileDetails'));
    if (!snap.exists()) return null;
    const raw = snap.data() as Partial<UserProfileDetails>;
    return {
      uid,
      pronouns: raw.pronouns || '',
      city: raw.city || '',
      country: raw.country || '',
      workplaces: Array.isArray(raw.workplaces) ? raw.workplaces : [],
      education: Array.isArray(raw.education) ? raw.education : [],
      currentCity: raw.currentCity || '',
      hometown: raw.hometown || '',
      placesLived: Array.isArray(raw.placesLived) ? raw.placesLived : [],
      hobbies: Array.isArray(raw.hobbies) ? raw.hobbies : [],
      interests: Array.isArray(raw.interests) ? raw.interests : [],
      favoriteTopics: Array.isArray(raw.favoriteTopics) ? raw.favoriteTopics : [],
      favoriteMusic: raw.favoriteMusic || '',
      favoriteMovies: raw.favoriteMovies || '',
      favoriteBooks: raw.favoriteBooks || '',
      favoriteSports: Array.isArray(raw.favoriteSports) ? raw.favoriteSports : [],
      relationshipStatus: raw.relationshipStatus || '',
      fieldVisibility: {
        ...DEFAULT_FIELD_VISIBILITY,
        ...(raw.fieldVisibility || {}),
      },
      accentPreset: raw.accentPreset || 'sky',
      schemaVersion: raw.schemaVersion || PROFILE_SCHEMA_VERSION,
      updatedAt: raw.updatedAt || null,
    };
  } catch {
    return null;
  }
}

/**
 * Strictly constructs the public-safe subset written to /users/{uid}.publicDetailsSummary.
 * Only fields explicitly set to 'public' are copied; 'followers', 'only_me', and birthday are NEVER included.
 */
export function buildPublicDetailsSummary(
  details: Omit<UserProfileDetails, 'uid' | 'updatedAt'>,
): PublicProfileDetailsSummary {
  const vis = details.fieldVisibility;
  const out: PublicProfileDetailsSummary = {};

  if (vis.pronouns === 'public' && details.pronouns.trim()) {
    out.pronouns = clampString(details.pronouns, 40);
  }
  if (vis.city === 'public' && details.city.trim()) {
    out.city = clampString(details.city, 80);
  }
  if (vis.country === 'public' && details.country.trim()) {
    out.country = clampString(details.country, 80);
  }
  if (vis.workplaces === 'public' && details.workplaces.length > 0) {
    out.workplaces = details.workplaces.slice(0, 6);
  }
  if (vis.education === 'public' && details.education.length > 0) {
    out.education = details.education.slice(0, 6);
  }
  if (vis.currentCity === 'public' && details.currentCity.trim()) {
    out.currentCity = clampString(details.currentCity, 80);
  }
  if (vis.hometown === 'public' && details.hometown.trim()) {
    out.hometown = clampString(details.hometown, 80);
  }
  if (vis.placesLived === 'public' && details.placesLived.length > 0) {
    out.placesLived = details.placesLived.slice(0, 10);
  }
  if (vis.hobbies === 'public' && details.hobbies.length > 0) {
    out.hobbies = details.hobbies.slice(0, 15);
  }
  if (vis.interests === 'public' && details.interests.length > 0) {
    out.interests = details.interests.slice(0, 15);
  }
  if (vis.favoriteTopics === 'public' && details.favoriteTopics.length > 0) {
    out.favoriteTopics = details.favoriteTopics.slice(0, 12);
  }
  if (vis.favoriteMusic === 'public' && details.favoriteMusic.trim()) {
    out.favoriteMusic = clampString(details.favoriteMusic, 140);
  }
  if (vis.favoriteMovies === 'public' && details.favoriteMovies.trim()) {
    out.favoriteMovies = clampString(details.favoriteMovies, 140);
  }
  if (vis.favoriteBooks === 'public' && details.favoriteBooks.trim()) {
    out.favoriteBooks = clampString(details.favoriteBooks, 140);
  }
  if (vis.favoriteSports === 'public' && details.favoriteSports.length > 0) {
    out.favoriteSports = details.favoriteSports.slice(0, 12);
  }
  if (vis.relationshipStatus === 'public' && details.relationshipStatus) {
    out.relationshipStatus = details.relationshipStatus;
  }

  return out;
}

/**
 * Atomically saves full owner-only profileDetails to /users/{uid}/private/profileDetails
 * and publishes ONLY fields marked 'public' to /users/{uid}.publicDetailsSummary.
 */
export async function saveProfileDetails(
  uid: string,
  input: Omit<UserProfileDetails, 'uid' | 'updatedAt' | 'schemaVersion'>,
): Promise<{ details: UserProfileDetails; profile: UserProfile }> {
  const cleanTags = (arr: string[], maxItems: number, maxLen = 40) =>
    Array.from(new Set(arr.map((s) => clampString(s, maxLen)).filter(Boolean))).slice(0, maxItems);

  const sanitized: Omit<UserProfileDetails, 'uid' | 'updatedAt'> = {
    pronouns: clampString(input.pronouns, 40),
    city: clampString(input.city, 80),
    country: clampString(input.country, 80),
    workplaces: input.workplaces
      .filter((w) => w.company.trim() || w.title.trim())
      .slice(0, 6)
      .map((w) => ({
        company: clampString(w.company, 80),
        title: clampString(w.title, 80),
        period: clampString(w.period, 40),
        isCurrent: Boolean(w.isCurrent),
      })),
    education: input.education
      .filter((e) => e.school.trim())
      .slice(0, 6)
      .map((e) => ({
        school: clampString(e.school, 100),
        degree: clampString(e.degree, 80),
        subject: clampString(e.subject, 80),
        graduationYear: clampString(e.graduationYear, 10),
      })),
    currentCity: clampString(input.currentCity, 80),
    hometown: clampString(input.hometown, 80),
    placesLived: cleanTags(input.placesLived, 10, 60),
    hobbies: cleanTags(input.hobbies, 15, 40),
    interests: cleanTags(input.interests, 15, 40),
    favoriteTopics: cleanTags(input.favoriteTopics, 12, 40),
    favoriteMusic: clampString(input.favoriteMusic, 140),
    favoriteMovies: clampString(input.favoriteMovies, 140),
    favoriteBooks: clampString(input.favoriteBooks, 140),
    favoriteSports: cleanTags(input.favoriteSports, 12, 40),
    relationshipStatus: input.relationshipStatus,
    fieldVisibility: {
      ...DEFAULT_FIELD_VISIBILITY,
      ...input.fieldVisibility,
    },
    accentPreset: input.accentPreset,
    schemaVersion: PROFILE_SCHEMA_VERSION,
  };

  const publicSummary = buildPublicDetailsSummary(sanitized);

  const batch = writeBatch(db);
  batch.set(doc(db, 'users', uid, 'private', 'profileDetails'), {
    uid,
    ...sanitized,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'users', uid), {
    accentPreset: sanitized.accentPreset,
    publicDetailsSummary: publicSummary,
    schemaVersion: PROFILE_SCHEMA_VERSION,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/private/profileDetails`);
  }

  const [freshDetails, freshProfile] = await Promise.all([
    getUserProfileDetails(uid),
    getUserProfile(uid),
  ]);
  if (!freshDetails || !freshProfile) {
    throw new Error('Details saved, but could not be reloaded. Please refresh.');
  }
  return { details: freshDetails, profile: freshProfile };
}

export async function listPublicProfiles(maxCount = 12): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(
      collection(db, path),
      where('isPrivate', '==', false),
      where('accountStatus', '==', 'active'),
      limit(maxCount),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitAccountRequest(
  userId: string,
  type: AccountRequestType,
  subject: string,
  message: string,
): Promise<AccountRequest> {
  const requestId = makeId('req');
  const path = `accountRequests/${requestId}`;
  const cleanSubject = clampString(subject, VALIDATION_LIMITS.REQUEST_SUBJECT_MAX);
  const cleanMessage = clampString(message, VALIDATION_LIMITS.REQUEST_MESSAGE_MAX);

  try {
    await setDoc(doc(db, 'accountRequests', requestId), {
      userId,
      type,
      subject: cleanSubject,
      message: cleanMessage,
      status: 'open' as AccountRequestStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: requestId,
    userId,
    type,
    subject: cleanSubject,
    message: cleanMessage,
    status: 'open',
    createdAt: null,
    updatedAt: null,
  };
}

export async function listMyAccountRequests(userId: string): Promise<AccountRequest[]> {
  const path = 'accountRequests';
  try {
    const q = query(
      collection(db, path),
      where('userId', '==', userId),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AccountRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllAccountRequestsForAdmin(): Promise<AccountRequest[]> {
  const path = 'accountRequests';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AccountRequest, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function reviewAccountRequest(
  adminUid: string,
  requestId: string,
  status: AccountRequestStatus,
): Promise<void> {
  const logId = makeId('log');
  const batch = writeBatch(db);
  batch.update(doc(db, 'accountRequests', requestId), {
    status,
    updatedAt: serverTimestamp(),
  });
  batch.set(doc(db, 'adminAuditLogs', logId), {
    actorUid: adminUid,
    action: 'request_status_update',
    target: `accountRequests/${requestId}`,
    summary: `Updated request status to ${status}.`,
    createdAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accountRequests/${requestId}`);
  }
}

export async function getAdminInfoConfig(): Promise<AdminInfoConfig> {
  const path = 'appConfig/adminInfo';
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'adminInfo'));
    if (!snap.exists()) {
      return DEFAULT_ADMIN_INFO;
    }
    return snap.data() as AdminInfoConfig;
  } catch (error) {
    console.warn('Falling back to default AY HEJAJ admin info:', error);
    return DEFAULT_ADMIN_INFO;
  }
}

export interface SaveAdminInfoInput {
  fullName: string;
  roleTitle: string;
  country: string;
  city: string;
  bio: string;
  skills: string[];
  contactEmail: string;
  website: string;
  github: string;
  linkedin: string;
  socialHandle: string;
  missionStatement: string;
}

export async function saveAdminInfoConfig(
  adminUid: string,
  input: SaveAdminInfoInput,
): Promise<AdminInfoConfig> {
  const path = 'appConfig/adminInfo';
  const cleanSkills = input.skills
    .map((s) => clampString(s, 60))
    .filter(Boolean)
    .slice(0, VALIDATION_LIMITS.ADMIN_SKILLS_MAX);

  const payload = {
    fullName: clampString(input.fullName, VALIDATION_LIMITS.ADMIN_FULL_NAME_MAX),
    roleTitle: clampString(input.roleTitle, VALIDATION_LIMITS.ADMIN_ROLE_TITLE_MAX),
    country: clampString(input.country, VALIDATION_LIMITS.ADMIN_COUNTRY_MAX),
    city: clampString(input.city, VALIDATION_LIMITS.ADMIN_CITY_MAX),
    bio: clampString(input.bio, VALIDATION_LIMITS.ADMIN_BIO_MAX),
    skills: cleanSkills,
    contactEmail: clampString(input.contactEmail, VALIDATION_LIMITS.EMAIL_MAX),
    website: sanitizeUrl(input.website, VALIDATION_LIMITS.WEBSITE_MAX),
    github: sanitizeUrl(input.github, VALIDATION_LIMITS.WEBSITE_MAX),
    linkedin: sanitizeUrl(input.linkedin, VALIDATION_LIMITS.WEBSITE_MAX),
    socialHandle: clampString(input.socialHandle, VALIDATION_LIMITS.ADMIN_SOCIAL_MAX),
    missionStatement: clampString(input.missionStatement, VALIDATION_LIMITS.ADMIN_MISSION_MAX),
    updatedBy: adminUid,
    updatedAt: serverTimestamp(),
  };

  const logId = makeId('log');
  const batch = writeBatch(db);
  batch.set(doc(db, 'appConfig', 'adminInfo'), payload);
  batch.set(doc(db, 'adminAuditLogs', logId), {
    actorUid: adminUid,
    action: 'admin_info_updated',
    target: 'appConfig/adminInfo',
    summary: `Updated public Admin Information profile for ${payload.fullName}.`,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }

  return getAdminInfoConfig();
}

export async function listAdminAuditLogs(): Promise<AdminAuditLog[]> {
  const path = 'adminAuditLogs';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdminAuditLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
