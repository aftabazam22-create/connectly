import React, { useState } from 'react';
import {
  UserPlus,
  UserCheck,
  UserMinus,
  MessageCircle,
  Check,
  X,
  Search,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import {
  removeFriendConnection,
  respondFriendRequest,
  sendFriendRequest,
  startOrOpenConversation,
  toggleFollowUser,
} from '../lib/socialService';
import { parseStructuredError } from '../lib/validation';
import { isDemoId } from '../data/demoShowcase';
import {
  FollowEdge,
  FriendRequestItem,
  UserProfile,
} from '../types/connectly';

interface FriendsPageProps {
  directory: UserProfile[];
  following: FollowEdge[];
  friendRequests: FriendRequestItem[];
  onOpenMember: (uid: string) => void;
  onOpenConversation: (conversationId: string) => void;
}

type FriendsTab = 'discover' | 'requests' | 'friends' | 'following';

export const FriendsPage: React.FC<FriendsPageProps> = ({
  directory,
  following,
  friendRequests,
  onOpenMember,
  onOpenConversation,
}) => {
  const { profile, notify } = useAuth();
  const [tab, setTab] = useState<FriendsTab>('discover');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!profile) return null;

  const followingIds = new Set(following.map((f) => f.uid));
  const incomingRequests = friendRequests.filter(
    (r) => r.toUid === profile.uid && r.status === 'pending',
  );
  const acceptedFriends = friendRequests.filter((r) => r.status === 'accepted');
  const requestByUser = new Map<string, FriendRequestItem>();
  friendRequests.forEach((r) => {
    const other = r.fromUid === profile.uid ? r.toUid : r.fromUid;
    requestByUser.set(other, r);
  });

  const q = search.trim().toLowerCase();
  const otherMembers = directory
    .filter((m) => m.uid !== profile.uid)
    .filter(
      (m) =>
        !q ||
        m.displayName.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q),
    );

  const handleFollow = async (target: UserProfile) => {
    if (isDemoId(target.uid)) {
      notify('Showtime Demo account — toggle Demo Mode off on Home to hide demo profiles.', 'info');
      return;
    }
    setBusyId(`follow_${target.uid}`);
    try {
      const next = await toggleFollowUser(profile, target, followingIds.has(target.uid));
      notify(next ? `Following @${target.username}.` : `Unfollowed @${target.username}.`, 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddFriend = async (target: UserProfile) => {
    if (isDemoId(target.uid)) {
      notify('Demo profiles are for Showtime showcase only and cannot accept real friend requests.', 'info');
      return;
    }
    setBusyId(`friend_${target.uid}`);
    try {
      await sendFriendRequest(profile, target);
      notify(`Friend request sent to ${target.displayName}.`, 'success');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRespond = async (req: FriendRequestItem, decision: 'accepted' | 'declined') => {
    setBusyId(`req_${req.id}`);
    try {
      await respondFriendRequest(req, profile, decision);
      notify(
        decision === 'accepted'
          ? `You are now friends with ${req.fromName}.`
          : 'Friend request declined.',
        decision === 'accepted' ? 'success' : 'info',
      );
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleMessage = async (other: UserProfile) => {
    if (isDemoId(other.uid)) {
      const convId =
        other.uid === 'demo_user_nadia'
          ? 'demo_conv_nadia'
          : other.uid === 'demo_user_farhana'
          ? 'demo_conv_farhana'
          : 'demo_conv_rafi';
      onOpenConversation(convId);
      return;
    }
    setBusyId(`msg_${other.uid}`);
    try {
      const convId = await startOrOpenConversation(profile, other);
      onOpenConversation(convId);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleUnfriend = async (reqId: string) => {
    setBusyId(`unfriend_${reqId}`);
    try {
      await removeFriendConnection(reqId);
      notify('Friend connection removed.', 'info');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            Friends & Following
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Follow updates one-way, or connect as mutual friends.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter members..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3.5 py-2 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 min-w-max">
          {(
            [
              ['discover', `Discover (${otherMembers.length})`],
              ['requests', `Requests (${incomingRequests.length})`],
              ['friends', `Friends (${acceptedFriends.length})`],
              ['following', `Following (${following.length})`],
            ] as [FriendsTab, string][]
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

      {tab === 'requests' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {incomingRequests.length === 0 ? (
            <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No pending friend requests right now.
            </div>
          ) : (
            incomingRequests.map((req) => (
              <div
                key={req.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center gap-4"
              >
                <button type="button" onClick={() => onOpenMember(req.fromUid)}>
                  <Avatar src={req.fromPhotoURL} name={req.fromName} size="lg" />
                </button>
                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onOpenMember(req.fromUid)}
                    className="font-semibold text-sm text-slate-900 dark:text-white hover:underline truncate block"
                  >
                    {req.fromName}
                  </button>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    @{req.fromUsername}
                  </p>
                  <div className="flex gap-2 mt-3">
                    <button
                      type="button"
                      disabled={busyId === `req_${req.id}`}
                      onClick={() => void handleRespond(req, 'accepted')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Confirm
                    </button>
                    <button
                      type="button"
                      disabled={busyId === `req_${req.id}`}
                      onClick={() => void handleRespond(req, 'declined')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <X className="h-3.5 w-3.5" />
                      Decline
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'friends' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {acceptedFriends.length === 0 ? (
            <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No mutual friends connected yet. Send a request from Discover.
            </div>
          ) : (
            acceptedFriends.map((req) => {
              const isFromMe = req.fromUid === profile.uid;
              const otherUid = isFromMe ? req.toUid : req.fromUid;
              const otherName = isFromMe ? req.toName : req.fromName;
              const otherUsername = isFromMe ? req.toUsername : req.fromUsername;
              const otherPhoto = isFromMe ? req.toPhotoURL : req.fromPhotoURL;
              const memberObj = directory.find((d) => d.uid === otherUid);

              return (
                <div
                  key={req.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center gap-4"
                >
                  <button type="button" onClick={() => onOpenMember(otherUid)}>
                    <Avatar src={otherPhoto} name={otherName} size="lg" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenMember(otherUid)}
                      className="font-semibold text-sm text-slate-900 dark:text-white hover:underline truncate block"
                    >
                      {otherName}
                    </button>
                    <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                      @{otherUsername}
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      {memberObj && (
                        <button
                          type="button"
                          onClick={() => void handleMessage(memberObj)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-medium"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          Message
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === `unfriend_${req.id}`}
                        onClick={() => void handleUnfriend(req.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <UserMinus className="h-3.5 w-3.5" />
                        Unfriend
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'following' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {following.length === 0 ? (
            <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              You are not following anyone yet.
            </div>
          ) : (
            following.map((edge) => {
              const targetProfile = directory.find((d) => d.uid === edge.uid);
              return (
                <div
                  key={edge.uid}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center gap-4"
                >
                  <button type="button" onClick={() => onOpenMember(edge.uid)}>
                    <Avatar src={edge.photoURL} name={edge.displayName} size="md" />
                  </button>
                  <div className="flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenMember(edge.uid)}
                      className="font-semibold text-sm text-slate-900 dark:text-white hover:underline truncate block"
                    >
                      {edge.displayName}
                    </button>
                    <p className="text-xs font-mono text-slate-500 truncate">@{edge.username}</p>
                  </div>
                  {targetProfile && (
                    <button
                      type="button"
                      onClick={() => void handleFollow(targetProfile)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Following
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'discover' && (
        <div className="grid sm:grid-cols-2 gap-4">
          {otherMembers.length === 0 ? (
            <div className="sm:col-span-2 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No other active public members found yet. Invite friends to join CONNECTLY.
            </div>
          ) : (
            otherMembers.map((member) => {
              const isFollowing = followingIds.has(member.uid);
              const fr = requestByUser.get(member.uid);
              return (
                <div
                  key={member.uid}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                >
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => onOpenMember(member.uid)}>
                      <Avatar src={member.photoURL} name={member.displayName} size="lg" />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onOpenMember(member.uid)}
                        className="font-semibold text-sm text-slate-900 dark:text-white hover:underline truncate flex items-center gap-1.5"
                      >
                        <span className="truncate">{member.displayName}</span>
                        {isDemoId(member.uid) && (
                          <span className="shrink-0 rounded bg-sky-100 dark:bg-sky-950/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                            Demo
                          </span>
                        )}
                      </button>
                      <p className="text-xs font-mono text-slate-500 truncate">@{member.username}</p>
                      {member.bio && (
                        <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                          {member.bio}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={busyId === `follow_${member.uid}`}
                      onClick={() => void handleFollow(member)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        isFollowing
                          ? 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                          : 'bg-sky-600 hover:bg-sky-700 text-white'
                      }`}
                    >
                      {isFollowing ? (
                        <>
                          <UserCheck className="h-3.5 w-3.5" />
                          Following
                        </>
                      ) : (
                        <>
                          <UserPlus className="h-3.5 w-3.5" />
                          Follow
                        </>
                      )}
                    </button>

                    {!fr ? (
                      <button
                        type="button"
                        disabled={busyId === `friend_${member.uid}`}
                        onClick={() => void handleAddFriend(member)}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Add friend
                      </button>
                    ) : fr.status === 'accepted' ? (
                      <span className="px-2 py-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        Friends
                      </span>
                    ) : fr.fromUid === profile.uid && fr.status === 'pending' ? (
                      <span className="px-2 py-1.5 text-xs text-slate-500">Request sent</span>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => void handleMessage(member)}
                      className="ml-auto inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Message
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
