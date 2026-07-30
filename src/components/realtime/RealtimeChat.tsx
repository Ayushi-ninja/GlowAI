"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createBrowserClient } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import { 
  Send, 
  Users, 
  MessageSquare, 
  Smile, 
  Paperclip, 
  Reply,
  Edit3,
  Trash2,
  ThumbsUp,
  MoreHorizontal
} from "lucide-react";

interface ChatMessage {
  id: string;
  room_id: string;
  user_id: string;
  content: string;
  type: 'text' | 'image' | 'product_share' | 'routine_share';
  metadata?: {
    product_id?: string;
    routine_id?: string;
    image_url?: string;
    reply_to?: string;
    edited_at?: string;
  };
  reactions: Array<{
    emoji: string;
    user_id: string;
    created_at: string;
  }>;
  created_at: string;
  updated_at: string;
  user: {
    name: string;
    avatar_url?: string;
  };
}

interface TypingUser {
  user_id: string;
  user_name: string;
  room_id: string;
  started_at: string;
}

interface RealtimeChatProps {
  roomId: string;
  userId: string;
  userName: string;
  onProductClick?: (productId: string) => void;
  onRoutineClick?: (routineId: string) => void;
}

function mapDbMessage(
  row: Record<string, unknown>,
  fallbackUser?: ChatMessage["user"]
): ChatMessage {
  const profiles = row.profiles as { full_name?: string; avatar_url?: string } | null | undefined;

  return {
    id: row.id as string,
    room_id: row.room_id as string,
    user_id: row.user_id as string,
    content: row.content as string,
    type: (row.type as ChatMessage["type"]) || "text",
    metadata: (row.metadata as ChatMessage["metadata"]) || {},
    reactions: (row.reactions as ChatMessage["reactions"]) || [],
    created_at: row.created_at as string,
    updated_at: row.updated_at as string,
    user: fallbackUser ?? {
      name: profiles?.full_name || "User",
      avatar_url: profiles?.avatar_url,
    },
  };
}

export default function RealtimeChat({
  roomId, 
  userId, 
  userName, 
  onProductClick, 
  onRoutineClick 
}: RealtimeChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [connectionMode, setConnectionMode] = useState<"realtime" | "polling">("polling");
  const [editingMessage, setEditingMessage] = useState<string | null>(null);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [shareProductId, setShareProductId] = useState("");
  const [shareRoutineId, setShareRoutineId] = useState("");
  const [shareImageUrl, setShareImageUrl] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const presenceChannelRef = useRef<RealtimeChannel | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadMessages = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const response = await fetch(`/api/realtime/rooms/${roomId}/messages`);
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error("Error loading messages:", error);
    } finally {
      if (!silent) setLoading(false);
    }
  }, [roomId]);

  const trackTyping = useCallback(
    async (typing: boolean) => {
      const channel = presenceChannelRef.current;
      if (!channel) return;

      await channel.track({
        user_id: userId,
        user_name: userName,
        typing,
        started_at: typing ? new Date().toISOString() : "",
      });
    },
    [userId, userName]
  );

  useEffect(() => {
    let cancelled = false;
    let pollInterval: ReturnType<typeof setInterval> | undefined;
    const supabase = createBrowserClient();
    let messagesChannel: RealtimeChannel | null = null;

    const syncTypingUsers = () => {
      const channel = presenceChannelRef.current;
      if (!channel) return;

      const state = channel.presenceState();
      const users: TypingUser[] = [];

      Object.values(state).forEach((presences) => {
        (
          presences as unknown as Array<{
            user_id: string;
            user_name: string;
            typing: boolean;
            started_at: string;
          }>
        ).forEach((presence) => {
          if (presence.user_id !== userId && presence.typing) {
            users.push({
              user_id: presence.user_id,
              user_name: presence.user_name,
              room_id: roomId,
              started_at: presence.started_at,
            });
          }
        });
      });

      setTypingUsers(users);
    };

    const setup = async () => {
      try {
        await fetch(`/api/realtime/rooms/${roomId}/join`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userName }),
        });
      } catch (error) {
        console.error("Error joining room:", error);
      }

      if (cancelled) return;
      await loadMessages();

      messagesChannel = supabase
        .channel(`chat-messages:${roomId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "chat_messages",
            filter: `room_id=eq.${roomId}`,
          },
          (payload) => {
            if (payload.eventType === "INSERT") {
              setMessages((prev) => {
                const row = payload.new as Record<string, unknown>;
                const id = row.id as string;
                if (prev.some((m) => m.id === id)) return prev;

                const sameUser = prev.find((m) => m.user_id === row.user_id)?.user;
                return [...prev, mapDbMessage(row, sameUser)];
              });
            } else if (payload.eventType === "UPDATE") {
              setMessages((prev) =>
                prev.map((m) => {
                  if (m.id !== (payload.new as { id: string }).id) return m;
                  return mapDbMessage(payload.new as Record<string, unknown>, m.user);
                })
              );
            } else if (payload.eventType === "DELETE") {
              setMessages((prev) =>
                prev.filter((m) => m.id !== (payload.old as { id: string }).id)
              );
            }
          }
        )
        .subscribe((status) => {
          if (status === "SUBSCRIBED") {
            setConnectionMode("realtime");
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
            setConnectionMode("polling");
          }
        });

      const presenceChannel = supabase.channel(`chat-presence:${roomId}`, {
        config: { presence: { key: userId } },
      });
      presenceChannelRef.current = presenceChannel;

      presenceChannel
        .on("presence", { event: "sync" }, syncTypingUsers)
        .on("presence", { event: "join" }, syncTypingUsers)
        .on("presence", { event: "leave" }, syncTypingUsers)
        .subscribe();

      pollInterval = setInterval(() => {
        void loadMessages(true);
      }, 15000);
    };

    void setup();

    return () => {
      cancelled = true;
      if (pollInterval) clearInterval(pollInterval);
      if (messagesChannel) supabase.removeChannel(messagesChannel);
      if (presenceChannelRef.current) {
        supabase.removeChannel(presenceChannelRef.current);
        presenceChannelRef.current = null;
      }
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [roomId, userName, userId, loadMessages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async () => {
    if (!newMessage.trim()) return;

    const messageData = {
      content: newMessage.trim(),
      type: 'text' as const,
      metadata: replyingTo ? { reply_to: replyingTo } : undefined
    };

    try {
      const response = await fetch(`/api/realtime/rooms/${roomId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messageData)
      });
      if (response.ok) {
        setNewMessage("");
        setReplyingTo(null);
        await loadMessages(true);
      }
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const sendTypedMessage = async (
    type: ChatMessage["type"],
    content: string,
    metadata?: ChatMessage["metadata"]
  ) => {
    try {
      const response = await fetch(`/api/realtime/rooms/${roomId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, type, metadata }),
      });
      if (response.ok) {
        setShowAttachMenu(false);
        setShareProductId("");
        setShareRoutineId("");
        setShareImageUrl("");
        await loadMessages(true);
      }
    } catch (error) {
      console.error("Error sending attachment:", error);
    }
  };

  const handleImagePick = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";

    try {
      const formData = new FormData();
      formData.append("file", file);
      const uploadRes = await fetch("/api/upload", { method: "POST", body: formData });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error || "Upload failed");

      const imageUrl = uploadData.url || uploadData.signedUrl || uploadData.path;
      await sendTypedMessage("image", "Shared a photo", { image_url: imageUrl });
    } catch (error) {
      console.error("Image share failed:", error);
      // Fallback: share as text note if upload isn't configured
      await sendTypedMessage(
        "text",
        `[Image] ${file.name} (upload unavailable — configure storage)`
      );
    }
  };

  const handleTyping = useCallback(() => {
    if (!isTyping) {
      setIsTyping(true);
      void trackTyping(true);

      fetch(`/api/realtime/rooms/${roomId}/typing`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_name: userName }),
      }).catch(console.error);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      void trackTyping(false);
    }, 3000);
  }, [isTyping, roomId, userName, trackTyping]);

  const handleReaction = async (messageId: string, emoji: string) => {
    try {
      await fetch(`/api/realtime/rooms/${roomId}/messages/${messageId}/react`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ emoji })
      });

      await loadMessages(true);
    } catch (error) {
      console.error("Error adding reaction:", error);
    }
  };

  const handleEdit = async (messageId: string, newContent: string) => {
    try {
      await fetch(`/api/realtime/rooms/${roomId}/messages/${messageId}/edit`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: newContent }),
      });

      setEditingMessage(null);
      await loadMessages(true);
    } catch (error) {
      console.error("Error editing message:", error);
    }
  };

  const handleDelete = async (messageId: string) => {
    if (!confirm('Are you sure you want to delete this message?')) return;

    try {
      await fetch(`/api/realtime/rooms/${roomId}/messages/${messageId}`, {
        method: 'DELETE'
      });

      await loadMessages(true);
    } catch (error) {
      console.error('Error deleting message:', error);
    }
  };

  const formatTime = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const isOwnMessage = (message: ChatMessage) => message.user_id === userId;

  const getReplyMessage = (replyToId: string) => {
    return messages.find(m => m.id === replyToId);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-6 h-6 border-2 border-rose border-t-transparent rounded-full"></div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white border border-rose-light rounded-xl">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-rose-light">
        <div className="flex items-center space-x-2">
          <Users className="w-5 h-5 text-rose" />
          <span className="font-medium text-charcoal">Consultation chat</span>
        </div>
        <div className="flex items-center space-x-2">
          <span className="text-xs text-muted">
            {connectionMode === "realtime" ? "Live" : "Syncing"}
          </span>
          {typingUsers.length > 0 && (
            <span className="text-sm text-muted">
              {typingUsers.map(u => u.user_name).join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
            </span>
          )}
          <Button variant="ghost" size="sm" aria-label="More options">
            <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((message) => {
          const replyMessage = message.metadata?.reply_to ? getReplyMessage(message.metadata.reply_to) : null;
          
          return (
            <div key={message.id} className={`flex ${isOwnMessage(message) ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-xs lg:max-w-md ${isOwnMessage(message) ? 'order-2' : ''}`}>
                {/* Reply indicator */}
                {replyMessage && (
                  <div className="mb-2 p-2 bg-cream rounded-lg border-l-4 border-rose">
                    <div className="text-xs text-muted mb-1">Replying to {replyMessage.user.name}</div>
                    <div className="text-sm text-charcoal truncate">{replyMessage.content}</div>
                  </div>
                )}

                {/* Message bubble */}
                <div className={`relative group ${isOwnMessage(message) ? 'bg-rose text-inverse' : 'bg-rose-light text-charcoal'} rounded-card px-4 py-2`}>
                  {!isOwnMessage(message) && (
                    <div className="text-xs font-medium mb-1">{message.user.name}</div>
                  )}
                  
                  {editingMessage === message.id ? (
                    <div className="flex items-center space-x-2">
                      <input
                        type="text"
                        defaultValue={message.content}
                        className="flex-1 bg-inverse/20 border border-inverse/30 rounded px-2 py-1 text-inverse placeholder-inverse/70"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            handleEdit(message.id, e.currentTarget.value);
                          } else if (e.key === 'Escape') {
                            setEditingMessage(null);
                          }
                        }}
                        autoFocus
                      />
                      <Button size="sm" variant="ghost" onClick={() => setEditingMessage(null)}>
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      {message.type === "image" && message.metadata?.image_url ? (
                        <div className="space-y-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={message.metadata.image_url}
                            alt="Shared"
                            className="max-h-48 rounded-lg object-cover"
                          />
                          <div className="text-sm opacity-90">{message.content}</div>
                        </div>
                      ) : message.type === "product_share" ? (
                        <button
                          type="button"
                          className="text-left text-sm underline-offset-2 hover:underline"
                          onClick={() =>
                            message.metadata?.product_id &&
                            onProductClick?.(message.metadata.product_id)
                          }
                        >
                          🛍️ {message.content}
                          {message.metadata?.product_id
                            ? ` (#${message.metadata.product_id.slice(0, 8)})`
                            : ""}
                        </button>
                      ) : message.type === "routine_share" ? (
                        <button
                          type="button"
                          className="text-left text-sm underline-offset-2 hover:underline"
                          onClick={() =>
                            message.metadata?.routine_id &&
                            onRoutineClick?.(message.metadata.routine_id)
                          }
                        >
                          ✨ {message.content}
                          {message.metadata?.routine_id
                            ? ` (#${message.metadata.routine_id.slice(0, 8)})`
                            : ""}
                        </button>
                      ) : (
                        <div className="text-sm">{message.content}</div>
                      )}
                      
                      {/* Reactions */}
                      {message.reactions.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {message.reactions.map((reaction) => (
                            <span key={`${reaction.user_id}-${reaction.emoji}`} className="text-xs px-2 py-1 bg-inverse/20 rounded-full">
                              {reaction.emoji}
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Message actions */}
                      <div className="absolute -bottom-8 right-0 opacity-0 group-hover:opacity-100 transition-opacity flex items-center space-x-1">
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" aria-label="Reply">
                          <Reply className="w-3 h-3" aria-hidden="true" />
                        </Button>
                        {isOwnMessage(message) && (
                          <>
                            <Button size="sm" variant="ghost" className="h-6 w-6 p-0" aria-label="Edit message">
                              <Edit3 className="w-3 h-3" aria-hidden="true" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-6 w-6 p-0" aria-label="Delete message">
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="ghost" className="h-6 w-6 p-0" aria-label="Add reaction">
                          <Smile className="w-3 h-3" aria-hidden="true" />
                        </Button>
                      </div>
                    </>
                  )}
                </div>

                {/* Timestamp */}
                <div className={`text-xs text-muted mt-1 ${isOwnMessage(message) ? 'text-right' : ''}`}>
                  {formatTime(message.created_at)}
                  {message.metadata?.edited_at && ' (edited)'}
                </div>
              </div>
            </div>
          );
        })}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Reply indicator */}
      {replyingTo && (
        <div className="px-4 py-2 bg-cream border-t border-rose-light">
          <div className="flex items-center justify-between">
            <div className="text-sm text-muted">
              Replying to {getReplyMessage(replyingTo)?.user?.name}
            </div>
            <Button size="sm" variant="ghost" onClick={() => setReplyingTo(null)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Input */}
      <div className="p-4 border-t border-rose-light">
        {showAttachMenu && (
          <div className="mb-3 space-y-2 rounded-2xl border border-rose-light bg-cream p-3">
            <p className="text-xs font-medium text-charcoal">Share in chat</p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                Photo
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const id = shareProductId.trim() || window.prompt("Product ID to share") || "";
                  if (!id) return;
                  void sendTypedMessage("product_share", `Shared product ${id}`, {
                    product_id: id,
                  });
                }}
              >
                Product
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => {
                  const id = shareRoutineId.trim() || window.prompt("Routine ID to share") || "";
                  if (!id) return;
                  void sendTypedMessage("routine_share", `Shared routine ${id}`, {
                    routine_id: id,
                  });
                }}
              >
                Routine
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => setShowAttachMenu(false)}
              >
                Close
              </Button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <input
                value={shareProductId}
                onChange={(e) => setShareProductId(e.target.value)}
                placeholder="Product ID (optional)"
                className="rounded-xl border border-rose-light px-3 py-2 text-xs"
              />
              <input
                value={shareRoutineId}
                onChange={(e) => setShareRoutineId(e.target.value)}
                placeholder="Routine ID (optional)"
                className="rounded-xl border border-rose-light px-3 py-2 text-xs"
              />
              <input
                value={shareImageUrl}
                onChange={(e) => setShareImageUrl(e.target.value)}
                placeholder="Or paste image URL"
                className="rounded-xl border border-rose-light px-3 py-2 text-xs sm:col-span-2"
              />
            </div>
            {shareImageUrl.trim() && (
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  void sendTypedMessage("image", "Shared a photo", {
                    image_url: shareImageUrl.trim(),
                  })
                }
              >
                Send image URL
              </Button>
            )}
          </div>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => void handleImagePick(e)}
        />
        <div className="flex items-center space-x-2">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Attach file"
            type="button"
            onClick={() => setShowAttachMenu((v) => !v)}
          >
            <Paperclip className="w-4 h-4" aria-hidden="true" />
          </Button>
          
          <div className="flex-1 relative">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onInput={handleTyping}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage();
                }
              }}
              placeholder={replyingTo ? "Write a reply..." : "Type a message..."}
              className="w-full px-4 py-2 bg-cream border border-rose-light rounded-full focus:outline-none focus:ring-2 focus:ring-rose text-sm"
            />
          </div>
          
          <Button 
            onClick={handleSendMessage}
            disabled={!newMessage.trim()}
            size="sm"
            className="bg-rose hover:bg-rose-dark"
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
