import { useState, useEffect, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Send, MessageSquare, Mic, MicOff } from 'lucide-react';
import { useChat } from '../hooks/useChat';
import { useSpeechToText } from '../hooks/useSpeechToText';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

interface ChatPanelProps {
  roomId: string | null;
  isSessionEnded: boolean;
}

export function ChatPanel({ roomId, isSessionEnded }: ChatPanelProps) {
  const { messages, sendMessage, scrollRef, isChatDisabled, loading } = useChat({
    roomId,
    isSessionEnded,
  });
  const [input, setInput] = useState('');
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const onTranscript = useCallback((text: string) => {
    setInput((prev) => (prev ? prev + ' ' + text : text));
  }, []);

  const { isListening, interimText, isSupported, toggle } = useSpeechToText({
    onTranscript,
  });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id ?? null);
    });
  }, []);

  const handleSend = async () => {
    if (!input.trim()) return;
    await sendMessage(input);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full border-l border-border bg-card/50">
      <div className="px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold">Chat</h3>
          <span className="text-xs text-muted-foreground">({messages.length})</span>
        </div>
      </div>

      <ScrollArea className="flex-1 px-4 py-2" ref={scrollRef}>
        {loading ? (
          <p className="text-xs text-muted-foreground text-center py-4">Loading...</p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">No messages yet</p>
        ) : (
          <div className="space-y-3">
            {messages.map((msg) => {
              const isOwn = msg.sender_id === currentUserId;
              return (
                <div key={msg.id} className={cn('flex flex-col', isOwn && 'items-end')}>
                  <span className="text-[10px] text-muted-foreground mb-0.5">
                    {isOwn ? 'You' : msg.sender_id.slice(0, 8)}
                  </span>
                  <div
                    className={cn(
                      'px-3 py-1.5 rounded-lg text-sm max-w-[85%]',
                      isOwn
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-foreground'
                    )}
                  >
                    {msg.message}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </ScrollArea>

      <div className="p-3 border-t border-border">
        {isChatDisabled ? (
          <p className="text-xs text-muted-foreground text-center">Chat is disabled — session ended</p>
        ) : (
          <div className="space-y-1">
            {isListening && interimText && (
              <p className="text-xs text-muted-foreground italic truncate px-1">
                {interimText}…
              </p>
            )}
            <div className="flex gap-2">
              {isSupported && (
                <Button
                  size="icon"
                  variant={isListening ? 'destructive' : 'outline'}
                  onClick={toggle}
                  title={isListening ? 'Stop dictation' : 'Start dictation'}
                >
                  {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </Button>
              )}
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={isListening ? 'Listening…' : 'Type a message...'}
                className="text-sm"
              />
              <Button size="icon" onClick={handleSend} disabled={!input.trim()}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
