import { Timestamp } from 'firebase/firestore';
import {
  CallHistoryItem,
  ConversationItem,
  DirectMessageItem,
  PostComment,
  PostItem,
  StoryItem,
  UserProfile,
} from '../types/connectly';

export const DEMO_STORAGE_KEY = 'connectly_showtime_demo_enabled';

export function isDemoId(id?: string | null): boolean {
  return Boolean(id && id.startsWith('demo_'));
}

export function readDemoModePreference(): boolean {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw === null) return true; // ON by default for Showtime Showcase
    return raw === 'true';
  } catch {
    return true;
  }
}

export function saveDemoModePreference(enabled: boolean): void {
  try {
    localStorage.setItem(DEMO_STORAGE_KEY, String(enabled));
  } catch {
    // Ignore storage errors (private browsing)
  }
}

function demoTs(minutesAgo: number): Timestamp {
  return Timestamp.fromMillis(Date.now() - minutesAgo * 60 * 1000);
}

function demoFutureTs(hoursFromNow: number): Timestamp {
  return Timestamp.fromMillis(Date.now() + hoursFromNow * 60 * 60 * 1000);
}

// Local generated assets copied to dist/ by vite.config.ts (relative paths work on GitHub Pages)
const AVATAR_RAFI = './src/assets/images/demo_avatar_rafi_1797920363957.jpg';
const AVATAR_NADIA = './src/assets/images/demo_avatar_nadia_1797920364264.jpg';
const AVATAR_FARHANA = './src/assets/images/demo_avatar_tariq_1797920364300.jpg';

const IMG_SYLHET = './src/assets/images/demo_post_sylhet_1797920364272.jpg';
const IMG_CODING = './src/assets/images/demo_post_coding_1797920364760.jpg';
const IMG_COOKING = './src/assets/images/demo_post_cooking_1797920365255.jpg';

// Local, family-friendly H.264/AAC demo videos served from /public/assets/demo/
const VIDEO_SYLHET = './assets/demo/demo_reel_sylhet.mp4';
const VIDEO_CODING = './assets/demo/demo_reel_coding.mp4';
const VIDEO_COOKING = './assets/demo/demo_video_cooking.mp4';

export const DEMO_POST_POSTERS: Record<string, string> = {
  demo_post_reel_sylhet: IMG_SYLHET,
  demo_post_reel_coding: IMG_CODING,
  demo_post_video_cooking: IMG_COOKING,
};

export const DEMO_PROFILES: UserProfile[] = [
  {
    uid: 'demo_user_rafi',
    displayName: 'Rafi Ahmed',
    username: 'rafi_codes_demo',
    bio: 'Demo account · Web developer & coding mentor from Dhaka. Sharing clean workspace setups, TypeScript tips, and weekend learning projects.',
    photoURL: AVATAR_RAFI,
    coverURL: IMG_CODING,
    photoPosition: '50% 30%',
    coverPosition: '50% 50%',
    accentPreset: 'sky',
    publicDetailsSummary: {
      city: 'Dhaka',
      country: 'Bangladesh',
      workplaces: [
        { company: 'Independent Web Studio', title: 'Full-Stack Developer', period: '2022 – Present', isCurrent: true },
      ],
      education: [
        { school: 'Dhaka University of Engineering', degree: 'B.Sc.', subject: 'Computer Science', graduationYear: '2021' },
      ],
      hobbies: ['Open Source', 'Mechanical Keyboards', 'Tea & Reading'],
      interests: ['React', 'TypeScript', 'Mobile Web Performance'],
      favoriteSports: ['Cricket', 'Badminton'],
    },
    schemaVersion: 2,
    website: '',
    locationPublic: 'Dhaka, Bangladesh',
    isPrivate: false,
    accountStatus: 'active',
    isVerified: false,
    role: 'member',
    followersCount: 1420,
    followingCount: 185,
    postsCount: 4,
    createdAt: demoTs(60 * 24 * 120),
    updatedAt: demoTs(45),
  },
  {
    uid: 'demo_user_nadia',
    displayName: 'Nadia Karim',
    username: 'nadia_travels_demo',
    bio: 'Demo account · Nature & travel photographer exploring misty tea gardens, rivers, and sunrise landscapes across Bangladesh.',
    photoURL: AVATAR_NADIA,
    coverURL: IMG_SYLHET,
    photoPosition: '50% 25%',
    coverPosition: '50% 55%',
    accentPreset: 'emerald',
    publicDetailsSummary: {
      city: 'Sylhet',
      country: 'Bangladesh',
      workplaces: [
        { company: 'Green Hills Visuals', title: 'Landscape Photographer', period: '2021 – Present', isCurrent: true },
      ],
      education: [
        { school: 'Shahjalal University', degree: 'B.A.', subject: 'Media & Communication', graduationYear: '2020' },
      ],
      hobbies: ['Sunrise Hiking', 'Nature Photography', 'Sketching'],
      interests: ['Eco Travel', 'Documentary Reels', 'Color Grading'],
      favoriteSports: ['Cycling'],
    },
    schemaVersion: 2,
    website: '',
    locationPublic: 'Sylhet, Bangladesh',
    isPrivate: false,
    accountStatus: 'active',
    isVerified: false,
    role: 'member',
    followersCount: 2380,
    followingCount: 260,
    postsCount: 3,
    createdAt: demoTs(60 * 24 * 165),
    updatedAt: demoTs(90),
  },
  {
    uid: 'demo_user_farhana',
    displayName: 'Farhana Rahman',
    username: 'farhana_kitchen_demo',
    bio: 'Demo account · Home chef & food writer sharing family-friendly recipes, homemade biryani, and cozy evening masala chai.',
    photoURL: AVATAR_FARHANA,
    coverURL: IMG_COOKING,
    photoPosition: '50% 25%',
    coverPosition: '50% 50%',
    accentPreset: 'amber',
    publicDetailsSummary: {
      city: 'Chattogram',
      country: 'Bangladesh',
      workplaces: [
        { company: 'Home Spice Journal', title: 'Recipe Creator & Writer', period: '2020 – Present', isCurrent: true },
      ],
      hobbies: ['Baking', 'Recipe Testing', 'Table Photography'],
      interests: ['South Asian Cuisine', 'Zero-Waste Cooking', 'Family Meals'],
      favoriteSports: ['Walking'],
    },
    schemaVersion: 2,
    website: '',
    locationPublic: 'Chattogram, Bangladesh',
    isPrivate: false,
    accountStatus: 'active',
    isVerified: false,
    role: 'member',
    followersCount: 3190,
    followingCount: 140,
    postsCount: 2,
    createdAt: demoTs(60 * 24 * 210),
    updatedAt: demoTs(120),
  },
];

export const DEMO_STORIES: StoryItem[] = [
  {
    id: 'demo_story_nadia',
    authorId: 'demo_user_nadia',
    authorName: 'Nadia Karim',
    authorUsername: 'nadia_travels_demo',
    authorPhotoURL: AVATAR_NADIA,
    mediaUrl: IMG_SYLHET,
    mediaType: 'image',
    caption: 'Early morning mist over Sylhet tea gardens. Worth waking up at 5:30 AM!',
    bgPreset: 'aurora',
    visibility: 'public',
    viewsCount: 128,
    createdAt: demoTs(55),
    expiresAt: demoFutureTs(23),
  },
  {
    id: 'demo_story_rafi',
    authorId: 'demo_user_rafi',
    authorName: 'Rafi Ahmed',
    authorUsername: 'rafi_codes_demo',
    authorPhotoURL: AVATAR_RAFI,
    mediaUrl: '',
    mediaType: 'text',
    caption: 'Tip of the day: small clean commits save hours when debugging later. Happy coding!',
    bgPreset: 'ocean',
    visibility: 'public',
    viewsCount: 94,
    createdAt: demoTs(140),
    expiresAt: demoFutureTs(21),
  },
  {
    id: 'demo_story_farhana',
    authorId: 'demo_user_farhana',
    authorName: 'Farhana Rahman',
    authorUsername: 'farhana_kitchen_demo',
    authorPhotoURL: AVATAR_FARHANA,
    mediaUrl: IMG_COOKING,
    mediaType: 'image',
    caption: 'Fresh homemade biryani & hot masala chai for family dinner tonight.',
    bgPreset: 'sunset',
    visibility: 'public',
    viewsCount: 203,
    createdAt: demoTs(210),
    expiresAt: demoFutureTs(20),
  },
];

export const DEMO_POSTS: PostItem[] = [
  {
    id: 'demo_post_reel_sylhet',
    authorId: 'demo_user_nadia',
    authorName: 'Nadia Karim',
    authorUsername: 'nadia_travels_demo',
    authorPhotoURL: AVATAR_NADIA,
    content: 'Short scenic escape reel for the morning! Tap Sound to play with audio. #nature #travel #demo #sylhet',
    mediaUrls: [VIDEO_SYLHET],
    mediaTypes: ['video'],
    mediaMeta: [
      {
        url: VIDEO_SYLHET,
        storagePath: '',
        mediaType: 'video',
        contentType: 'video/mp4',
        altText: 'Scenic morning sunrise over Sylhet tea gardens demo reel',
        caption: 'Morning Escape · Sylhet Tea Gardens',
        sizeBytes: 564224,
        durationSeconds: 8,
      },
    ],
    hashtags: ['nature', 'travel', 'demo', 'sylhet'],
    visibility: 'public',
    isReel: true,
    feeling: 'Grateful',
    locationLabel: 'Sylhet, Bangladesh',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 284,
    commentsCount: 2,
    sharesCount: 19,
    createdAt: demoTs(38),
    updatedAt: demoTs(38),
  },
  {
    id: 'demo_post_coding_photo',
    authorId: 'demo_user_rafi',
    authorName: 'Rafi Ahmed',
    authorUsername: 'rafi_codes_demo',
    authorPhotoURL: AVATAR_RAFI,
    content: 'Finally organized my desk setup for evening coding sessions. Warm light, green plant, mechanical keyboard, and a cup of tea make a huge difference for focus! #coding #workspace #webdev #demo',
    mediaUrls: [IMG_CODING],
    mediaTypes: ['image'],
    mediaMeta: [
      {
        url: IMG_CODING,
        storagePath: '',
        mediaType: 'image',
        contentType: 'image/jpeg',
        altText: 'Cozy modern programmer desk setup with laptop and warm lamp',
        caption: '',
        sizeBytes: 0,
        durationSeconds: 0,
      },
    ],
    hashtags: ['coding', 'workspace', 'webdev', 'demo'],
    visibility: 'public',
    isReel: false,
    feeling: 'Focused',
    locationLabel: 'Dhaka, Bangladesh',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 162,
    commentsCount: 2,
    sharesCount: 11,
    createdAt: demoTs(115),
    updatedAt: demoTs(115),
  },
  {
    id: 'demo_post_reel_coding',
    authorId: 'demo_user_rafi',
    authorName: 'Rafi Ahmed',
    authorUsername: 'rafi_codes_demo',
    authorPhotoURL: AVATAR_RAFI,
    content: 'Evening coding workspace showcase reel — warm desk light, green plant, mechanical keyboard, and calm focus sound. What are you building this week? #coding #workspace #reels #demo',
    mediaUrls: [VIDEO_CODING],
    mediaTypes: ['video'],
    mediaMeta: [
      {
        url: VIDEO_CODING,
        storagePath: '',
        mediaType: 'video',
        contentType: 'video/mp4',
        altText: 'Cozy modern programmer desk setup demo reel',
        caption: 'Evening Coding Focus · Demo Reel',
        sizeBytes: 343040,
        durationSeconds: 8,
      },
    ],
    hashtags: ['weekend', 'creative', 'reels', 'demo'],
    visibility: 'public',
    isReel: true,
    feeling: 'Excited',
    locationLabel: 'Dhaka, Bangladesh',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 198,
    commentsCount: 1,
    sharesCount: 14,
    createdAt: demoTs(190),
    updatedAt: demoTs(190),
  },
  {
    id: 'demo_post_cooking_photo',
    authorId: 'demo_user_farhana',
    authorName: 'Farhana Rahman',
    authorUsername: 'farhana_kitchen_demo',
    authorPhotoURL: AVATAR_FARHANA,
    content: 'Friday family lunch is ready! Slow-cooked aromatic biryani garnished with fresh mint, paired with hot spiced masala chai. Drop your favorite comfort food in the comments! #cooking #biryani #chai #demo',
    mediaUrls: [IMG_COOKING],
    mediaTypes: ['image'],
    mediaMeta: [
      {
        url: IMG_COOKING,
        storagePath: '',
        mediaType: 'image',
        contentType: 'image/jpeg',
        altText: 'Homemade biryani with mint and masala chai on a wooden table',
        caption: '',
        sizeBytes: 0,
        durationSeconds: 0,
      },
    ],
    hashtags: ['cooking', 'biryani', 'chai', 'demo'],
    visibility: 'public',
    isReel: false,
    feeling: 'Celebrating',
    locationLabel: 'Chattogram, Bangladesh',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 347,
    commentsCount: 2,
    sharesCount: 26,
    createdAt: demoTs(285),
    updatedAt: demoTs(285),
  },
  {
    id: 'demo_post_poll',
    authorId: 'demo_user_rafi',
    authorName: 'Rafi Ahmed',
    authorUsername: 'rafi_codes_demo',
    authorPhotoURL: AVATAR_RAFI,
    content: 'Quick community poll for our Showtime demo feed! What kind of wholesome posts do you enjoy seeing most? #community #poll #demo',
    mediaUrls: [],
    mediaTypes: [],
    hashtags: ['community', 'poll', 'demo'],
    visibility: 'public',
    isReel: false,
    poll: {
      question: 'Which content should we share more often?',
      options: [
        { id: 'opt_1', label: 'Coding & tech tutorials', votes: 42 },
        { id: 'opt_2', label: 'Nature & travel photography', votes: 58 },
        { id: 'opt_3', label: 'Easy homemade recipes', votes: 37 },
        { id: 'opt_4', label: 'Short inspirational Reels', votes: 29 },
      ],
      expiresAtMs: Date.now() + 7 * 24 * 60 * 60 * 1000,
    },
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 74,
    commentsCount: 1,
    sharesCount: 4,
    createdAt: demoTs(360),
    updatedAt: demoTs(360),
  },
  {
    id: 'demo_post_sylhet_photo',
    authorId: 'demo_user_nadia',
    authorName: 'Nadia Karim',
    authorUsername: 'nadia_travels_demo',
    authorPhotoURL: AVATAR_NADIA,
    content: 'Golden sunrise drifting through the green hills and tea gardens of Sylhet. Sometimes slowing down and breathing fresh morning air is the best reset. #sylhet #bangladesh #photography #demo',
    mediaUrls: [IMG_SYLHET],
    mediaTypes: ['image'],
    mediaMeta: [
      {
        url: IMG_SYLHET,
        storagePath: '',
        mediaType: 'image',
        contentType: 'image/jpeg',
        altText: 'Sunrise over lush green tea gardens and misty hills of Sylhet',
        caption: '',
        sizeBytes: 0,
        durationSeconds: 0,
      },
    ],
    hashtags: ['sylhet', 'bangladesh', 'photography', 'demo'],
    visibility: 'public',
    isReel: false,
    feeling: 'Relaxed',
    locationLabel: 'Sreemangal, Sylhet',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 412,
    commentsCount: 1,
    sharesCount: 31,
    createdAt: demoTs(510),
    updatedAt: demoTs(510),
  },
  {
    id: 'demo_post_video_cooking',
    authorId: 'demo_user_farhana',
    authorName: 'Farhana Rahman',
    authorUsername: 'farhana_kitchen_demo',
    authorPhotoURL: AVATAR_FARHANA,
    content: 'Cozy kitchen video post — homemade biryani, fresh mint, and hot masala chai ready for family time! #cooking #biryani #video #demo',
    mediaUrls: [VIDEO_COOKING],
    mediaTypes: ['video'],
    mediaMeta: [
      {
        url: VIDEO_COOKING,
        storagePath: '',
        mediaType: 'video',
        contentType: 'video/mp4',
        altText: 'Homemade biryani and masala chai demo video post',
        caption: 'Homemade Biryani & Chai · Demo Video',
        sizeBytes: 506880,
        durationSeconds: 8,
      },
    ],
    hashtags: ['cozy', 'evening', 'video', 'demo'],
    visibility: 'public',
    isReel: false,
    feeling: 'Grateful',
    locationLabel: 'Chattogram, Bangladesh',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 153,
    commentsCount: 0,
    sharesCount: 9,
    createdAt: demoTs(640),
    updatedAt: demoTs(640),
  },
  {
    id: 'demo_post_gradient',
    authorId: 'demo_user_rafi',
    authorName: 'Rafi Ahmed',
    authorUsername: 'rafi_codes_demo',
    authorPhotoURL: AVATAR_RAFI,
    content: 'Build kindly, share freely, and keep learning one small step every single day. Welcome to CONNECTLY!',
    mediaUrls: [],
    mediaTypes: [],
    hashtags: ['connectly', 'learning', 'demo'],
    visibility: 'public',
    isReel: false,
    backgroundStyle: 'ocean',
    sharedPostId: '',
    sharedAuthorName: '',
    sharedAuthorUsername: '',
    sharedContent: '',
    sharedMediaUrl: '',
    likesCount: 229,
    commentsCount: 0,
    sharesCount: 18,
    createdAt: demoTs(790),
    updatedAt: demoTs(790),
  },
];

export const DEMO_COMMENTS: Record<string, PostComment[]> = {
  demo_post_reel_sylhet: [
    {
      id: 'demo_cmt_1',
      postId: 'demo_post_reel_sylhet',
      authorId: 'demo_user_rafi',
      authorName: 'Rafi Ahmed',
      authorUsername: 'rafi_codes_demo',
      authorPhotoURL: AVATAR_RAFI,
      content: 'The calm colors look amazing! Great morning view.',
      parentCommentId: '',
      createdAt: demoTs(25),
      updatedAt: demoTs(25),
    },
    {
      id: 'demo_cmt_2',
      postId: 'demo_post_reel_sylhet',
      authorId: 'demo_user_nadia',
      authorName: 'Nadia Karim',
      authorUsername: 'nadia_travels_demo',
      authorPhotoURL: AVATAR_NADIA,
      content: 'Thank you Rafi! Early sunrise always brings the best light.',
      parentCommentId: 'demo_cmt_1',
      createdAt: demoTs(18),
      updatedAt: demoTs(18),
    },
  ],
  demo_post_coding_photo: [
    {
      id: 'demo_cmt_3',
      postId: 'demo_post_coding_photo',
      authorId: 'demo_user_farhana',
      authorName: 'Farhana Rahman',
      authorUsername: 'farhana_kitchen_demo',
      authorPhotoURL: AVATAR_FARHANA,
      content: 'So clean and organized! What kind of tea is in that mug?',
      parentCommentId: '',
      createdAt: demoTs(85),
      updatedAt: demoTs(85),
    },
    {
      id: 'demo_cmt_4',
      postId: 'demo_post_coding_photo',
      authorId: 'demo_user_rafi',
      authorName: 'Rafi Ahmed',
      authorUsername: 'rafi_codes_demo',
      authorPhotoURL: AVATAR_RAFI,
      content: 'Classic ginger lemon tea — keeps me focused without late-night jitters!',
      parentCommentId: 'demo_cmt_3',
      createdAt: demoTs(70),
      updatedAt: demoTs(70),
    },
  ],
  demo_post_reel_coding: [
    {
      id: 'demo_cmt_5',
      postId: 'demo_post_reel_coding',
      authorId: 'demo_user_nadia',
      authorName: 'Nadia Karim',
      authorUsername: 'nadia_travels_demo',
      authorPhotoURL: AVATAR_NADIA,
      content: 'Fresh air and a short walk always solve the toughest bugs!',
      parentCommentId: '',
      createdAt: demoTs(150),
      updatedAt: demoTs(150),
    },
  ],
  demo_post_cooking_photo: [
    {
      id: 'demo_cmt_6',
      postId: 'demo_post_cooking_photo',
      authorId: 'demo_user_rafi',
      authorName: 'Rafi Ahmed',
      authorUsername: 'rafi_codes_demo',
      authorPhotoURL: AVATAR_RAFI,
      content: 'That looks delicious! Saving this post right away.',
      parentCommentId: '',
      createdAt: demoTs(220),
      updatedAt: demoTs(220),
    },
    {
      id: 'demo_cmt_7',
      postId: 'demo_post_cooking_photo',
      authorId: 'demo_user_nadia',
      authorName: 'Nadia Karim',
      authorUsername: 'nadia_travels_demo',
      authorPhotoURL: AVATAR_NADIA,
      content: 'Masala chai + biryani is truly unbeatable!',
      parentCommentId: '',
      createdAt: demoTs(195),
      updatedAt: demoTs(195),
    },
  ],
  demo_post_poll: [
    {
      id: 'demo_cmt_8',
      postId: 'demo_post_poll',
      authorId: 'demo_user_farhana',
      authorName: 'Farhana Rahman',
      authorUsername: 'farhana_kitchen_demo',
      authorPhotoURL: AVATAR_FARHANA,
      content: 'All four are fun to watch! Love how calm this feed feels.',
      parentCommentId: '',
      createdAt: demoTs(300),
      updatedAt: demoTs(300),
    },
  ],
  demo_post_sylhet_photo: [
    {
      id: 'demo_cmt_9',
      postId: 'demo_post_sylhet_photo',
      authorId: 'demo_user_farhana',
      authorName: 'Farhana Rahman',
      authorUsername: 'farhana_kitchen_demo',
      authorPhotoURL: AVATAR_FARHANA,
      content: 'Breathtaking view of Sylhet! Makes me want to plan a family trip.',
      parentCommentId: '',
      createdAt: demoTs(440),
      updatedAt: demoTs(440),
    },
  ],
};

export function getDemoConversations(
  myUid: string,
  myName: string,
  myUsername: string,
  myPhoto: string,
): ConversationItem[] {
  return [
    {
      id: 'demo_conv_rafi',
      participants: [myUid, 'demo_user_rafi'],
      participantNames: { [myUid]: myName, demo_user_rafi: 'Rafi Ahmed' },
      participantUsernames: { [myUid]: myUsername, demo_user_rafi: 'rafi_codes_demo' },
      participantPhotos: { [myUid]: myPhoto, demo_user_rafi: AVATAR_RAFI },
      lastMessage: 'Try switching on Reels sound to test the audio controls!',
      lastSenderId: 'demo_user_rafi',
      unreadFor: '',
      lastMessageAt: demoTs(14),
      createdAt: demoTs(240),
      updatedAt: demoTs(14),
    },
    {
      id: 'demo_conv_nadia',
      participants: [myUid, 'demo_user_nadia'],
      participantNames: { [myUid]: myName, demo_user_nadia: 'Nadia Karim' },
      participantUsernames: { [myUid]: myUsername, demo_user_nadia: 'nadia_travels_demo' },
      participantPhotos: { [myUid]: myPhoto, demo_user_nadia: AVATAR_NADIA },
      lastMessage: 'Hope you enjoy the Sylhet tea garden sunrise photos!',
      lastSenderId: 'demo_user_nadia',
      unreadFor: '',
      lastMessageAt: demoTs(68),
      createdAt: demoTs(420),
      updatedAt: demoTs(68),
    },
    {
      id: 'demo_conv_farhana',
      participants: [myUid, 'demo_user_farhana'],
      participantNames: { [myUid]: myName, demo_user_farhana: 'Farhana Rahman' },
      participantUsernames: { [myUid]: myUsername, demo_user_farhana: 'farhana_kitchen_demo' },
      participantPhotos: { [myUid]: myPhoto, demo_user_farhana: AVATAR_FARHANA },
      lastMessage: 'Happy to share the masala chai recipe anytime.',
      lastSenderId: 'demo_user_farhana',
      unreadFor: '',
      lastMessageAt: demoTs(185),
      createdAt: demoTs(600),
      updatedAt: demoTs(185),
    },
  ];
}

export function getDemoMessages(convId: string, myUid: string): DirectMessageItem[] {
  if (convId === 'demo_conv_rafi') {
    return [
      {
        id: 'demo_msg_1',
        senderId: 'demo_user_rafi',
        text: 'Welcome to the Showtime demo chat! This thread stays strictly on your device so your real Firestore messages stay clean.',
        mediaUrl: '',
        createdAt: demoTs(32),
      },
      {
        id: 'demo_msg_2',
        senderId: myUid,
        text: 'Looks super clean! Great layout for testing the Messenger UI.',
        mediaUrl: '',
        createdAt: demoTs(20),
      },
      {
        id: 'demo_msg_3',
        senderId: 'demo_user_rafi',
        text: 'Try switching on Reels sound to test the audio controls!',
        mediaUrl: '',
        createdAt: demoTs(14),
      },
    ];
  }
  if (convId === 'demo_conv_nadia') {
    return [
      {
        id: 'demo_msg_4',
        senderId: 'demo_user_nadia',
        text: 'Just shared a sunrise story and a short travel reel from Sylhet.',
        mediaUrl: IMG_SYLHET,
        createdAt: demoTs(78),
      },
      {
        id: 'demo_msg_5',
        senderId: 'demo_user_nadia',
        text: 'Hope you enjoy the Sylhet tea garden sunrise photos!',
        mediaUrl: '',
        createdAt: demoTs(68),
      },
    ];
  }
  if (convId === 'demo_conv_farhana') {
    return [
      {
        id: 'demo_msg_6',
        senderId: 'demo_user_farhana',
        text: 'Hi! Posted our family biryani and masala chai photo today.',
        mediaUrl: IMG_COOKING,
        createdAt: demoTs(205),
      },
      {
        id: 'demo_msg_7',
        senderId: 'demo_user_farhana',
        text: 'Happy to share the masala chai recipe anytime.',
        mediaUrl: '',
        createdAt: demoTs(185),
      },
    ];
  }
  return [];
}

export function getDemoAutoReply(convId: string): { senderId: string; text: string } {
  if (convId === 'demo_conv_nadia') {
    return {
      senderId: 'demo_user_nadia',
      text: 'Demo reply: Thanks for reaching out! Always happy to talk nature photography and travel.',
    };
  }
  if (convId === 'demo_conv_farhana') {
    return {
      senderId: 'demo_user_farhana',
      text: 'Demo reply: Thank you! Crush fresh cardamom, ginger, and cinnamon for the best masala chai aroma.',
    };
  }
  return {
    senderId: 'demo_user_rafi',
    text: 'Demo reply: Message received! This is a local Showtime preview chat — real messages go securely through Firestore.',
  };
}

/**
 * Past Call History preview entries ONLY.
 * CONNECTLY never fakes an active connected live call.
 */
export function getDemoCallHistory(): CallHistoryItem[] {
  return [
    {
      id: 'demo_call_1',
      callId: 'demo_call_session_1',
      otherUserId: 'demo_user_rafi',
      otherUserName: 'Rafi Ahmed',
      otherUserUsername: 'rafi_codes_demo',
      otherUserPhotoURL: AVATAR_RAFI,
      callType: 'video',
      direction: 'incoming',
      status: 'ended',
      durationSeconds: 312,
      createdAt: demoTs(95),
    },
    {
      id: 'demo_call_2',
      callId: 'demo_call_session_2',
      otherUserId: 'demo_user_nadia',
      otherUserUsername: 'nadia_travels_demo',
      otherUserName: 'Nadia Karim',
      otherUserPhotoURL: AVATAR_NADIA,
      callType: 'voice',
      direction: 'outgoing',
      status: 'ended',
      durationSeconds: 184,
      createdAt: demoTs(410),
    },
    {
      id: 'demo_call_3',
      callId: 'demo_call_session_3',
      otherUserId: 'demo_user_farhana',
      otherUserName: 'Farhana Rahman',
      otherUserUsername: 'farhana_kitchen_demo',
      otherUserPhotoURL: AVATAR_FARHANA,
      callType: 'voice',
      direction: 'incoming',
      status: 'missed',
      durationSeconds: 0,
      createdAt: demoTs(920),
    },
  ];
}
