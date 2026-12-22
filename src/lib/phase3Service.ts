import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import {
  AudienceSetting,
  BlockedUser,
  CallHistoryItem,
  CallSettings,
  DEFAULT_MEDIA_SETTINGS,
  MediaSettingsConfig,
  PostItem,
  PostPollData,
  ReactionType,
  UserProfile,
} from '../types/connectly';
import { clampString, sanitizeUrl } from './validation';
import { createNotification } from './socialService';

function toMillis(ts: Timestamp | null | undefined): number {
  return ts?.toMillis ? ts.toMillis() : 0;
}

// ---------------------------------------------------------------------------
// Platform Media Settings (/appConfig/mediaSettings)
// Lets verified admins configure video upload sizes (e.g. 10 MB, 20 MB, 10000 MB, or 0 = Unlimited)
// ---------------------------------------------------------------------------
export async function getMediaSettings(): Promise<MediaSettingsConfig> {
  try {
    const snap = await getDoc(doc(db, 'appConfig', 'mediaSettings'));
    if (!snap.exists()) return DEFAULT_MEDIA_SETTINGS;
    return {
      ...DEFAULT_MEDIA_SETTINGS,
      ...(snap.data() as Partial<MediaSettingsConfig>),
    };
  } catch {
    return DEFAULT_MEDIA_SETTINGS;
  }
}

export function subscribeMediaSettings(
  onData: (cfg: MediaSettingsConfig) => void,
): () => void {
  return onSnapshot(
    doc(db, 'appConfig', 'mediaSettings'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_MEDIA_SETTINGS);
        return;
      }
      onData({
        ...DEFAULT_MEDIA_SETTINGS,
        ...(snap.data() as Partial<MediaSettingsConfig>),
      });
    },
    () => onData(DEFAULT_MEDIA_SETTINGS),
  );
}

export async function saveMediaSettings(
  actorUid: string,
  settings: Omit<MediaSettingsConfig, 'updatedBy' | 'updatedAt'>,
): Promise<MediaSettingsConfig> {
  const safeMaxVideo =
    !Number.isFinite(settings.maxVideoSizeMB) || settings.maxVideoSizeMB < 0
      ? 0
      : Math.floor(settings.maxVideoSizeMB);
  const safeMaxImage =
    !Number.isFinite(settings.maxImageSizeMB) || settings.maxImageSizeMB < 1
      ? 15
      : Math.min(Math.floor(settings.maxImageSizeMB), 100);

  const payload = {
    maxVideoSizeMB: safeMaxVideo,
    maxImageSizeMB: safeMaxImage,
    allowVideoPosts: Boolean(settings.allowVideoPosts),
    allowReels: Boolean(settings.allowReels),
    dataSaverDefault: Boolean(settings.dataSaverDefault),
    updatedBy: actorUid,
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'appConfig', 'mediaSettings'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'appConfig/mediaSettings');
  }

  return {
    ...payload,
    updatedAt: null,
  };
}

// ---------------------------------------------------------------------------
// Multi-Reaction Support (/posts/{postId}/reactions/{uid})
// Backward-compatible with existing likes subcollection & likesCount
// ---------------------------------------------------------------------------
export async function getUserPostReaction(
  postId: string,
  uid: string,
): Promise<ReactionType | null> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'reactions', uid));
    if (snap.exists()) {
      const r = snap.data().reactionType as ReactionType | undefined;
      if (r) return r;
    }
    const likeSnap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    return likeSnap.exists() ? 'like' : null;
  } catch {
    return null;
  }
}

export async function setOrRemovePostReaction(
  post: PostItem,
  actor: UserProfile,
  currentReaction: ReactionType | null,
  nextReaction: ReactionType | null,
): Promise<ReactionType | null> {
  const reactionRef = doc(db, 'posts', post.id, 'reactions', actor.uid);
  const likeRef = doc(db, 'posts', post.id, 'likes', actor.uid);
  const postRef = doc(db, 'posts', post.id);
  const batch = writeBatch(db);

  if (nextReaction === null) {
    batch.delete(reactionRef);
    batch.delete(likeRef);
    if (currentReaction !== null) {
      batch.update(postRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    }
  } else {
    batch.set(reactionRef, {
      userId: actor.uid,
      reactionType: nextReaction,
      createdAt: serverTimestamp(),
    });
    if (currentReaction === null) {
      batch.set(likeRef, {
        uid: actor.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(postRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      OperationType.WRITE,
      `posts/${post.id}/reactions/${actor.uid}`,
    );
  }

  if (nextReaction && currentReaction === null && post.authorId !== actor.uid) {
    void createNotification(
      post.authorId,
      actor,
      nextReaction === 'like' ? 'like' : 'reaction',
      post.id,
      `${actor.displayName} reacted (${nextReaction}) to your post.`,
    );
  }

  return nextReaction;
}

// ---------------------------------------------------------------------------
// Polls Voting (/posts/{postId}/pollVotes/{uid})
// ---------------------------------------------------------------------------
export async function getUserPollVote(
  postId: string,
  uid: string,
): Promise<string | null> {
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'pollVotes', uid));
    return snap.exists() ? (snap.data().optionId as string) : null;
  } catch {
    return null;
  }
}

export async function voteInPostPoll(
  post: PostItem,
  uid: string,
  optionId: string,
  previousOptionId: string | null,
): Promise<PostPollData | null> {
  if (!post.poll) return null;
  if (post.poll.expiresAtMs && Date.now() > post.poll.expiresAtMs) {
    throw new Error('This poll has already ended.');
  }
  if (previousOptionId === optionId) return post.poll;

  const updatedOptions = post.poll.options.map((opt) => {
    let votes = opt.votes;
    if (opt.id === previousOptionId && votes > 0) votes -= 1;
    if (opt.id === optionId) votes += 1;
    return { ...opt, votes };
  });

  const nextPoll: PostPollData = {
    ...post.poll,
    options: updatedOptions,
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'posts', post.id, 'pollVotes', uid), {
    uid,
    optionId,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'posts', post.id), {
    poll: nextPoll,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/pollVotes/${uid}`);
  }
  return nextPoll;
}

// ---------------------------------------------------------------------------
// Call Settings (/users/{uid}/callSettings/prefs)
// ---------------------------------------------------------------------------
export const DEFAULT_CALL_SETTINGS = (uid: string): CallSettings => ({
  uid,
  allowedCallers: 'followers',
  showOnlineStatus: false,
  preferredAudioDevice: '',
  preferredVideoDevice: '',
  updatedAt: null,
});

export function subscribeCallSettings(
  uid: string,
  onData: (settings: CallSettings) => void,
): () => void {
  return onSnapshot(
    doc(db, 'users', uid, 'callSettings', 'prefs'),
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_CALL_SETTINGS(uid));
        return;
      }
      onData({
        ...DEFAULT_CALL_SETTINGS(uid),
        ...(snap.data() as Partial<CallSettings>),
      });
    },
    () => onData(DEFAULT_CALL_SETTINGS(uid)),
  );
}

export async function saveCallSettings(
  uid: string,
  allowedCallers: AudienceSetting,
  showOnlineStatus: boolean,
): Promise<void> {
  try {
    await setDoc(doc(db, 'users', uid, 'callSettings', 'prefs'), {
      uid,
      allowedCallers,
      showOnlineStatus,
      preferredAudioDevice: '',
      preferredVideoDevice: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/callSettings/prefs`);
  }
}

// ---------------------------------------------------------------------------
// Call History (/users/{uid}/callHistory/{itemId})
// ---------------------------------------------------------------------------
export function subscribeCallHistory(
  uid: string,
  onData: (items: CallHistoryItem[]) => void,
): () => void {
  const q = query(collection(db, 'users', uid, 'callHistory'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<CallHistoryItem, 'id'>) }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onData(items);
    },
    () => onData([]),
  );
}

export async function deleteCallHistoryEntry(uid: string, entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'callHistory', entryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/callHistory/${entryId}`);
  }
}

// ---------------------------------------------------------------------------
// Blocked Users (/users/{uid}/blockedUsers/{blockedUid})
// ---------------------------------------------------------------------------
export function subscribeBlockedUsers(
  uid: string,
  onData: (items: BlockedUser[]) => void,
): () => void {
  const q = query(collection(db, 'users', uid, 'blockedUsers'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as BlockedUser));
    },
    () => onData([]),
  );
}

export async function blockUser(actorUid: string, target: UserProfile): Promise<void> {
  if (actorUid === target.uid) return;
  try {
    await setDoc(doc(db, 'users', actorUid, 'blockedUsers', target.uid), {
      blockedUid: target.uid,
      displayName: clampString(target.displayName, 80),
      username: clampString(target.username, 30),
      photoURL: sanitizeUrl(target.photoURL, 500),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${actorUid}/blockedUsers/${target.uid}`);
  }
}

export async function unblockUser(actorUid: string, blockedUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', actorUid, 'blockedUsers', blockedUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${actorUid}/blockedUsers/${blockedUid}`);
  }
}

/**
 * Call Provider Configuration Check.
 * Never exposes secrets or fabricates a working call session without a trusted backend token route.
 */
export function isCallingProviderConfigured(): boolean {
  const configured = import.meta.env.VITE_CALLING_PROVIDER_ENABLED;
  return configured === 'true';
}
