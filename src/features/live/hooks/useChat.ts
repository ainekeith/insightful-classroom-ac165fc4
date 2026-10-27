import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import type { ChatMessage } from '../types';

interface UseChatOptions {
  roomId: string | null;
  isSessionEnded: boolean;
}

export function useChat({ roomId, isSessionEnded }: UseChatOptions) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Fetch existing messages
  useEffect(() => {
    setMessages([]);
    if (!roomId) return;
    let cancelled = false;

    setLoading(true);
    supabase
      .from('chat_messages')
      .select('*')
      .eq('room_id', roomId)
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        if (cancelled) return;
        if (!error && data) {
          setMessages(prev => Array.from(new Map([...data, ...prev].map(row => [row.id, row])).values())
            .sort((a, b) => a.created_at.localeCompare(b.created_at)).slice(-200) as ChatMessage[]);
        }
        setLoading(false);
      });
    return () => { cancelled = true; };
  }, [roomId]);

  // Subscribe to realtime
  useEffect(() => {
    if (!roomId) return;

    const channel = supabase
      .channel(`chat-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const newMessage = payload.new as ChatMessage;
          setMessages((prev) => prev.some(row => row.id === newMessage.id) ? prev : [...prev, newMessage].slice(-200));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [roomId]);

  // Auto-scroll
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const sendMessage = useCallback(
    async (message: string) => {
      if (!roomId || isSessionEnded || !message.trim()) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('chat_messages').insert({
        room_id: roomId,
        sender_id: user.id,
        message: message.trim(),
      });

      if (error) {
        console.error('Failed to send message:', error);
      }
    },
    [roomId, isSessionEnded]
  );

  return {
    messages,
    loading,
    sendMessage,
    scrollRef,
    isChatDisabled: isSessionEnded,
  };
}
