import React, { useEffect, useRef, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { Send, Image as ImageIcon, ArrowLeft, MessageSquarePlus, Shield, Phone, Video } from 'lucide-react';
import { Avatar } from './Avatar';
import { useAuth } from '../contexts/AuthContext';
import {
  markConversationRead,
  sendDirectMessage,
  startOrOpenConversation,
  subscribeMessages,
} from '../lib/socialService';
import { isCallingProviderConfigured } from '../lib/phase3Service';
import { uploadMediaFile } from '../lib/storageService';
import { formatTimeAgo, parseStructuredError } from '../lib/validation';
import { getDemoAutoReply, getDemoMessages, isDemoId } from '../data/demoShowcase';
import {
  ConversationItem,
  DirectMessageItem,
  UserProfile,
  VALIDATION_LIMITS,
} from '../types/connectly';

interface MessengerPageProps {
  conversations: ConversationItem[];
  directory: UserProfile[];
  initialConversationId?: string | null;
  onSelectMember: (uid: string) => void;
  onOpenCalls?: () => void;
}

export const MessengerPage: React.FC<MessengerPageProps> = ({
  conversations,
  directory,
  initialConversationId = null,
  onSelectMember,
  onOpenCalls,
}) => {
  const { profile, notify } = useAuth();
  const [activeId, setActiveId] = useState<string | null>(initialConversationId);
  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [demoThreadMap, setDemoThreadMap] = useState<Record<string, DirectMessageItem[]>>({});
  const fileRef = useRef<HTMLInputElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialConversationId) {
      setActiveId(initialConversationId);
    }
  }, [initialConversationId]);

  const activeConv = conversations.find((c) => c.id === activeId) || null;

  useEffect(() => {
    if (!activeId || !profile) return;
    if (isDemoId(activeId)) {
      const existing = demoThreadMap[activeId];
      const seed = existing ?? getDemoMessages(activeId, profile.uid);
      if (!existing) {
        setDemoThreadMap((prev) => ({ ...prev, [activeId]: seed }));
      }
      setMessages(seed);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      return;
    }
    const unsub = subscribeMessages(activeId, (items) => {
      setMessages(items);
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    });
    if (activeConv && activeConv.unreadFor === profile.uid) {
      void markConversationRead(activeId);
    }
    return unsub;
  }, [activeId, profile?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!profile) return null;

  const getOther = (c: ConversationItem) => {
    const uid = c.participants.find((id) => id !== profile.uid) || profile.uid;
    return {
      uid,
      name: c.participantNames[uid] || 'Member',
      username: c.participantUsernames[uid] || 'member',
      photoURL: c.participantPhotos[uid] || '',
    };
  };

  const handleStartWith = async (target: UserProfile) => {
    if (isDemoId(target.uid)) {
      const convId =
        target.uid === 'demo_user_nadia'
          ? 'demo_conv_nadia'
          : target.uid === 'demo_user_farhana'
          ? 'demo_conv_farhana'
          : 'demo_conv_rafi';
      setActiveId(convId);
      setNewChatOpen(false);
      return;
    }
    try {
      const convId = await startOrOpenConversation(profile, target);
      setActiveId(convId);
      setNewChatOpen(false);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !text.trim()) return;
    if (isDemoId(activeConv.id)) {
      const convId = activeConv.id;
      const outgoing: DirectMessageItem = {
        id: `demo_local_msg_${Date.now()}`,
        senderId: profile.uid,
        text: text.trim(),
        mediaUrl: '',
        createdAt: Timestamp.now(),
      };
      const base = demoThreadMap[convId] ?? getDemoMessages(convId, profile.uid);
      const nextList = [...base, outgoing];
      setDemoThreadMap((prev) => ({ ...prev, [convId]: nextList }));
      setMessages(nextList);
      setText('');
      window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);

      const autoReply = getDemoAutoReply(convId);
      window.setTimeout(() => {
        const replyMsg: DirectMessageItem = {
          id: `demo_reply_${Date.now()}`,
          senderId: autoReply.senderId,
          text: autoReply.text,
          mediaUrl: '',
          createdAt: Timestamp.now(),
        };
        setDemoThreadMap((prev) => {
          const updated = [...(prev[convId] ?? nextList), replyMsg];
          setMessages((cur) => (activeId === convId ? updated : cur));
          return { ...prev, [convId]: updated };
        });
        window.setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
      }, 600);
      return;
    }
    const other = getOther(activeConv);
    setSending(true);
    try {
      await sendDirectMessage(activeConv.id, profile, other.uid, text);
      setText('');
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSending(false);
    }
  };

  const handleSendImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeConv) return;
    if (isDemoId(activeConv.id)) {
      notify('Image uploads are disabled inside Demo preview threads.', 'info');
      e.target.value = '';
      return;
    }
    const other = getOther(activeConv);
    setSending(true);
    try {
      const uploaded = await uploadMediaFile('messages', activeConv.id, file, false);
      await sendDirectMessage(activeConv.id, profile, other.uid, '', uploaded.url);
    } catch (err) {
      notify(parseStructuredError(err).message, 'error');
    } finally {
      setSending(false);
      e.target.value = '';
    }
  };

  const otherMembers = directory.filter((m) => m.uid !== profile.uid);

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden grid md:grid-cols-12 h-[calc(100vh-11rem)] min-h-[480px]">
      {/* Conversation List */}
      <div
        className={`md:col-span-4 border-r border-slate-200 dark:border-slate-800 flex flex-col min-h-0 ${
          activeConv ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h1 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            Messenger
          </h1>
          <button
            type="button"
            onClick={() => setNewChatOpen((v) => !v)}
            aria-label="Start new conversation"
            className="p-2 rounded-xl text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
          >
            <MessageSquarePlus className="h-5 w-5" />
          </button>
        </div>

        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <Shield className="h-3.5 w-3.5 shrink-0" />
          <span>Participant-only Firestore access (not E2E encrypted).</span>
        </div>

        {newChatOpen && (
          <div className="p-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 max-h-48 overflow-y-auto space-y-1">
            <p className="text-[11px] font-medium text-slate-500 px-1 mb-1">Start a conversation</p>
            {otherMembers.length === 0 ? (
              <p className="text-xs text-slate-400 px-1 py-2">No other public members available yet.</p>
            ) : (
              otherMembers.map((m) => (
                <button
                  key={m.uid}
                  type="button"
                  onClick={() => void handleStartWith(m)}
                  className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-white dark:hover:bg-slate-800 text-left transition-colors"
                >
                  <Avatar src={m.photoURL} name={m.displayName} size="xs" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {m.displayName}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 truncate">@{m.username}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {conversations.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No conversations yet. Pick a member to start chatting.
            </div>
          ) : (
            conversations.map((conv) => {
              const other = getOther(conv);
              const isUnread = conv.unreadFor === profile.uid;
              const isActive = conv.id === activeId;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => setActiveId(conv.id)}
                  className={`w-full px-4 py-3 flex items-center gap-3 text-left transition-colors ${
                    isActive
                      ? 'bg-sky-50 dark:bg-sky-950/50'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <Avatar src={other.photoURL} name={other.name} size="md" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-sm truncate flex items-center gap-1.5 ${
                          isUnread
                            ? 'font-bold text-slate-900 dark:text-white'
                            : 'font-medium text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <span className="truncate">{other.name}</span>
                        {isDemoId(conv.id) && (
                          <span className="shrink-0 rounded bg-sky-100 dark:bg-sky-950/70 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                            Demo
                          </span>
                        )}
                      </p>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {formatTimeAgo(conv.lastMessageAt?.toDate ? conv.lastMessageAt.toDate() : null)}
                      </span>
                    </div>
                    <p
                      className={`text-xs truncate mt-0.5 ${
                        isUnread
                          ? 'text-sky-600 dark:text-sky-400 font-medium'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {conv.lastMessage || 'Start the conversation'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Chat Thread */}
      <div
        className={`md:col-span-8 flex flex-col min-h-0 ${
          activeConv ? 'flex' : 'hidden md:flex'
        }`}
      >
        {!activeConv ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <MessageSquarePlus className="h-10 w-10 text-slate-400 mb-3" />
            <p className="font-semibold text-sm text-slate-800 dark:text-slate-200">
              Select a conversation
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
              Real-time private messages are stored securely in Firestore for both participants.
            </p>
          </div>
        ) : (
          <>
            {(() => {
              const other = getOther(activeConv);
              return (
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => setActiveId(null)}
                      aria-label="Back to conversations"
                      className="md:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectMember(other.uid)}
                      className="flex items-center gap-3 text-left min-w-0"
                    >
                      <Avatar src={other.photoURL} name={other.name} size="sm" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                          <span className="truncate">{other.name}</span>
                          {isDemoId(activeConv.id) && (
                            <span className="rounded bg-sky-100 dark:bg-sky-950/70 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:text-sky-300">
                              Demo
                            </span>
                          )}
                        </p>
                        <p className="text-xs font-mono text-slate-500 truncate">@{other.username}</p>
                      </div>
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCallingProviderConfigured()) {
                          notify('Calls are not configured yet. See setup steps in Calls.', 'info');
                        }
                        onOpenCalls?.();
                      }}
                      aria-label="Start voice call"
                      title="Voice call"
                      className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Phone className="h-4.5 w-4.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!isCallingProviderConfigured()) {
                          notify('Calls are not configured yet. See setup steps in Calls.', 'info');
                        }
                        onOpenCalls?.();
                      }}
                      aria-label="Start video call"
                      title="Video call"
                      className="p-2 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Video className="h-4.5 w-4.5" />
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/40">
              {messages.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-8">
                  Say hello to start this conversation.
                </p>
              ) : (
                messages.map((msg) => {
                  const mine = msg.senderId === profile.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm space-y-2 ${
                          mine
                            ? 'bg-sky-600 text-white'
                            : 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        {msg.mediaUrl && (
                          <img
                            src={msg.mediaUrl}
                            alt="Message attachment"
                            referrerPolicy="no-referrer"
                            className="rounded-xl max-h-60 object-cover"
                          />
                        )}
                        {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1">
                        {formatTimeAgo(msg.createdAt?.toDate ? msg.createdAt.toDate() : null)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
            >
              <button
                type="button"
                disabled={sending}
                onClick={() => fileRef.current?.click()}
                aria-label="Attach image"
                className="p-2.5 rounded-xl text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <ImageIcon className="h-5 w-5" />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleSendImage}
                className="hidden"
              />
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.MESSAGE_MAX}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/30"
              />
              <button
                type="submit"
                disabled={sending || !text.trim()}
                aria-label="Send message"
                className="p-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
              >
                <Send className="h-4.5 w-4.5" />
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
