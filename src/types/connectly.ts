import { Timestamp } from 'firebase/firestore';

export type AccountStatus = 'active' | 'deactivated' | 'deletion_requested';
export type UserRole = 'member' | 'moderator' | 'admin';
export type ThemePreference = 'light' | 'dark' | 'system';
export type AudienceSetting = 'everyone' | 'followers' | 'nobody';
export type AccountRequestType = 'deletion' | 'data_export' | 'support' | 'verification_interest';
export type AccountRequestStatus = 'open' | 'reviewed' | 'closed';

export type AppRoute =
  | 'home'
  | 'auth'
  | 'profile'
  | 'member'
  | 'reels'
  | 'friends'
  | 'messages'
  | 'calls'
  | 'saved'
  | 'settings'
  | 'admin-info'
  | 'legal';

export type LegalTab = 'terms' | 'privacy' | 'guidelines' | 'support' | 'architecture';
export type PostVisibility = 'public' | 'followers' | 'private';
export type MediaKind = 'image' | 'video';
export type StoryMediaKind = 'image' | 'video' | 'text';
export type FriendRequestStatus = 'pending' | 'accepted' | 'declined';
export type ReactionType = 'like' | 'love' | 'care' | 'haha' | 'wow' | 'sad' | 'angry';
export type CallType = 'voice' | 'video';
export type CallStatus =
  | 'calling'
  | 'ringing'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'ended'
  | 'rejected'
  | 'missed'
  | 'failed'
  | 'canceled';
export type NotificationType =
  | 'like'
  | 'reaction'
  | 'comment'
  | 'reply'
  | 'mention'
  | 'share'
  | 'follow'
  | 'friend_request'
  | 'friend_accept'
  | 'message'
  | 'call_incoming'
  | 'call_missed';
export type ReportTargetType = 'post' | 'comment' | 'user' | 'story' | 'call';
export type ReportReason =
  | 'spam'
  | 'harassment'
  | 'hate'
  | 'nudity'
  | 'misinformation'
  | 'other';

/**
 * Exact validation constants synchronized verbatim with firebase-blueprint.json
 * and firestore.rules.
 */
export const VALIDATION_LIMITS = {
  UID_MAX: 128,
  UID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  DISPLAY_NAME_MIN: 1,
  DISPLAY_NAME_MAX: 80,
  USERNAME_MIN: 3,
  USERNAME_MAX: 30,
  USERNAME_PATTERN: /^[a-z0-9_]{3,30}$/,
  BIO_MAX: 300,
  PHOTO_URL_MAX: 500,
  COVER_URL_MAX: 500,
  WEBSITE_MAX: 200,
  LOCATION_PUBLIC_MAX: 80,
  LOCATION_PRIVATE_MAX: 100,
  EMAIL_MAX: 254,
  BIRTHDAY_MAX: 10,
  REQUEST_SUBJECT_MIN: 2,
  REQUEST_SUBJECT_MAX: 120,
  REQUEST_MESSAGE_MIN: 5,
  REQUEST_MESSAGE_MAX: 1000,
  ADMIN_FULL_NAME_MAX: 80,
  ADMIN_ROLE_TITLE_MAX: 100,
  ADMIN_COUNTRY_MAX: 80,
  ADMIN_CITY_MAX: 80,
  ADMIN_BIO_MAX: 1500,
  ADMIN_SKILLS_MAX: 12,
  ADMIN_SOCIAL_MAX: 60,
  ADMIN_MISSION_MAX: 500,
  POST_CONTENT_MAX: 2000,
  POST_MEDIA_MAX: 4,
  POST_HASHTAGS_MAX: 10,
  POST_ALT_TEXT_MAX: 300,
  POST_VIDEO_CAPTION_MAX: 300,
  POST_LOCATION_MAX: 80,
  POST_FEELING_MAX: 60,
  POST_CONTENT_WARNING_MAX: 120,
  POST_TAGGED_MAX: 10,
  POLL_QUESTION_MAX: 180,
  POLL_OPTIONS_MAX: 6,
  POLL_OPTION_MAX: 80,
  COMMENT_MAX: 1000,
  STORY_CAPTION_MAX: 300,
  MESSAGE_MAX: 1500,
  REPORT_DETAILS_MAX: 500,
  DEFAULT_MAX_VIDEO_MB: 10000, // 10,000 MB (~10 GB) configurable by admin
  DEFAULT_MAX_IMAGE_MB: 15,
} as const;

export const BOOTSTRAP_ADMIN_EMAIL = 'aftab.azam22@gmail.com';
export const CONNECTLY_LOGO_SRC = './assets/aistudio/file_0000000087d08211b2859ae61654616d_8440768a.png';

export type ProfileFieldVisibility = 'public' | 'followers' | 'only_me';
export type ProfileAccentPreset = 'sky' | 'indigo' | 'emerald' | 'rose' | 'amber' | 'slate';
export type RelationshipStatusOption =
  | ''
  | 'prefer_not_to_say'
  | 'single'
  | 'in_a_relationship'
  | 'married';

export const PROFILE_SCHEMA_VERSION = 2;

export const PROFILE_ACCENT_PRESETS: {
  id: ProfileAccentPreset;
  label: string;
  swatchClass: string;
  ringClass: string;
  bannerGradient: string;
  badgeClass: string;
}[] = [
  {
    id: 'sky',
    label: 'Ocean Sky',
    swatchClass: 'bg-sky-600',
    ringClass: 'ring-sky-500/40',
    bannerGradient: 'from-sky-900 via-blue-900 to-cyan-900',
    badgeClass: 'text-sky-600 dark:text-sky-400',
  },
  {
    id: 'indigo',
    label: 'Midnight Indigo',
    swatchClass: 'bg-indigo-600',
    ringClass: 'ring-indigo-500/40',
    bannerGradient: 'from-indigo-950 via-blue-950 to-violet-900',
    badgeClass: 'text-indigo-600 dark:text-indigo-400',
  },
  {
    id: 'emerald',
    label: 'Emerald Teal',
    swatchClass: 'bg-emerald-600',
    ringClass: 'ring-emerald-500/40',
    bannerGradient: 'from-emerald-950 via-teal-900 to-cyan-900',
    badgeClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'rose',
    label: 'Warm Rose',
    swatchClass: 'bg-rose-600',
    ringClass: 'ring-rose-500/40',
    bannerGradient: 'from-rose-950 via-slate-900 to-amber-900',
    badgeClass: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'amber',
    label: 'Solar Amber',
    swatchClass: 'bg-amber-600',
    ringClass: 'ring-amber-500/40',
    bannerGradient: 'from-amber-950 via-orange-950 to-slate-900',
    badgeClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'slate',
    label: 'Graphite Slate',
    swatchClass: 'bg-slate-600',
    ringClass: 'ring-slate-500/40',
    bannerGradient: 'from-slate-950 via-slate-900 to-blue-950',
    badgeClass: 'text-slate-600 dark:text-slate-300',
  },
];

export const RELATIONSHIP_OPTIONS: { id: RelationshipStatusOption; label: string }[] = [
  { id: '', label: 'Not specified' },
  { id: 'prefer_not_to_say', label: 'Prefer not to say' },
  { id: 'single', label: 'Single' },
  { id: 'in_a_relationship', label: 'In a relationship' },
  { id: 'married', label: 'Married' },
];

export interface WorkplaceEntry {
  company: string;
  title: string;
  period: string;
  isCurrent: boolean;
}

export interface EducationEntry {
  school: string;
  degree: string;
  subject: string;
  graduationYear: string;
}

export interface ProfileFieldVisibilityMap {
  pronouns: ProfileFieldVisibility;
  city: ProfileFieldVisibility;
  country: ProfileFieldVisibility;
  workplaces: ProfileFieldVisibility;
  education: ProfileFieldVisibility;
  currentCity: ProfileFieldVisibility;
  hometown: ProfileFieldVisibility;
  placesLived: ProfileFieldVisibility;
  hobbies: ProfileFieldVisibility;
  interests: ProfileFieldVisibility;
  favoriteTopics: ProfileFieldVisibility;
  favoriteMusic: ProfileFieldVisibility;
  favoriteMovies: ProfileFieldVisibility;
  favoriteBooks: ProfileFieldVisibility;
  favoriteSports: ProfileFieldVisibility;
  relationshipStatus: ProfileFieldVisibility;
}

export const DEFAULT_FIELD_VISIBILITY: ProfileFieldVisibilityMap = {
  pronouns: 'public',
  city: 'public',
  country: 'public',
  workplaces: 'public',
  education: 'public',
  currentCity: 'followers',
  hometown: 'followers',
  placesLived: 'followers',
  hobbies: 'public',
  interests: 'public',
  favoriteTopics: 'public',
  favoriteMusic: 'followers',
  favoriteMovies: 'followers',
  favoriteBooks: 'followers',
  favoriteSports: 'public',
  relationshipStatus: 'only_me',
};

/**
 * Safe subset published inside /users/{uid}.publicDetailsSummary.
 * ONLY includes fields whose visibility is explicitly set to 'public'.
 * Never contains birthday, email, or 'only_me' / 'followers' fields.
 */
export interface PublicProfileDetailsSummary {
  pronouns?: string;
  city?: string;
  country?: string;
  workplaces?: WorkplaceEntry[];
  education?: EducationEntry[];
  currentCity?: string;
  hometown?: string;
  placesLived?: string[];
  hobbies?: string[];
  interests?: string[];
  favoriteTopics?: string[];
  favoriteMusic?: string;
  favoriteMovies?: string;
  favoriteBooks?: string;
  favoriteSports?: string[];
  relationshipStatus?: RelationshipStatusOption;
}

/**
 * Full owner-isolated extended profile details stored at /users/{uid}/private/profileDetails.
 */
export interface UserProfileDetails {
  uid: string;
  pronouns: string;
  city: string;
  country: string;
  workplaces: WorkplaceEntry[];
  education: EducationEntry[];
  currentCity: string;
  hometown: string;
  placesLived: string[];
  hobbies: string[];
  interests: string[];
  favoriteTopics: string[];
  favoriteMusic: string;
  favoriteMovies: string;
  favoriteBooks: string;
  favoriteSports: string[];
  relationshipStatus: RelationshipStatusOption;
  fieldVisibility: ProfileFieldVisibilityMap;
  accentPreset: ProfileAccentPreset;
  schemaVersion: number;
  updatedAt: Timestamp | null;
}

export function createEmptyProfileDetails(uid: string): UserProfileDetails {
  return {
    uid,
    pronouns: '',
    city: '',
    country: '',
    workplaces: [],
    education: [],
    currentCity: '',
    hometown: '',
    placesLived: [],
    hobbies: [],
    interests: [],
    favoriteTopics: [],
    favoriteMusic: '',
    favoriteMovies: '',
    favoriteBooks: '',
    favoriteSports: [],
    relationshipStatus: '',
    fieldVisibility: { ...DEFAULT_FIELD_VISIBILITY },
    accentPreset: 'sky',
    schemaVersion: PROFILE_SCHEMA_VERSION,
    updatedAt: null,
  };
}

export interface UserProfile {
  uid: string;
  displayName: string;
  username: string;
  bio: string;
  photoURL: string;
  coverURL: string;
  photoPath?: string;
  coverPath?: string;
  photoPosition?: string;
  coverPosition?: string;
  accentPreset?: ProfileAccentPreset;
  publicDetailsSummary?: PublicProfileDetailsSummary;
  schemaVersion?: number;
  website: string;
  locationPublic: string;
  isPrivate: boolean;
  accountStatus: AccountStatus;
  isVerified: boolean;
  role: UserRole;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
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
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AccountRequest {
  id: string;
  userId: string;
  type: AccountRequestType;
  subject: string;
  message: string;
  status: AccountRequestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface AdminInfoConfig {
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
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export interface AdminAuditLog {
  id: string;
  actorUid: string;
  action: string;
  target: string;
  summary: string;
  createdAt: Timestamp | null;
}

export const DEFAULT_ADMIN_INFO: AdminInfoConfig = {
  fullName: 'AY HEJAJ',
  roleTitle: 'Founder & Lead Programmer',
  country: 'Bangladesh',
  city: '',
  bio: 'I am AY HEJAJ, a programmer based in Bangladesh and the founder of CONNECTLY. I focus on building fast, accessible, privacy-respecting web and mobile platforms that bring people together across borders without clutter or manipulative dark patterns.',
  skills: [
    'Full-Stack Web Development',
    'TypeScript & React',
    'Firebase & Firestore Architecture',
    'Security Rules & Access Control',
    'Responsive UI / UX Engineering',
    'Progressive Web Apps (PWA)',
  ],
  contactEmail: '',
  website: '',
  github: '',
  linkedin: '',
  socialHandle: '@ayhejaj',
  missionStatement:
    'Build a clean, calm, and trustworthy global social platform where everyone controls their own identity, privacy, and conversations.',
  updatedBy: 'system',
  updatedAt: null,
};

export interface RoadmapPhase {
  phase: string;
  title: string;
  state: 'Active' | 'Next' | 'Planned';
  summary: string;
  modules: string[];
}

export interface PostMediaMeta {
  url: string;
  storagePath: string;
  mediaType: MediaKind;
  contentType: string;
  altText: string;
  caption: string;
  sizeBytes: number;
  durationSeconds: number;
}

export interface PostPollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PostPollData {
  question: string;
  options: PostPollOption[];
  expiresAtMs: number;
}

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  content: string;
  mediaUrls: string[];
  mediaTypes: MediaKind[];
  mediaMeta?: PostMediaMeta[];
  hashtags: string[];
  visibility: PostVisibility;
  isReel: boolean;
  feeling?: string;
  locationLabel?: string;
  backgroundStyle?: string;
  contentWarning?: string;
  taggedUserIds?: string[];
  taggedUserNames?: string[];
  linkUrl?: string;
  poll?: PostPollData | null;
  sharedPostId: string;
  sharedAuthorName: string;
  sharedAuthorUsername: string;
  sharedContent: string;
  sharedMediaUrl: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface PostReaction {
  userId: string;
  reactionType: ReactionType;
  createdAt: Timestamp | null;
}

export interface MediaSettingsConfig {
  /** 0 = unlimited (no client-side size cap); >0 = max MB per video */
  maxVideoSizeMB: number;
  maxImageSizeMB: number;
  allowVideoPosts: boolean;
  allowReels: boolean;
  dataSaverDefault: boolean;
  updatedBy: string;
  updatedAt: Timestamp | null;
}

export const DEFAULT_MEDIA_SETTINGS: MediaSettingsConfig = {
  maxVideoSizeMB: VALIDATION_LIMITS.DEFAULT_MAX_VIDEO_MB,
  maxImageSizeMB: VALIDATION_LIMITS.DEFAULT_MAX_IMAGE_MB,
  allowVideoPosts: true,
  allowReels: true,
  dataSaverDefault: false,
  updatedBy: 'system',
  updatedAt: null,
};

export interface CallSettings {
  uid: string;
  allowedCallers: AudienceSetting;
  showOnlineStatus: boolean;
  preferredAudioDevice: string;
  preferredVideoDevice: string;
  updatedAt: Timestamp | null;
}

export interface CallSession {
  id: string;
  callerId: string;
  calleeId: string;
  callType: CallType;
  status: CallStatus;
  providerRoomId: string;
  durationSeconds: number;
  endedBy: string;
  failureCode: string;
  createdAt: Timestamp | null;
  endedAt: Timestamp | null;
}

export interface CallHistoryItem {
  id: string;
  callId: string;
  otherUserId: string;
  otherUserName: string;
  otherUserUsername: string;
  otherUserPhotoURL: string;
  callType: CallType;
  direction: 'outgoing' | 'incoming';
  status: CallStatus;
  durationSeconds: number;
  createdAt: Timestamp | null;
}

export interface BlockedUser {
  blockedUid: string;
  displayName: string;
  username: string;
  photoURL: string;
  createdAt: Timestamp | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  content: string;
  parentCommentId: string;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface FollowEdge {
  uid: string;
  displayName: string;
  username: string;
  photoURL: string;
  createdAt: Timestamp | null;
}

export interface FriendRequestItem {
  id: string;
  fromUid: string;
  toUid: string;
  fromName: string;
  fromUsername: string;
  fromPhotoURL: string;
  toName: string;
  toUsername: string;
  toPhotoURL: string;
  participants: string[];
  status: FriendRequestStatus;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorName: string;
  authorUsername: string;
  authorPhotoURL: string;
  mediaUrl: string;
  mediaType: StoryMediaKind;
  caption: string;
  bgPreset: string;
  visibility: 'public' | 'followers';
  viewsCount: number;
  createdAt: Timestamp | null;
  expiresAt: Timestamp | null;
}

export interface StoryViewerItem {
  uid: string;
  displayName: string;
  username: string;
  photoURL: string;
  viewedAt: Timestamp | null;
}

export interface ConversationItem {
  id: string;
  participants: string[];
  participantNames: Record<string, string>;
  participantUsernames: Record<string, string>;
  participantPhotos: Record<string, string>;
  lastMessage: string;
  lastSenderId: string;
  unreadFor: string;
  lastMessageAt: Timestamp | null;
  createdAt: Timestamp | null;
  updatedAt: Timestamp | null;
}

export interface DirectMessageItem {
  id: string;
  senderId: string;
  text: string;
  mediaUrl: string;
  createdAt: Timestamp | null;
}

export interface NotificationItem {
  id: string;
  recipientUid: string;
  actorUid: string;
  actorName: string;
  actorUsername: string;
  actorPhotoURL: string;
  type: NotificationType;
  targetId: string;
  message: string;
  read: boolean;
  createdAt: Timestamp | null;
}

export const STORY_BG_PRESETS: { id: string; label: string; className: string }[] = [
  { id: 'ocean', label: 'Ocean', className: 'bg-gradient-to-br from-sky-600 via-blue-700 to-cyan-600' },
  { id: 'midnight', label: 'Midnight', className: 'bg-gradient-to-br from-slate-900 via-blue-950 to-sky-900' },
  { id: 'aurora', label: 'Aurora', className: 'bg-gradient-to-br from-cyan-600 via-teal-600 to-emerald-600' },
  { id: 'sunset', label: 'Sunset', className: 'bg-gradient-to-br from-orange-500 via-rose-500 to-pink-600' },
  { id: 'cobalt', label: 'Cobalt', className: 'bg-gradient-to-br from-indigo-600 via-blue-600 to-sky-500' },
];

export const POST_BG_PRESETS: { id: string; label: string; className: string; textClass: string }[] = [
  { id: '', label: 'None', className: '', textClass: '' },
  { id: 'navy', label: 'Deep Navy', className: 'bg-gradient-to-br from-slate-950 via-blue-950 to-sky-900', textClass: 'text-white' },
  { id: 'ocean', label: 'Ocean Cyan', className: 'bg-gradient-to-br from-sky-600 via-blue-700 to-cyan-600', textClass: 'text-white' },
  { id: 'aurora', label: 'Teal Aurora', className: 'bg-gradient-to-br from-teal-700 via-cyan-700 to-emerald-600', textClass: 'text-white' },
  { id: 'dusk', label: 'Dusk Indigo', className: 'bg-gradient-to-br from-indigo-700 via-blue-700 to-slate-800', textClass: 'text-white' },
  { id: 'amber', label: 'Warm Amber', className: 'bg-gradient-to-br from-amber-600 via-orange-600 to-rose-600', textClass: 'text-white' },
];

export const FEELING_OPTIONS: string[] = [
  'Building something new',
  'Focused',
  'Grateful',
  'Excited',
  'Curious',
  'Relaxed',
  'Celebrating',
  'Learning',
  'Traveling',
  'Listening to music',
];

export const REACTION_OPTIONS: {
  id: ReactionType;
  label: string;
  emoji: string;
  activeClass: string;
}[] = [
  { id: 'like', label: 'Like', emoji: '👍', activeClass: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/40' },
  { id: 'love', label: 'Love', emoji: '❤️', activeClass: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40' },
  { id: 'care', label: 'Care', emoji: '🤗', activeClass: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/40' },
  { id: 'haha', label: 'Haha', emoji: '😂', activeClass: 'text-yellow-600 dark:text-yellow-400 bg-yellow-50 dark:bg-yellow-950/40' },
  { id: 'wow', label: 'Wow', emoji: '😮', activeClass: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/40' },
  { id: 'sad', label: 'Sad', emoji: '😢', activeClass: 'text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40' },
  { id: 'angry', label: 'Angry', emoji: '😡', activeClass: 'text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-950/40' },
];

export const PLATFORM_ROADMAP: RoadmapPhase[] = [
  {
    phase: 'Phase 1',
    title: 'Foundation, Identity & Governance',
    state: 'Active',
    summary:
      'Responsive shell, theme persistence, Firebase Auth, isolated PII storage, unique username reservation, account lifecycle controls, legal docs, and the AY HEJAJ Admin Information page.',
    modules: [
      'Auth & Verification Gate',
      'Atomic @username Claims',
      'PII-Isolated Profiles',
      'Privacy & Lifecycle Controls',
      'Admin Information Page',
    ],
  },
  {
    phase: 'Phase 2',
    title: 'Core Social Feed, Stories & Graph',
    state: 'Active',
    summary:
      'Real-time Firestore news feed, Stories carousel & viewer, photo/video post composer, Reels feed, likes, threaded comments & replies, shares, saves, follows, friends, search, notifications, and 1:1 Messenger.',
    modules: ['News Feed', 'Stories', 'Reels', 'Likes & Replies', 'Friends & Follow', 'Messenger'],
  },
  {
    phase: 'Phase 3',
    title: 'Reels Audio, Rich Composer & Calling Prep',
    state: 'Active',
    summary:
      'Configurable video upload sizes (up to 10 GB / Unlimited), fixed Reels audio playback with volume/mute controls & diagnostics, rich post composer (backgrounds, polls, feelings, tagging, alt text, drafts, preview), multi-reactions, blocking, and provider-ready 1:1 calling architecture.',
    modules: ['Reels Audio Player', 'Custom Video Limits', 'Rich Composer & Polls', '7 Reactions', 'Call Privacy & History'],
  },
  {
    phase: 'Phase 4',
    title: 'Groups, Pages & Discovery',
    state: 'Planned',
    summary:
      'Public/private community groups with role permissions, creator pages, and deeper hashtag explore views.',
    modules: ['Groups', 'Pages', 'Explore'],
  },
  {
    phase: 'Phase 5',
    title: 'Live, Calling, Marketplace & Creator Tools',
    state: 'Planned',
    summary:
      'Provider-backed live streaming, voice/video calling via secure signaling, marketplace listings, creator analytics, and verification requests.',
    modules: ['Live Streaming', 'Voice & Video Calls', 'Marketplace', 'Verification Queue'],
  },
  {
    phase: 'Phase 6',
    title: 'Moderation, Hardening & Production Launch',
    state: 'Planned',
    summary:
      'Full reports queue, emulator security verification, backup/restore documentation, rate-limit hardening, and release checklist.',
    modules: ['Reports Queue', 'Emulator Rules Tests', 'Backup Strategy', 'Release Audit'],
  },
];
