import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  ConversationItem,
  DirectMessageItem,
  FollowEdge,
  FriendRequestItem,
  MediaKind,
  NotificationItem,
  NotificationType,
  PostComment,
  PostItem,
  PostMediaMeta,
  PostPollData,
  PostVisibility,
  ReportReason,
  ReportTargetType,
  StoryItem,
  StoryMediaKind,
  StoryViewerItem,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/connectly';
import { clampString, extractHashtags, sanitizeUrl } from './validation';

function makeId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12);
  return `${prefix}_${Date.now()}_${rand}`;
}

export function makePairId(uidA: string, uidB: string): string {
  return [uidA, uidB].sort().join('_');
}

function toMillis(ts: Timestamp | null | undefined): number {
  return ts?.toMillis ? ts.toMillis() : 0;
}

// ---------------------------------------------------------------------------
// Notifications Helper
// ---------------------------------------------------------------------------
export async function createNotification(
  recipientUid: string,
  actor: UserProfile,
  type: NotificationType,
  targetId: string,
  message: string,
): Promise<void> {
  if (!recipientUid || recipientUid === actor.uid) return;
  const id = makeId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      recipientUid,
      actorUid: actor.uid,
      actorName: clampString(actor.displayName, 80),
      actorUsername: clampString(actor.username, 30),
      actorPhotoURL: sanitizeUrl(actor.photoURL, 500),
      type,
      targetId: clampString(targetId, 128),
      message: clampString(message, 240),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification creation skipped:', err);
  }
}

export function subscribeNotifications(
  uid: string,
  onData: (items: NotificationItem[]) => void,
  onError: (err: unknown) => void,
): () => void {
  const path = 'notifications';
  const q = query(
    collection(db, path),
    where('recipientUid', '==', uid),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // surfaced through onError
      }
    },
  );
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

export async function markAllNotificationsRead(items: NotificationItem[]): Promise<void> {
  const unread = items.filter((n) => !n.read);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  unread.slice(0, 40).forEach((n) => {
    batch.update(doc(db, 'notifications', n.id), { read: true });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

// ---------------------------------------------------------------------------
// Posts & Reels
// ---------------------------------------------------------------------------
export interface CreatePostInput {
  author: UserProfile;
  content: string;
  mediaUrls: string[];
  mediaTypes: MediaKind[];
  mediaMeta?: PostMediaMeta[];
  visibility: PostVisibility;
  isReel?: boolean;
  feeling?: string;
  locationLabel?: string;
  backgroundStyle?: string;
  contentWarning?: string;
  taggedUserIds?: string[];
  taggedUserNames?: string[];
  linkUrl?: string;
  poll?: PostPollData | null;
  sharedPost?: PostItem | null;
}

export async function createPost(input: CreatePostInput): Promise<PostItem> {
  const postId = makeId('post');
  const cleanContent = clampString(input.content, VALIDATION_LIMITS.POST_CONTENT_MAX);
  const mediaUrls = input.mediaUrls.slice(0, VALIDATION_LIMITS.POST_MEDIA_MAX);
  const mediaTypes = input.mediaTypes.slice(0, VALIDATION_LIMITS.POST_MEDIA_MAX);
  const hashtags = extractHashtags(cleanContent, VALIDATION_LIMITS.POST_HASHTAGS_MAX);

  const shared = input.sharedPost || null;
  const payload: Record<string, unknown> = {
    authorId: input.author.uid,
    authorName: clampString(input.author.displayName, 80),
    authorUsername: clampString(input.author.username, 30),
    authorPhotoURL: sanitizeUrl(input.author.photoURL, 500),
    content: cleanContent,
    mediaUrls,
    mediaTypes,
    hashtags,
    visibility: input.visibility,
    isReel: Boolean(input.isReel),
    sharedPostId: shared ? shared.id.slice(0, 128) : '',
    sharedAuthorName: shared ? clampString(shared.authorName, 80) : '',
    sharedAuthorUsername: shared ? clampString(shared.authorUsername, 30) : '',
    sharedContent: shared ? clampString(shared.content, 500) : '',
    sharedMediaUrl: shared && shared.mediaUrls[0] ? sanitizeUrl(shared.mediaUrls[0], 500) : '',
    likesCount: 0,
    commentsCount: 0,
    sharesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.mediaMeta && input.mediaMeta.length > 0) {
    payload.mediaMeta = input.mediaMeta.slice(0, VALIDATION_LIMITS.POST_MEDIA_MAX);
  }
  if (input.feeling) payload.feeling = clampString(input.feeling, VALIDATION_LIMITS.POST_FEELING_MAX);
  if (input.locationLabel) {
    payload.locationLabel = clampString(input.locationLabel, VALIDATION_LIMITS.POST_LOCATION_MAX);
  }
  if (input.backgroundStyle) payload.backgroundStyle = clampString(input.backgroundStyle, 40);
  if (input.contentWarning) {
    payload.contentWarning = clampString(input.contentWarning, VALIDATION_LIMITS.POST_CONTENT_WARNING_MAX);
  }
  if (input.taggedUserIds && input.taggedUserIds.length > 0) {
    payload.taggedUserIds = input.taggedUserIds.slice(0, VALIDATION_LIMITS.POST_TAGGED_MAX);
    payload.taggedUserNames = (input.taggedUserNames || []).slice(0, VALIDATION_LIMITS.POST_TAGGED_MAX);
  }
  if (input.linkUrl) {
    const cleanLink = sanitizeUrl(input.linkUrl, 500);
    if (cleanLink) payload.linkUrl = cleanLink;
  }
  if (input.poll && input.poll.question && input.poll.options.length >= 2) {
    payload.poll = input.poll;
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'posts', postId), payload);
  batch.update(doc(db, 'users', input.author.uid), {
    postsCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  if (shared) {
    batch.update(doc(db, 'posts', shared.id), {
      sharesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postId}`);
  }

  if (shared && shared.authorId !== input.author.uid) {
    void createNotification(
      shared.authorId,
      input.author,
      'share',
      shared.id,
      `${input.author.displayName} shared your post.`,
    );
  }

  if (input.taggedUserIds && input.taggedUserIds.length > 0) {
    input.taggedUserIds.slice(0, VALIDATION_LIMITS.POST_TAGGED_MAX).forEach((uid) => {
      if (uid !== input.author.uid) {
        void createNotification(
          uid,
          input.author,
          'mention',
          postId,
          `${input.author.displayName} tagged you in a post.`,
        );
      }
    });
  }

  return {
    id: postId,
    ...(payload as Omit<PostItem, 'id' | 'createdAt' | 'updatedAt'>),
    createdAt: null,
    updatedAt: null,
  };
}

export function subscribePublicPosts(
  maxCount: number,
  onData: (posts: PostItem[]) => void,
  onError: (err: unknown) => void,
): () => void {
  const path = 'posts';
  const q = query(
    collection(db, path),
    where('visibility', '==', 'public'),
    limit(maxCount),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PostItem, 'id'>) }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      onError(error);
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch {
        // surfaced through onError
      }
    },
  );
}

export function subscribeUserOwnPosts(
  uid: string,
  onData: (posts: PostItem[]) => void,
  onError: (err: unknown) => void,
): () => void {
  const path = 'posts';
  const q = query(collection(db, path), where('authorId', '==', uid), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<PostItem, 'id'>) }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      onError(error);
    },
  );
}

export async function listPostsByAuthor(authorId: string, onlyPublic: boolean): Promise<PostItem[]> {
  const path = 'posts';
  try {
    const q = onlyPublic
      ? query(
          collection(db, path),
          where('authorId', '==', authorId),
          where('visibility', '==', 'public'),
          limit(30),
        )
      : query(collection(db, path), where('authorId', '==', authorId), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PostItem, 'id'>) }))
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updatePostContent(
  postId: string,
  content: string,
  visibility: PostVisibility,
): Promise<void> {
  const clean = clampString(content, VALIDATION_LIMITS.POST_CONTENT_MAX);
  try {
    await updateDoc(doc(db, 'posts', postId), {
      content: clean,
      visibility,
      hashtags: extractHashtags(clean, VALIDATION_LIMITS.POST_HASHTAGS_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}`);
  }
}

export async function deletePost(postId: string, authorId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', postId));
  batch.update(doc(db, 'users', authorId), {
    postsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}`);
  }
}

// ---------------------------------------------------------------------------
// Likes (atomic + duplicate-proof)
// ---------------------------------------------------------------------------
export async function checkPostLiked(postId: string, uid: string): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function togglePostLike(
  post: PostItem,
  actor: UserProfile,
  currentlyLiked: boolean,
): Promise<boolean> {
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(postRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(likeRef, {
      uid: actor.uid,
      createdAt: serverTimestamp(),
    });
    batch.update(postRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${actor.uid}`);
  }

  if (!currentlyLiked && post.authorId !== actor.uid) {
    void createNotification(
      post.authorId,
      actor,
      'like',
      post.id,
      `${actor.displayName} liked your post.`,
    );
  }
  return !currentlyLiked;
}

// ---------------------------------------------------------------------------
// Saved Posts (Bookmarks)
// ---------------------------------------------------------------------------
export function subscribeSavedPostIds(
  uid: string,
  onData: (ids: Set<string>) => void,
): () => void {
  const q = query(collection(db, 'savedPosts', uid, 'items'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(new Set(snap.docs.map((d) => d.id)));
    },
    (err) => {
      console.warn('Saved posts listener error:', err);
    },
  );
}

export async function toggleSavePost(uid: string, postId: string, saved: boolean): Promise<boolean> {
  const ref = doc(db, 'savedPosts', uid, 'items', postId);
  try {
    if (saved) {
      await deleteDoc(ref);
      return false;
    }
    await setDoc(ref, {
      uid,
      postId,
      createdAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `savedPosts/${uid}/items/${postId}`);
  }
}

// ---------------------------------------------------------------------------
// Comments & Threaded Replies
// ---------------------------------------------------------------------------
export function subscribePostComments(
  postId: string,
  onData: (comments: PostComment[]) => void,
): () => void {
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    orderBy('createdAt', 'asc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PostComment, 'id'>),
      }));
      onData(items);
    },
    (error) => {
      console.warn('Comments listener error:', error);
    },
  );
}

export async function addComment(
  post: PostItem,
  author: UserProfile,
  content: string,
  parentCommentId = '',
  replyToAuthorId = '',
): Promise<void> {
  const commentId = makeId('cmt');
  const clean = clampString(content, VALIDATION_LIMITS.COMMENT_MAX);
  if (!clean) throw new Error('Comment cannot be empty.');

  const batch = writeBatch(db);
  batch.set(doc(db, 'posts', post.id, 'comments', commentId), {
    postId: post.id,
    authorId: author.uid,
    authorName: clampString(author.displayName, 80),
    authorUsername: clampString(author.username, 30),
    authorPhotoURL: sanitizeUrl(author.photoURL, 500),
    content: clean,
    parentCommentId: clampString(parentCommentId, 128),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'posts', post.id), {
    commentsCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${post.id}/comments/${commentId}`);
  }

  if (parentCommentId && replyToAuthorId && replyToAuthorId !== author.uid) {
    void createNotification(
      replyToAuthorId,
      author,
      'reply',
      post.id,
      `${author.displayName} replied to your comment.`,
    );
  } else if (post.authorId !== author.uid) {
    void createNotification(
      post.authorId,
      author,
      'comment',
      post.id,
      `${author.displayName} commented on your post.`,
    );
  }
}

export async function editComment(postId: string, commentId: string, content: string): Promise<void> {
  const clean = clampString(content, VALIDATION_LIMITS.COMMENT_MAX);
  if (!clean) throw new Error('Comment cannot be empty.');
  try {
    await updateDoc(doc(db, 'posts', postId, 'comments', commentId), {
      content: clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `posts/${postId}/comments/${commentId}`);
  }
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', postId, 'comments', commentId));
  batch.update(doc(db, 'posts', postId), {
    commentsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}/comments/${commentId}`);
  }
}

// ---------------------------------------------------------------------------
// Stories
// ---------------------------------------------------------------------------
export interface CreateStoryInput {
  author: UserProfile;
  mediaUrl: string;
  mediaType: StoryMediaKind;
  caption: string;
  bgPreset: string;
  visibility: 'public' | 'followers';
}

export async function createStory(input: CreateStoryInput): Promise<void> {
  const storyId = makeId('story');
  const expiresAt = Timestamp.fromDate(new Date(Date.now() + 24 * 60 * 60 * 1000));
  try {
    await setDoc(doc(db, 'stories', storyId), {
      authorId: input.author.uid,
      authorName: clampString(input.author.displayName, 80),
      authorUsername: clampString(input.author.username, 30),
      authorPhotoURL: sanitizeUrl(input.author.photoURL, 500),
      mediaUrl: sanitizeUrl(input.mediaUrl, 500),
      mediaType: input.mediaType,
      caption: clampString(input.caption, VALIDATION_LIMITS.STORY_CAPTION_MAX),
      bgPreset: clampString(input.bgPreset || 'ocean', 40),
      visibility: input.visibility,
      viewsCount: 0,
      createdAt: serverTimestamp(),
      expiresAt,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `stories/${storyId}`);
  }
}

export function subscribeActiveStories(
  onData: (stories: StoryItem[]) => void,
): () => void {
  const q = query(
    collection(db, 'stories'),
    where('visibility', '==', 'public'),
    limit(40),
  );
  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<StoryItem, 'id'>) }))
        .filter((s) => !s.expiresAt || s.expiresAt.toMillis() > now)
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onData(items);
    },
    (error) => {
      console.warn('Stories listener error:', error);
    },
  );
}

export async function recordStoryView(story: StoryItem, viewer: UserProfile): Promise<void> {
  if (story.authorId === viewer.uid) return;
  const viewerRef = doc(db, 'stories', story.id, 'viewers', viewer.uid);
  try {
    const existing = await getDoc(viewerRef);
    if (existing.exists()) return;
    const batch = writeBatch(db);
    batch.set(viewerRef, {
      uid: viewer.uid,
      displayName: clampString(viewer.displayName, 80),
      username: clampString(viewer.username, 30),
      photoURL: sanitizeUrl(viewer.photoURL, 500),
      viewedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'stories', story.id), {
      viewsCount: increment(1),
    });
    await batch.commit();
  } catch (err) {
    console.warn('Story view skipped:', err);
  }
}

export async function listStoryViewers(storyId: string): Promise<StoryViewerItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'stories', storyId, 'viewers'), limit(50)),
    );
    return snap.docs.map((d) => d.data() as StoryViewerItem);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `stories/${storyId}/viewers`);
  }
}

export async function deleteStory(storyId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'stories', storyId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stories/${storyId}`);
  }
}

// ---------------------------------------------------------------------------
// Follow Graph
// ---------------------------------------------------------------------------
export function subscribeFollowing(
  uid: string,
  onData: (edges: FollowEdge[]) => void,
): () => void {
  const q = query(collection(db, 'users', uid, 'following'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as FollowEdge));
    },
    (err) => {
      console.warn('Following listener error:', err);
    },
  );
}

export async function toggleFollowUser(
  actor: UserProfile,
  target: UserProfile,
  currentlyFollowing: boolean,
): Promise<boolean> {
  if (actor.uid === target.uid) return false;
  const followingRef = doc(db, 'users', actor.uid, 'following', target.uid);
  const followerRef = doc(db, 'users', target.uid, 'followers', actor.uid);
  const actorUserRef = doc(db, 'users', actor.uid);
  const targetUserRef = doc(db, 'users', target.uid);

  const batch = writeBatch(db);
  if (currentlyFollowing) {
    batch.delete(followingRef);
    batch.delete(followerRef);
    batch.update(actorUserRef, {
      followingCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    batch.update(targetUserRef, {
      followersCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  } else {
    batch.set(followingRef, {
      uid: target.uid,
      displayName: clampString(target.displayName, 80),
      username: clampString(target.username, 30),
      photoURL: sanitizeUrl(target.photoURL, 500),
      createdAt: serverTimestamp(),
    });
    batch.set(followerRef, {
      uid: actor.uid,
      displayName: clampString(actor.displayName, 80),
      username: clampString(actor.username, 30),
      photoURL: sanitizeUrl(actor.photoURL, 500),
      createdAt: serverTimestamp(),
    });
    batch.update(actorUserRef, {
      followingCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    batch.update(targetUserRef, {
      followersCount: increment(1),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${target.uid}/followers/${actor.uid}`);
  }

  if (!currentlyFollowing) {
    void createNotification(
      target.uid,
      actor,
      'follow',
      actor.uid,
      `${actor.displayName} started following you.`,
    );
  }
  return !currentlyFollowing;
}

// ---------------------------------------------------------------------------
// Friend Requests & Mutual Friends
// ---------------------------------------------------------------------------
export function subscribeFriendRequests(
  uid: string,
  onData: (items: FriendRequestItem[]) => void,
): () => void {
  const q = query(
    collection(db, 'friendRequests'),
    where('participants', 'array-contains', uid),
    limit(60),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<FriendRequestItem, 'id'>) }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onData(items);
    },
    (err) => {
      console.warn('Friend requests listener error:', err);
    },
  );
}

export async function sendFriendRequest(actor: UserProfile, target: UserProfile): Promise<void> {
  if (actor.uid === target.uid) return;
  const id = makePairId(actor.uid, target.uid);
  try {
    await setDoc(doc(db, 'friendRequests', id), {
      fromUid: actor.uid,
      toUid: target.uid,
      fromName: clampString(actor.displayName, 80),
      fromUsername: clampString(actor.username, 30),
      fromPhotoURL: sanitizeUrl(actor.photoURL, 500),
      toName: clampString(target.displayName, 80),
      toUsername: clampString(target.username, 30),
      toPhotoURL: sanitizeUrl(target.photoURL, 500),
      participants: [actor.uid, target.uid].sort(),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `friendRequests/${id}`);
  }
  void createNotification(
    target.uid,
    actor,
    'friend_request',
    actor.uid,
    `${actor.displayName} sent you a friend request.`,
  );
}

export async function respondFriendRequest(
  req: FriendRequestItem,
  actor: UserProfile,
  decision: 'accepted' | 'declined',
): Promise<void> {
  try {
    await updateDoc(doc(db, 'friendRequests', req.id), {
      status: decision,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `friendRequests/${req.id}`);
  }
  if (decision === 'accepted') {
    void createNotification(
      req.fromUid,
      actor,
      'friend_accept',
      actor.uid,
      `${actor.displayName} accepted your friend request.`,
    );
  }
}

export async function removeFriendConnection(requestId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'friendRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `friendRequests/${requestId}`);
  }
}

// ---------------------------------------------------------------------------
// Messenger (Real-time 1:1 Conversations)
// ---------------------------------------------------------------------------
export function subscribeConversations(
  uid: string,
  onData: (items: ConversationItem[]) => void,
): () => void {
  const q = query(
    collection(db, 'conversations'),
    where('participants', 'array-contains', uid),
    limit(30),
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ConversationItem, 'id'>) }))
        .sort((a, b) => toMillis(b.lastMessageAt) - toMillis(a.lastMessageAt));
      onData(items);
    },
    (err) => {
      console.warn('Conversations listener error:', err);
    },
  );
}

export function subscribeMessages(
  conversationId: string,
  onData: (items: DirectMessageItem[]) => void,
): () => void {
  const q = query(
    collection(db, 'conversations', conversationId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100),
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<DirectMessageItem, 'id'>),
        })),
      );
    },
    (err) => {
      console.warn('Messages listener error:', err);
    },
  );
}

export async function startOrOpenConversation(
  actor: UserProfile,
  other: UserProfile,
): Promise<string> {
  const convId = makePairId(actor.uid, other.uid);
  const convRef = doc(db, 'conversations', convId);
  try {
    const existing = await getDoc(convRef);
    if (!existing.exists()) {
      await setDoc(convRef, {
        participants: [actor.uid, other.uid].sort(),
        participantNames: {
          [actor.uid]: clampString(actor.displayName, 80),
          [other.uid]: clampString(other.displayName, 80),
        },
        participantUsernames: {
          [actor.uid]: clampString(actor.username, 30),
          [other.uid]: clampString(other.username, 30),
        },
        participantPhotos: {
          [actor.uid]: sanitizeUrl(actor.photoURL, 500),
          [other.uid]: sanitizeUrl(other.photoURL, 500),
        },
        lastMessage: '',
        lastSenderId: actor.uid,
        unreadFor: '',
        lastMessageAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return convId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `conversations/${convId}`);
  }
}

export async function sendDirectMessage(
  conversationId: string,
  actor: UserProfile,
  recipientUid: string,
  text: string,
  mediaUrl = '',
): Promise<void> {
  const cleanText = clampString(text, VALIDATION_LIMITS.MESSAGE_MAX);
  const cleanMedia = sanitizeUrl(mediaUrl, 500);
  if (!cleanText && !cleanMedia) return;

  const msgId = makeId('msg');
  const preview = cleanText ? clampString(cleanText, 120) : 'Sent an image';

  const batch = writeBatch(db);
  batch.set(doc(db, 'conversations', conversationId, 'messages', msgId), {
    senderId: actor.uid,
    text: cleanText,
    mediaUrl: cleanMedia,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'conversations', conversationId), {
    lastMessage: preview,
    lastSenderId: actor.uid,
    unreadFor: recipientUid,
    lastMessageAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `conversations/${conversationId}/messages/${msgId}`);
  }

  void createNotification(
    recipientUid,
    actor,
    'message',
    conversationId,
    `${actor.displayName}: ${preview}`,
  );
}

export async function markConversationRead(conversationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'conversations', conversationId), {
      unreadFor: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Mark conversation read skipped:', err);
  }
}

// ---------------------------------------------------------------------------
// Reports
// ---------------------------------------------------------------------------
export async function submitReport(
  reporterId: string,
  targetType: ReportTargetType,
  targetId: string,
  reason: ReportReason,
  details: string,
): Promise<void> {
  const id = makeId('rep');
  try {
    await setDoc(doc(db, 'reports', id), {
      reporterId,
      targetType,
      targetId: clampString(targetId, 128),
      reason,
      details: clampString(details, VALIDATION_LIMITS.REPORT_DETAILS_MAX),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}
