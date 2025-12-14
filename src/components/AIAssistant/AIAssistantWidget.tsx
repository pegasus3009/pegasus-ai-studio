import React, { useState, useEffect, useRef } from 'react';
import { MessageCircle, X, Send, Settings, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AIAssistantSettings } from './AIAssistantSettings';
import { cn } from '@/lib/utils';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

interface AssistantConfig {
  assistant_name: string;
  personality: string;
  pronouns: string;
  custom_instructions?: string;
}

interface FeatureUsage {
  feature_name: string;
  usage_count: number;
}

export function AIAssistantWidget() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [config, setConfig] = useState<AssistantConfig>({
    assistant_name: 'Pegasus',
    personality: 'friendly',
    pronouns: 'tôi/bạn'
  });
  const [featureUsage, setFeatureUsage] = useState<FeatureUsage[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load config and chat history
  useEffect(() => {
    if (user) {
      loadConfig();
      loadChatHistory();
      loadFeatureUsage();
    }
  }, [user]);

  // Scroll to bottom when messages change
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const loadConfig = async () => {
    if (!user) return;
    
    const { data } = await supabase
      .from('ai_assistant_config')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) {
      setConfig({
        assistant_name: data.assistant_name,
        personality: data.personality || 'friendly',
        pronouns: data.pronouns || 'tôi/bạn',
        custom_instructions: data.custom_instructions || undefined
      });
    }
  };

  const loadChatHistory = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('ai_chat_history')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(50);

    if (data) {
      setMessages(data as Message[]);
    }
  };

  const loadFeatureUsage = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('user_feature_usage')
      .select('feature_name, usage_count')
      .eq('user_id', user.id)
      .order('usage_count', { ascending: false });

    if (data) {
      setFeatureUsage(data);
    }
  };

  const sendMessage = async () => {
    if (!inputValue.trim() || isLoading || !user) return;

    const userMessage = inputValue.trim();
    setInputValue('');
    setIsLoading(true);

    // Add user message to UI immediately
    const tempUserMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: userMessage,
      created_at: new Date().toISOString()
    };
    setMessages(prev => [...prev, tempUserMsg]);

    try {
      // Save user message to DB
      await supabase.from('ai_chat_history').insert({
        user_id: user.id,
        role: 'user',
        content: userMessage
      });

      // Call AI
      const { data, error } = await supabase.functions.invoke('ai-assistant-chat', {
        body: {
          message: userMessage,
          assistantConfig: config,
          featureUsage,
          chatHistory: messages.slice(-10)
        }
      });

      if (error) throw error;

      const reply = data.reply;

      // Add assistant message
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply,
        created_at: new Date().toISOString()
      };
      setMessages(prev => [...prev, assistantMsg]);

      // Save assistant message to DB
      await supabase.from('ai_chat_history').insert({
        user_id: user.id,
        role: 'assistant',
        content: reply
      });

    } catch (error: any) {
      console.error('Chat error:', error);
      toast.error('Không thể gửi tin nhắn');
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  if (!user) return null;

  return (
    <>
      {/* Floating button */}
      <Button
        onClick={() => setIsOpen(true)}
        className={cn(
          "fixed bottom-6 right-6 z-50 h-14 w-14 rounded-full shadow-lg",
          "bg-primary hover:bg-primary/90 text-primary-foreground",
          "transition-all duration-300 hover:scale-110",
          isOpen && "hidden"
        )}
      >
        <MessageCircle className="h-6 w-6" />
      </Button>

      {/* Chat window */}
      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-[360px] h-[500px] bg-background border border-border rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border bg-muted/50">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                <MessageCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <h3 className="font-semibold text-foreground">{config.assistant_name}</h3>
                <p className="text-xs text-muted-foreground">Trợ lý AI</p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowSettings(true)}
                className="h-8 w-8"
              >
                <Settings className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Messages */}
          <ScrollArea className="flex-1 p-4" ref={scrollRef}>
            <div className="space-y-4">
              {messages.length === 0 && (
                <div className="text-center py-8">
                  <p className="text-muted-foreground text-sm">
                    Xin chào! {config.assistant_name} đây. Bạn cần giúp gì?
                  </p>
                </div>
              )}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex",
                    msg.role === 'user' ? 'justify-end' : 'justify-start'
                  )}
                >
                  <div
                    className={cn(
                      "max-w-[80%] rounded-2xl px-4 py-2 text-sm",
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-md'
                        : 'bg-muted text-foreground rounded-bl-md'
                    )}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-2">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {/* Input */}
          <div className="p-4 border-t border-border">
            <div className="flex gap-2">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder="Nhập tin nhắn..."
                className="flex-1"
                disabled={isLoading}
              />
              <Button
                onClick={sendMessage}
                disabled={!inputValue.trim() || isLoading}
                size="icon"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Settings dialog */}
      <AIAssistantSettings
        open={showSettings}
        onOpenChange={setShowSettings}
        config={config}
        onConfigChange={(newConfig) => {
          setConfig(newConfig);
          loadConfig();
        }}
      />
    </>
  );
}
