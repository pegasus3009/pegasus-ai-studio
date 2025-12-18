import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MessageCircle, X, Send, Settings, Loader2, Image, Download, Sparkles, ImagePlus, Star, BookMarked, Trash2, Images, Share2, Copy, Link, Facebook, Twitter, Maximize2, Minimize2, Square, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { AIAssistantSettings } from './AIAssistantSettings';
import { cn } from '@/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useNavigate } from 'react-router-dom';

interface FeatureLink {
  name: string;
  route: string;
  description: string;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
  type?: 'text' | 'image';
  imageUrl?: string;
  referenceImageUrl?: string;
  featureLinks?: FeatureLink[];
}

interface AssistantConfig {
  assistant_name: string;
  personality: string;
  pronouns: string;
  custom_instructions?: string;
  avatar_url?: string;
  reference_image_url?: string;
}

interface FeatureUsage {
  feature_name: string;
  usage_count: number;
}

interface FavoritePrompt {
  id: string;
  prompt_text: string;
  title: string | null;
  category: string;
  usage_count: number;
  created_at: string;
}

interface GeneratedImage {
  id: string;
  prompt: string;
  image_url: string;
  reference_image_url: string | null;
  created_at: string;
  share_token?: string | null;
  is_public?: boolean;
}

// Time-based greeting messages
function getTimeBasedGreeting(): { greeting: string; suggestion?: string } {
  const hour = new Date().getHours();
  
  if (hour >= 5 && hour < 9) {
    return { 
      greeting: 'Chào buổi sáng! ☀️', 
      suggestion: 'Bắt đầu ngày mới với việc tạo ảnh nào!' 
    };
  } else if (hour >= 9 && hour < 12) {
    return { 
      greeting: 'Chào buổi sáng!', 
      suggestion: 'Đang làm việc chăm chỉ nhỉ? Thử tính năng Trends mới nhé!' 
    };
  } else if (hour >= 12 && hour < 14) {
    return { 
      greeting: 'Chào buổi trưa! 🍜', 
      suggestion: 'Nhớ nghỉ trưa và ăn cơm đầy đủ nhé!' 
    };
  } else if (hour >= 14 && hour < 17) {
    return { 
      greeting: 'Chào buổi chiều!', 
      suggestion: 'Chiều rồi, thử khám phá Creative Styles mới không?' 
    };
  } else if (hour >= 17 && hour < 20) {
    return { 
      greeting: 'Chào buổi tối! 🌅', 
      suggestion: 'Cuối ngày rồi, sáng tạo thêm một chút nào!' 
    };
  } else if (hour >= 20 && hour < 23) {
    return { 
      greeting: 'Chào tối muộn! 🌙', 
      suggestion: 'Đừng thức khuya quá nhé, nghỉ ngơi cũng quan trọng!' 
    };
  } else {
    return { 
      greeting: 'Đêm khuya rồi! 😴', 
      suggestion: 'Còn thức à? Nhớ đi ngủ sớm nhé!' 
    };
  }
}

// Feature suggestions based on usage
function getFeatureSuggestions(featureUsage: FeatureUsage[]): string[] {
  const suggestions: string[] = [];
  const usedFeatures = featureUsage.map(f => f.feature_name);
  
  // Suggest features user hasn't tried
  if (!usedFeatures.includes('Trends')) {
    suggestions.push('🔥 Thử Trends - Xem các xu hướng tạo ảnh hot nhất!');
  }
  if (!usedFeatures.includes('Restoration')) {
    suggestions.push('🖼️ Thử Restoration - Phục hồi ảnh cũ thành ảnh mới!');
  }
  if (!usedFeatures.includes('My Styles')) {
    suggestions.push('🎨 Thử My Styles - Lưu và quản lý style yêu thích!');
  }
  if (!usedFeatures.includes('Referral')) {
    suggestions.push('🎁 Mời bạn bè để nhận credit miễn phí!');
  }
  
  // New features announcement - Chat to Image
  suggestions.push('✨ Mới: Tạo ảnh ngay trong chat - Hãy nói "tạo ảnh..." để thử!');
  suggestions.push('🗺️ Mới: Fun Map - Tạo bản đồ vui nhộn theo style yêu thích!');
  
  return suggestions.slice(0, 3);
}

const CHAT_STATE_KEY = 'pegasus_ai_chat_state';
const FAVORITE_REF_IMAGES_KEY = 'pegasus_favorite_ref_images';
const MAX_FAVORITE_REF_IMAGES = 6;

interface FavoriteRefImage {
  id: string;
  url: string;
  name?: string;
  createdAt: string;
}

export function AIAssistantWidget() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(() => {
    try {
      const saved = localStorage.getItem(CHAT_STATE_KEY);
      return saved ? JSON.parse(saved).isOpen : false;
    } catch {
      return false;
    }
  });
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
  const [proactiveMessage, setProactiveMessage] = useState<string | null>(null);
  const [showProactive, setShowProactive] = useState(false);
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [showSamplePrompts, setShowSamplePrompts] = useState(false);
  const [showFavoriteRefs, setShowFavoriteRefs] = useState(false);
  const [favoriteRefImages, setFavoriteRefImages] = useState<FavoriteRefImage[]>(() => {
    try {
      const saved = localStorage.getItem(FAVORITE_REF_IMAGES_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [retryCount, setRetryCount] = useState(0);
  const MAX_RETRY_COUNT = 2;
  const MAX_REFERENCE_IMAGES = 3;
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [activeTab, setActiveTab] = useState<'chat' | 'prompts' | 'gallery'>('chat');
  const [favoritePrompts, setFavoritePrompts] = useState<FavoritePrompt[]>([]);
  const [generatedImages, setGeneratedImages] = useState<GeneratedImage[]>([]);
  const [windowSize, setWindowSize] = useState<'normal' | 'expanded' | 'fullscreen'>('normal');
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastProactiveCheck = useRef<number>(0);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const chatWindowRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  // Save favorite ref images to localStorage
  useEffect(() => {
    localStorage.setItem(FAVORITE_REF_IMAGES_KEY, JSON.stringify(favoriteRefImages));
  }, [favoriteRefImages]);

  // Save isOpen state to localStorage
  useEffect(() => {
    localStorage.setItem(CHAT_STATE_KEY, JSON.stringify({ isOpen }));
  }, [isOpen]);

  // Swipe gesture handler for mobile
  useEffect(() => {
    const chatWindow = chatWindowRef.current;
    if (!chatWindow || !isOpen) return;

    const handleTouchStart = (e: TouchEvent) => {
      touchStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY
      };
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchStartRef.current) return;
      
      const deltaX = e.changedTouches[0].clientX - touchStartRef.current.x;
      const deltaY = e.changedTouches[0].clientY - touchStartRef.current.y;
      
      // Swipe right to close (minimum 80px, more horizontal than vertical)
      if (deltaX > 80 && Math.abs(deltaY) < Math.abs(deltaX) * 0.5) {
        setIsOpen(false);
      }
      
      touchStartRef.current = null;
    };

    chatWindow.addEventListener('touchstart', handleTouchStart, { passive: true });
    chatWindow.addEventListener('touchend', handleTouchEnd, { passive: true });

    return () => {
      chatWindow.removeEventListener('touchstart', handleTouchStart);
      chatWindow.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isOpen]);

  // Keyboard shortcuts: ESC to exit fullscreen, Ctrl+Shift+A to toggle chat
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+A to toggle chat
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setIsOpen(prev => !prev);
        return;
      }
      
      // ESC to exit fullscreen
      if (e.key === 'Escape' && isOpen && windowSize === 'fullscreen') {
        setWindowSize('normal');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, windowSize]);

  // Load config and chat history
  useEffect(() => {
    if (user) {
      loadConfig();
      loadChatHistory();
      loadFeatureUsage();
      loadFavoritePrompts();
      loadGeneratedImages();
    }
  }, [user]);

  // Check for proactive messages periodically
  useEffect(() => {
    if (!user || isOpen) return;

    const checkProactive = () => {
      const now = Date.now();
      // Only show proactive message every 30 minutes
      if (now - lastProactiveCheck.current < 30 * 60 * 1000) return;
      
      lastProactiveCheck.current = now;
      
      const { greeting, suggestion } = getTimeBasedGreeting();
      const featureSuggestions = getFeatureSuggestions(featureUsage);
      
      // Randomly choose between time-based or feature suggestion
      const random = Math.random();
      if (random < 0.4 && suggestion) {
        setProactiveMessage(`${greeting} ${suggestion}`);
      } else if (featureSuggestions.length > 0) {
        const randomSuggestion = featureSuggestions[Math.floor(Math.random() * featureSuggestions.length)];
        setProactiveMessage(randomSuggestion);
      }
      
      setShowProactive(true);
      
      // Hide after 10 seconds
      setTimeout(() => setShowProactive(false), 10000);
    };

    // Check on mount and every 5 minutes
    checkProactive();
    const interval = setInterval(checkProactive, 5 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [user, isOpen, featureUsage]);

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
        custom_instructions: data.custom_instructions || undefined,
        avatar_url: data.avatar_url || undefined,
        reference_image_url: (data as any).reference_image_url || undefined
      });
    }
  };

  const loadChatHistory = async () => {
    if (!user) return;

    // Load chat history and generated images in parallel
    const [chatResult, imagesResult] = await Promise.all([
      supabase
        .from('ai_chat_history')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: true })
        .limit(50),
      supabase
        .from('ai_generated_images')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50)
    ]);

    if (chatResult.data) {
      const images = imagesResult.data || [];
      
      // Map messages and attach images where applicable
      const messagesWithImages = chatResult.data.map(msg => {
        // Check if this is an image generation message
        if (msg.role === 'assistant' && msg.content?.includes('[Đã tạo ảnh]')) {
          // Find matching image by timestamp (within 30 seconds)
          const msgTime = new Date(msg.created_at).getTime();
          const matchingImage = images.find(img => {
            const imgTime = new Date(img.created_at).getTime();
            return Math.abs(imgTime - msgTime) < 30000; // Within 30 seconds
          });
          
          if (matchingImage) {
            return {
              ...msg,
              type: 'image' as const,
              imageUrl: matchingImage.image_url
            };
          }
        }
        return {
          ...msg,
          type: 'text' as const
        };
      });
      
      setMessages(messagesWithImages as Message[]);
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

  const loadFavoritePrompts = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('ai_favorite_prompts')
      .select('*')
      .eq('user_id', user.id)
      .order('usage_count', { ascending: false })
      .limit(20);

    if (data) {
      setFavoritePrompts(data as FavoritePrompt[]);
    }
  };

  const loadGeneratedImages = async () => {
    if (!user) return;

    const { data } = await supabase
      .from('ai_generated_images')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20);

    if (data) {
      setGeneratedImages(data as GeneratedImage[]);
    }
  };

  const saveGeneratedImage = async (prompt: string, imageUrl: string, referenceImageUrl?: string) => {
    if (!user) return;

    await supabase
      .from('ai_generated_images')
      .insert({
        user_id: user.id,
        prompt,
        image_url: imageUrl,
        reference_image_url: referenceImageUrl || null
      });
    
    loadGeneratedImages();
  };

  const saveFavoritePrompt = async (promptText: string) => {
    if (!user || !promptText.trim()) return;

    // Check if already exists
    const existing = favoritePrompts.find(p => p.prompt_text === promptText);
    if (existing) {
      toast.info('Prompt này đã được lưu!');
      return;
    }

    const { error } = await supabase
      .from('ai_favorite_prompts')
      .insert({
        user_id: user.id,
        prompt_text: promptText,
        title: promptText.length > 30 ? promptText.substring(0, 30) + '...' : promptText
      });

    if (error) {
      toast.error('Không thể lưu prompt');
    } else {
      toast.success('Đã lưu prompt yêu thích!');
      loadFavoritePrompts();
    }
  };

  const deleteFavoritePrompt = async (id: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('ai_favorite_prompts')
      .delete()
      .eq('id', id);

    if (!error) {
      setFavoritePrompts(prev => prev.filter(p => p.id !== id));
      toast.success('Đã xóa prompt');
    }
  };

  const useFavoritePrompt = async (prompt: FavoritePrompt) => {
    setInputValue(prompt.prompt_text);
    setActiveTab('chat');

    // Update usage count
    await supabase
      .from('ai_favorite_prompts')
      .update({ usage_count: prompt.usage_count + 1 })
      .eq('id', prompt.id);
  };

  const deleteGeneratedImage = async (id: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('ai_generated_images')
      .delete()
      .eq('id', id);

    if (!error) {
      setGeneratedImages(prev => prev.filter(img => img.id !== id));
      toast.success('Đã xóa ảnh');
    }
  };

  const generateShareToken = () => {
    return Math.random().toString(36).substring(2, 14);
  };

  const shareImage = async (img: GeneratedImage) => {
    if (!user) return;

    let shareToken = img.share_token;
    
    if (!shareToken || !img.is_public) {
      shareToken = generateShareToken();
      
      const { error } = await supabase
        .from('ai_generated_images')
        .update({ share_token: shareToken, is_public: true })
        .eq('id', img.id);

      if (error) {
        toast.error('Không thể tạo link chia sẻ');
        return null;
      }

      setGeneratedImages(prev => prev.map(i => 
        i.id === img.id ? { ...i, share_token: shareToken, is_public: true } : i
      ));
    }

    return `${window.location.origin}/shared/${shareToken}`;
  };

  const copyShareLink = async (img: GeneratedImage) => {
    const link = await shareImage(img);
    if (link) {
      navigator.clipboard.writeText(link);
      toast.success('Đã sao chép link chia sẻ!');
    }
  };

  const shareToFacebook = async (img: GeneratedImage) => {
    const link = await shareImage(img);
    if (link) {
      window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, '_blank');
    }
  };

  const shareToTwitter = async (img: GeneratedImage) => {
    const link = await shareImage(img);
    if (link) {
      const text = `Xem ảnh AI tuyệt đẹp: ${img.prompt.slice(0, 100)}`;
      window.open(`https://twitter.com/intent/tweet?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`, '_blank');
    }
  };

  const unshareImage = async (img: GeneratedImage) => {
    if (!user) return;

    const { error } = await supabase
      .from('ai_generated_images')
      .update({ is_public: false })
      .eq('id', img.id);

    if (!error) {
      setGeneratedImages(prev => prev.map(i => 
        i.id === img.id ? { ...i, is_public: false } : i
      ));
      toast.success('Đã tắt chia sẻ công khai');
    }
  };

  const downloadImage = (imageUrl: string) => {
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `pegasus-ai-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Đang tải ảnh...');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file ảnh');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Ảnh phải nhỏ hơn 5MB');
      return;
    }

    setIsUploadingImage(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/chat-reference-${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      addReferenceImage(publicUrl);
      toast.success(`Đã đính kèm ảnh tham chiếu (${attachedImages.length + 1}/${MAX_REFERENCE_IMAGES})`);
    } catch (error) {
      console.error('Image upload error:', error);
      toast.error('Không thể tải lên ảnh');
    } finally {
      setIsUploadingImage(false);
      if (e.target) e.target.value = '';
    }
  };

  // Auto-retry with adjusted prompt
  const adjustPromptForRetry = (originalPrompt: string, retryAttempt: number): string => {
    const adjustments = [
      // First retry: simplify and add quality keywords
      (p: string) => `${p}, high quality, detailed, beautiful, professional`,
      // Second retry: add more context
      (p: string) => `Create a beautiful, safe, family-friendly illustration of: ${p}. Style: artistic, high quality`,
    ];
    return adjustments[retryAttempt - 1]?.(originalPrompt) || originalPrompt;
  };

  const sendMessage = async (retryPrompt?: string, isRetry: boolean = false) => {
    const messageToSend = retryPrompt || inputValue.trim();
    if (!messageToSend || isLoading || !user) return;

    const userMessage = messageToSend;
    const currentAttachedImages = isRetry ? attachedImages : [...attachedImages];
    
    if (!isRetry) {
      setInputValue('');
      setAttachedImages([]);
      setRetryCount(0);
    }
    setIsLoading(true);

    // Add user message to UI immediately (only if not retry)
    if (!isRetry) {
      const tempUserMsg: Message = {
        id: crypto.randomUUID(),
        role: 'user',
        content: userMessage,
        created_at: new Date().toISOString(),
        type: 'text',
        referenceImageUrl: currentAttachedImages[0] || undefined
      };
      setMessages(prev => [...prev, tempUserMsg]);
    }

    try {
      // Save user message to DB (only if not retry)
      if (!isRetry) {
        await supabase.from('ai_chat_history').insert({
          user_id: user.id,
          role: 'user',
          content: currentAttachedImages.length > 0 ? `[${currentAttachedImages.length} ảnh tham chiếu] ${userMessage}` : userMessage
        });
      }

      // Determine reference images: attached > default from config
      const referenceImages = currentAttachedImages.length > 0 
        ? currentAttachedImages 
        : (config.reference_image_url ? [config.reference_image_url] : []);

      // Call AI
      const { data, error } = await supabase.functions.invoke('ai-assistant-chat', {
        body: {
          message: userMessage,
          assistantConfig: config,
          featureUsage,
          chatHistory: messages.slice(-10),
          userId: user.id,
          referenceImageUrls: referenceImages, // Send array
          referenceImageUrl: referenceImages[0] // For backward compatibility
        }
      });

      if (error) throw error;

      const reply = data.reply;
      const messageType = data.type || 'text';
      const imageUrl = data.imageUrl;
      const featureLinks = data.featureLinks || [];
      const shouldRetry = data.shouldRetry; // Backend signals if retry might help
      
      // Debug logging
      console.log('AI Response:', { 
        reply: reply?.substring(0, 100), 
        messageType, 
        hasImageUrl: !!imageUrl,
        imageUrlLength: imageUrl?.length,
        shouldRetry 
      });

      // Check if we should auto-retry
      if (shouldRetry && retryCount < MAX_RETRY_COUNT && !imageUrl) {
        const newRetryCount = retryCount + 1;
        setRetryCount(newRetryCount);
        const adjustedPrompt = adjustPromptForRetry(userMessage, newRetryCount);
        console.log(`Auto-retry ${newRetryCount}/${MAX_RETRY_COUNT} with adjusted prompt:`, adjustedPrompt);
        
        // Show retry message
        const retryMsg: Message = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `🔄 Đang thử lại với prompt được điều chỉnh... (${newRetryCount}/${MAX_RETRY_COUNT})`,
          created_at: new Date().toISOString(),
          type: 'text'
        };
        setMessages(prev => [...prev, retryMsg]);
        
        // Delay and retry
        setIsLoading(false);
        setTimeout(() => {
          sendMessage(adjustedPrompt, true);
        }, 1000);
        return;
      }

      // Add assistant message
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply,
        created_at: new Date().toISOString(),
        type: messageType,
        imageUrl: imageUrl,
        featureLinks: featureLinks.length > 0 ? featureLinks : undefined
      };
      console.log('Adding assistant message:', { 
        id: assistantMsg.id, 
        type: assistantMsg.type, 
        hasImageUrl: !!assistantMsg.imageUrl 
      });
      setMessages(prev => [...prev, assistantMsg]);

      // Save generated image to gallery
      if (messageType === 'image' && imageUrl) {
        await saveGeneratedImage(userMessage, imageUrl, referenceImages[0]);
      }

      // Save assistant message to DB (text only, images are ephemeral)
      await supabase.from('ai_chat_history').insert({
        user_id: user.id,
        role: 'assistant',
        content: imageUrl ? `[Đã tạo ảnh] ${reply}` : reply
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

  const getInitials = (name: string) => {
    return name.slice(0, 2).toUpperCase();
  };

  // Quick action buttons for image generation
  const quickActions = [
    { label: '🎨 Tạo ảnh', prompt: 'Tạo ảnh ' },
    { label: '🖼️ Studio', prompt: 'Hướng dẫn tôi sử dụng Studio' },
    { label: '🔥 Trends', prompt: 'Xu hướng hot nhất hiện tại là gì?' },
  ];

  // Sample prompts for image generation
  const samplePrompts = [
    { category: '👧 Chân dung', prompts: [
      'Tạo ảnh cô gái anime tóc hồng, mắt xanh, nụ cười dịu dàng',
      'Tạo ảnh chân dung realistic chàng trai Hàn Quốc, tóc đen, ánh mắt sâu lắng',
      'Tạo ảnh cặp đôi anime đang ngắm hoàng hôn bên bờ biển',
    ]},
    { category: '🏞️ Phong cảnh', prompts: [
      'Tạo ảnh phong cảnh núi Phú Sĩ lúc bình minh, phong cách tranh Nhật Bản',
      'Tạo ảnh thành phố cyberpunk về đêm, ánh đèn neon rực rỡ',
      'Tạo ảnh khu rừng mùa thu lá vàng, ánh nắng xuyên qua tán cây',
    ]},
    { category: '🎨 Nghệ thuật', prompts: [
      'Tạo ảnh theo phong cách Ghibli cô bé đang chạy trên đồng hoa',
      'Tạo ảnh watercolor con mèo đang ngủ trên cửa sổ',
      'Tạo ảnh digital art rồng Việt Nam bay trên mây',
    ]},
    { category: '🦸 Fantasy', prompts: [
      'Tạo ảnh chiến binh nữ fantasy đang cầm kiếm lửa',
      'Tạo ảnh pháp sư già râu trắng đọc sách trong thư viện cổ',
      'Tạo ảnh thiên thần có đôi cánh vàng đang bay trên bầu trời',
    ]},
  ];

  // Helper to add reference image
  const addReferenceImage = (imageUrl: string) => {
    if (attachedImages.length < MAX_REFERENCE_IMAGES) {
      setAttachedImages(prev => [...prev, imageUrl]);
    } else {
      toast.error(`Tối đa ${MAX_REFERENCE_IMAGES} ảnh tham chiếu`);
    }
  };

  // Helper to remove reference image
  const removeReferenceImage = (index: number) => {
    setAttachedImages(prev => prev.filter((_, i) => i !== index));
  };

  // Helper to save current images as favorites
  const saveToFavoriteRefs = (imageUrl: string) => {
    if (favoriteRefImages.length >= MAX_FAVORITE_REF_IMAGES) {
      toast.error(`Tối đa ${MAX_FAVORITE_REF_IMAGES} ảnh yêu thích`);
      return;
    }
    if (favoriteRefImages.some(img => img.url === imageUrl)) {
      toast.info('Ảnh này đã được lưu!');
      return;
    }
    const newFav: FavoriteRefImage = {
      id: crypto.randomUUID(),
      url: imageUrl,
      createdAt: new Date().toISOString()
    };
    setFavoriteRefImages(prev => [...prev, newFav]);
    toast.success('Đã lưu ảnh yêu thích!');
  };

  // Helper to remove from favorites
  const removeFromFavoriteRefs = (id: string) => {
    setFavoriteRefImages(prev => prev.filter(img => img.id !== id));
    toast.success('Đã xóa ảnh yêu thích');
  };

  // Helper to use favorite ref image
  const useFavoriteRefImage = (imageUrl: string) => {
    addReferenceImage(imageUrl);
    setShowFavoriteRefs(false);
  };

  if (!user) return null;

  return (
    <>
      {/* Floating button with proactive message */}
      <div className={cn("fixed bottom-6 right-6 z-50", isOpen && "hidden")}>
        {/* Proactive message bubble */}
        {showProactive && proactiveMessage && (
          <div 
            className="absolute bottom-16 right-0 w-64 bg-background border border-border rounded-lg shadow-lg p-3 mb-2 animate-in slide-in-from-bottom-2 duration-300 cursor-pointer"
            onClick={() => {
              setIsOpen(true);
              setShowProactive(false);
            }}
          >
            <div className="flex items-start gap-2">
              <Avatar className="h-6 w-6 shrink-0">
                <AvatarImage src={config.avatar_url} />
                <AvatarFallback className="text-xs bg-primary/10 text-primary">
                  {getInitials(config.assistant_name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-xs font-medium text-foreground">{config.assistant_name}</p>
                <p className="text-xs text-muted-foreground">{proactiveMessage}</p>
              </div>
            </div>
            <button 
              className="absolute top-1 right-1 text-muted-foreground hover:text-foreground p-1"
              onClick={(e) => {
                e.stopPropagation();
                setShowProactive(false);
              }}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        
        <Button
          onClick={() => setIsOpen(true)}
          className={cn(
            "h-14 w-14 rounded-full shadow-lg",
            "bg-primary hover:bg-primary/90 text-primary-foreground",
            "transition-all duration-300 hover:scale-110"
          )}
        >
          {config.avatar_url ? (
            <Avatar className="h-10 w-10">
              <AvatarImage src={config.avatar_url} />
              <AvatarFallback>
                <MessageCircle className="h-6 w-6" />
              </AvatarFallback>
            </Avatar>
          ) : (
            <MessageCircle className="h-6 w-6" />
          )}
        </Button>
      </div>

      {/* Chat window */}
      {isOpen && (
        <div 
          ref={chatWindowRef}
          className={cn(
          "fixed z-50 bg-background border border-border shadow-2xl flex flex-col overflow-hidden",
          "transition-all duration-300 ease-out",
          windowSize === 'fullscreen' 
            ? "inset-0 rounded-none animate-in fade-in zoom-in-95 duration-200" 
            : windowSize === 'expanded'
            ? "top-4 bottom-4 right-4 sm:top-auto sm:bottom-6 sm:right-6 w-[calc(100vw-2rem)] sm:w-[600px] sm:h-[80vh] sm:max-h-[800px] rounded-2xl animate-in slide-in-from-bottom-4 duration-300"
            : "top-4 bottom-4 right-4 sm:top-auto sm:bottom-6 sm:right-6 w-[calc(100vw-2rem)] sm:w-[380px] sm:h-[600px] sm:max-h-[600px] rounded-2xl animate-in slide-in-from-bottom-4 duration-300"
        )}>
          {/* Header */}
          <div className={cn(
            "flex items-center justify-between p-4 border-b border-border bg-muted/50 shrink-0",
            windowSize === 'fullscreen' && "bg-background/95 backdrop-blur-sm"
          )}>
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                <AvatarImage src={config.avatar_url} />
                <AvatarFallback className="bg-primary/10 text-primary">
                  {getInitials(config.assistant_name)}
                </AvatarFallback>
              </Avatar>
              <div>
                <h3 className="font-semibold text-foreground">{config.assistant_name}</h3>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Sparkles className="h-3 w-3" />
                  Trợ lý AI + Tạo ảnh
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setShowSettings(true)}
                className="h-8 w-8"
                title="Cài đặt"
              >
                <Settings className="h-4 w-4" />
              </Button>
              {windowSize === 'fullscreen' ? (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setWindowSize('normal')}
                    className="h-8 px-3 gap-1.5"
                    title="Thu nhỏ (ESC)"
                  >
                    <Minimize2 className="h-4 w-4" />
                    <span className="text-xs">Thu nhỏ</span>
                    <kbd className="hidden sm:inline-block ml-1 px-1.5 py-0.5 text-[10px] bg-muted rounded">ESC</kbd>
                  </Button>
                </>
              ) : windowSize === 'expanded' ? (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setWindowSize('normal')}
                    className="h-8 w-8"
                    title="Thu nhỏ"
                  >
                    <Minimize2 className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setWindowSize('fullscreen')}
                    className="h-8 w-8"
                    title="Toàn màn hình"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setWindowSize('expanded')}
                    className="h-8 w-8"
                    title="Phóng to"
                  >
                    <Square className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setWindowSize('fullscreen')}
                    className="h-8 w-8"
                    title="Toàn màn hình"
                  >
                    <Maximize2 className="h-4 w-4" />
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsOpen(false)}
                className="h-8 w-8"
                title="Đóng"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Tabs */}
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <TabsList className="w-full rounded-none border-b border-border bg-transparent h-10 p-0 shrink-0">
              <TabsTrigger value="chat" className="flex-1 rounded-none data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary">
                <MessageCircle className="h-4 w-4 mr-1" /> Chat
              </TabsTrigger>
              <TabsTrigger value="prompts" className="flex-1 rounded-none data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary">
                <BookMarked className="h-4 w-4 mr-1" /> Prompts
              </TabsTrigger>
              <TabsTrigger value="gallery" className="flex-1 rounded-none data-[state=active]:bg-transparent data-[state=active]:border-b-2 data-[state=active]:border-primary">
                <Images className="h-4 w-4 mr-1" /> Gallery
              </TabsTrigger>
            </TabsList>

            {/* Chat Tab */}
            <TabsContent value="chat" className="flex-1 flex flex-col m-0 min-h-0 overflow-hidden">
              {/* Messages */}
              <ScrollArea className="flex-1 min-h-0 p-4" ref={scrollRef}>
                <div className="space-y-4">
                  {messages.length === 0 && (
                    <div className="text-center py-6">
                      <Avatar className="h-16 w-16 mx-auto mb-3">
                        <AvatarImage src={config.avatar_url} />
                        <AvatarFallback className="bg-primary/10 text-primary text-xl">
                          {getInitials(config.assistant_name)}
                        </AvatarFallback>
                      </Avatar>
                      <p className="text-muted-foreground text-sm mb-2">
                        {getTimeBasedGreeting().greeting} {config.assistant_name} đây!
                      </p>
                      <p className="text-xs text-muted-foreground mb-4">
                        Chat hoặc yêu cầu tạo ảnh trực tiếp 🎨
                      </p>
                      
                      {/* Quick action buttons */}
                      <div className="flex flex-wrap gap-2 justify-center mb-4">
                        {quickActions.map((action, idx) => (
                          <button
                            key={idx}
                            onClick={() => setInputValue(action.prompt)}
                            className="text-xs bg-primary/10 hover:bg-primary/20 text-primary px-3 py-1.5 rounded-full transition-colors"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                      
                      {/* Feature suggestions */}
                      <div className="space-y-2">
                        {getFeatureSuggestions(featureUsage).slice(0, 2).map((suggestion, idx) => (
                          <button
                            key={idx}
                            onClick={() => setInputValue(suggestion.replace(/^[^\s]+\s/, ''))}
                            className="block w-full text-left text-xs bg-muted/50 hover:bg-muted p-2 rounded-lg transition-colors"
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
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
                      {msg.role === 'assistant' && (
                        <Avatar className="h-6 w-6 mr-2 shrink-0">
                          <AvatarImage src={config.avatar_url} />
                          <AvatarFallback className="text-xs bg-primary/10 text-primary">
                            {getInitials(config.assistant_name)}
                          </AvatarFallback>
                        </Avatar>
                      )}
                      <div className={cn(
                        "max-w-[75%]",
                        msg.role === 'user' ? 'text-right' : 'text-left'
                      )}>
                        {/* Show reference image for user message */}
                        {msg.role === 'user' && msg.referenceImageUrl && (
                          <div className="mb-1">
                            <img 
                              src={msg.referenceImageUrl} 
                              alt="Reference" 
                              className="h-16 w-16 object-cover rounded-lg border border-border inline-block"
                            />
                          </div>
                        )}
                        <div
                          className={cn(
                            "rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap break-words",
                            msg.role === 'user'
                              ? 'bg-primary text-primary-foreground rounded-br-md'
                              : 'bg-muted text-foreground rounded-bl-md'
                          )}
                        >
                          {msg.content}
                        </div>
                        
                        {/* Save prompt button for user messages */}
                        {msg.role === 'user' && msg.content && !msg.content.startsWith('[') && (
                          <button
                            onClick={() => saveFavoritePrompt(msg.content)}
                            className="text-xs text-muted-foreground hover:text-primary mt-1 flex items-center gap-1 ml-auto"
                            title="Lưu prompt này"
                          >
                            <Star className="h-3 w-3" />
                          </button>
                        )}
                        
                        {/* Display generated image */}
                        {msg.type === 'image' && msg.imageUrl && (
                          <div className="mt-2 relative group">
                            <img 
                              src={msg.imageUrl} 
                              alt="Generated" 
                              className="rounded-lg max-w-full h-auto border border-border shadow-sm"
                              onLoad={() => console.log('Image loaded successfully for message:', msg.id)}
                              onError={(e) => {
                                console.error('Image failed to load for message:', msg.id, e);
                                // Show fallback
                                (e.target as HTMLImageElement).style.display = 'none';
                              }}
                            />
                            <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                              <Button
                                size="icon"
                                variant="secondary"
                                className="h-8 w-8 shadow-md"
                                onClick={() => saveToFavoriteRefs(msg.imageUrl!)}
                                title="Lưu làm ảnh tham chiếu"
                              >
                                <Star className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="secondary"
                                className="h-8 w-8 shadow-md"
                                onClick={() => downloadImage(msg.imageUrl!)}
                                title="Tải xuống"
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        )}
                        
                        {/* Debug: Show if message should have image but doesn't display */}
                        {msg.type === 'image' && !msg.imageUrl && (
                          <div className="mt-2 p-2 bg-destructive/10 rounded text-xs text-destructive">
                            ⚠️ Ảnh không thể hiển thị (missing imageUrl)
                          </div>
                        )}
                        
                        {/* Feature links */}
                        {msg.role === 'assistant' && msg.featureLinks && msg.featureLinks.length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {msg.featureLinks.map((link, idx) => (
                              <button
                                key={idx}
                                onClick={() => {
                                  navigate(link.route);
                                  setIsOpen(false);
                                }}
                                className="inline-flex items-center gap-1 text-xs bg-primary/10 hover:bg-primary/20 text-primary px-3 py-1.5 rounded-full transition-colors"
                              >
                                <ExternalLink className="h-3 w-3" />
                                {link.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {isLoading && (
                    <div className="flex justify-start">
                      <Avatar className="h-6 w-6 mr-2 shrink-0">
                        <AvatarImage src={config.avatar_url} />
                        <AvatarFallback className="text-xs bg-primary/10 text-primary">
                          {getInitials(config.assistant_name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="bg-muted rounded-2xl rounded-bl-md px-4 py-2 flex items-center gap-2">
                        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">Đang xử lý...</span>
                      </div>
                    </div>
                  )}
                </div>
              </ScrollArea>

              {/* Input */}
              <div className="p-4 border-t border-border shrink-0 bg-background">
                {/* Attached images gallery preview */}
                {attachedImages.length > 0 && (
                  <div className="mb-2 flex gap-2 flex-wrap items-center">
                    {attachedImages.map((img, index) => (
                      <div key={index} className="relative group">
                        <img 
                          src={img} 
                          alt={`Reference ${index + 1}`} 
                          className="h-14 w-14 object-cover rounded-lg border border-border"
                        />
                        <button
                          onClick={() => removeReferenceImage(index)}
                          className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                        >
                          <X className="h-3 w-3" />
                        </button>
                        <button
                          onClick={() => saveToFavoriteRefs(img)}
                          className="absolute -top-1 left-0 bg-yellow-500 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                          title="Lưu yêu thích"
                        >
                          <Star className="h-3 w-3" />
                        </button>
                        <span className="absolute bottom-0 left-0 bg-black/50 text-white text-[8px] px-1 rounded-br-lg rounded-tl-lg">
                          {index + 1}
                        </span>
                      </div>
                    ))}
                    {attachedImages.length < MAX_REFERENCE_IMAGES && (
                      <button
                        onClick={() => imageInputRef.current?.click()}
                        disabled={isUploadingImage}
                        className="h-14 w-14 border-2 border-dashed border-muted-foreground/30 rounded-lg flex items-center justify-center hover:border-primary/50 transition-colors"
                      >
                        <ImagePlus className="h-5 w-5 text-muted-foreground" />
                      </button>
                    )}
                  </div>
                )}

                {/* Favorite reference images dropdown */}
                {showFavoriteRefs && (
                  <div className="mb-3 bg-muted/50 rounded-lg p-2">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-foreground">⭐ Ảnh tham chiếu yêu thích</span>
                      <button onClick={() => setShowFavoriteRefs(false)} className="text-muted-foreground hover:text-foreground">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {favoriteRefImages.length === 0 ? (
                      <p className="text-xs text-muted-foreground text-center py-2">
                        Chưa có ảnh yêu thích. Hover vào ảnh tham chiếu và nhấn ⭐ để lưu!
                      </p>
                    ) : (
                      <div className="grid grid-cols-4 gap-2">
                        {favoriteRefImages.map((img) => (
                          <div key={img.id} className="relative group">
                            <button
                              onClick={() => useFavoriteRefImage(img.url)}
                              className="w-full"
                              disabled={attachedImages.length >= MAX_REFERENCE_IMAGES}
                            >
                              <img 
                                src={img.url} 
                                alt="Favorite ref"
                                className={cn(
                                  "w-full aspect-square object-cover rounded-lg border border-border transition-all",
                                  attachedImages.length >= MAX_REFERENCE_IMAGES 
                                    ? "opacity-50 cursor-not-allowed" 
                                    : "hover:border-primary hover:scale-105"
                                )}
                              />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                removeFromFavoriteRefs(img.id);
                              }}
                              className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <p className="text-[10px] text-muted-foreground text-center mt-2">
                      {favoriteRefImages.length}/{MAX_FAVORITE_REF_IMAGES} ảnh • Click để sử dụng
                    </p>
                  </div>
                )}

                {/* Sample prompts dropdown */}
                {showSamplePrompts && (
                  <div className="mb-3 bg-muted/50 rounded-lg p-2 max-h-48 overflow-y-auto">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-medium text-foreground">📝 Prompt mẫu</span>
                      <button onClick={() => setShowSamplePrompts(false)} className="text-muted-foreground hover:text-foreground">
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {samplePrompts.map((cat, catIdx) => (
                      <div key={catIdx} className="mb-2">
                        <p className="text-[10px] font-medium text-muted-foreground mb-1">{cat.category}</p>
                        {cat.prompts.map((prompt, pIdx) => (
                          <button
                            key={pIdx}
                            onClick={() => {
                              setInputValue(prompt);
                              setShowSamplePrompts(false);
                            }}
                            className="block w-full text-left text-xs bg-background hover:bg-primary/10 px-2 py-1.5 rounded mb-1 transition-colors"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
                
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={() => attachedImages.length < MAX_REFERENCE_IMAGES ? imageInputRef.current?.click() : null}
                    disabled={isLoading || isUploadingImage || attachedImages.length >= MAX_REFERENCE_IMAGES}
                    className="shrink-0"
                    title={`Đính kèm ảnh tham chiếu (${attachedImages.length}/${MAX_REFERENCE_IMAGES})`}
                  >
                    {isUploadingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <ImagePlus className="h-4 w-4" />
                    )}
                  </Button>
                  <Button
                    variant={showFavoriteRefs ? "default" : "outline"}
                    size="icon"
                    onClick={() => {
                      setShowFavoriteRefs(!showFavoriteRefs);
                      setShowSamplePrompts(false);
                    }}
                    className="shrink-0"
                    title={`Ảnh yêu thích (${favoriteRefImages.length})`}
                  >
                    <Star className={cn("h-4 w-4", favoriteRefImages.length > 0 && "fill-current")} />
                  </Button>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <Button
                    variant={showSamplePrompts ? "default" : "outline"}
                    size="icon"
                    onClick={() => {
                      setShowSamplePrompts(!showSamplePrompts);
                      setShowFavoriteRefs(false);
                    }}
                    className="shrink-0"
                    title="Xem prompt mẫu"
                  >
                    <Sparkles className="h-4 w-4" />
                  </Button>
                  <Input
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyPress={handleKeyPress}
                    placeholder={attachedImages.length > 0 ? `Mô tả với ${attachedImages.length} ảnh...` : 'Nhắn hoặc "tạo ảnh..."'}
                    className="flex-1"
                    disabled={isLoading}
                  />
                  <Button
                    onClick={() => sendMessage()}
                    disabled={!inputValue.trim() || isLoading}
                    size="icon"
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-[10px] text-muted-foreground mt-1.5 text-center">
                  📎 Ảnh tham chiếu • ⭐ Yêu thích • ✨ Prompt mẫu • 💡 Gõ "tạo ảnh"
                </p>
              </div>
            </TabsContent>

            {/* Prompts Tab */}
            <TabsContent value="prompts" className="flex-1 m-0 overflow-hidden">
              <ScrollArea className="h-full p-4">
                <div className="space-y-3">
                  <p className="text-xs text-muted-foreground mb-3">
                    ⭐ Prompts yêu thích - Click để sử dụng
                  </p>
                  
                  {favoritePrompts.length === 0 ? (
                    <div className="text-center py-8">
                      <BookMarked className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                      <p className="text-sm text-muted-foreground">
                        Chưa có prompt nào
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Click ⭐ sau tin nhắn để lưu
                      </p>
                    </div>
                  ) : (
                    favoritePrompts.map((prompt) => (
                      <div 
                        key={prompt.id}
                        className="bg-muted/50 rounded-lg p-3 group hover:bg-muted transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            onClick={() => useFavoritePrompt(prompt)}
                            className="text-left flex-1"
                          >
                            <p className="text-sm text-foreground line-clamp-2">{prompt.prompt_text}</p>
                            <p className="text-[10px] text-muted-foreground mt-1">
                              Đã dùng {prompt.usage_count} lần
                            </p>
                          </button>
                          <button
                            onClick={() => deleteFavoritePrompt(prompt.id)}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:text-destructive"
                            title="Xóa"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            {/* Gallery Tab */}
            <TabsContent value="gallery" className="flex-1 m-0 overflow-hidden">
              <ScrollArea className="h-full p-4">
                <p className="text-xs text-muted-foreground mb-3">
                  🖼️ Ảnh đã tạo gần đây
                </p>
                
                {generatedImages.length === 0 ? (
                  <div className="text-center py-8">
                    <Images className="h-12 w-12 mx-auto text-muted-foreground/30 mb-3" />
                    <p className="text-sm text-muted-foreground">
                      Chưa có ảnh nào
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Tạo ảnh qua chat để lưu vào đây
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {generatedImages.map((img) => (
                      <div key={img.id} className="relative group">
                        {img.is_public && (
                          <div className="absolute top-1 left-1 z-10 bg-primary/90 text-primary-foreground text-[9px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <Link className="h-2.5 w-2.5" />
                            Public
                          </div>
                        )}
                        <img 
                          src={img.image_url} 
                          alt={img.prompt}
                          className="w-full aspect-square object-cover rounded-lg border border-border"
                        />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity rounded-lg flex flex-col items-center justify-center gap-2 p-2">
                          <p className="text-[10px] text-white text-center line-clamp-2">{img.prompt}</p>
                          <div className="flex gap-1 flex-wrap justify-center">
                            <Button
                              size="icon"
                              variant="secondary"
                              className="h-7 w-7"
                              onClick={() => downloadImage(img.image_url)}
                              title="Tải xuống"
                            >
                              <Download className="h-3 w-3" />
                            </Button>
                            
                            <Popover>
                              <PopoverTrigger asChild>
                                <Button
                                  size="icon"
                                  variant="secondary"
                                  className="h-7 w-7"
                                  title="Chia sẻ"
                                >
                                  <Share2 className="h-3 w-3" />
                                </Button>
                              </PopoverTrigger>
                              <PopoverContent className="w-48 p-2" side="top">
                                <div className="space-y-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full justify-start gap-2 h-8"
                                    onClick={() => copyShareLink(img)}
                                  >
                                    <Copy className="h-3 w-3" />
                                    Sao chép link
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full justify-start gap-2 h-8"
                                    onClick={() => shareToFacebook(img)}
                                  >
                                    <Facebook className="h-3 w-3" />
                                    Facebook
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full justify-start gap-2 h-8"
                                    onClick={() => shareToTwitter(img)}
                                  >
                                    <Twitter className="h-3 w-3" />
                                    Twitter
                                  </Button>
                                  {img.is_public && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className="w-full justify-start gap-2 h-8 text-destructive hover:text-destructive"
                                      onClick={() => unshareImage(img)}
                                    >
                                      <X className="h-3 w-3" />
                                      Tắt chia sẻ
                                    </Button>
                                  )}
                                </div>
                              </PopoverContent>
                            </Popover>
                            
                            <Button
                              size="icon"
                              variant="secondary"
                              className="h-7 w-7"
                              onClick={() => {
                                setInputValue(img.prompt);
                                setActiveTab('chat');
                              }}
                              title="Dùng lại prompt"
                            >
                              <Star className="h-3 w-3" />
                            </Button>
                            <Button
                              size="icon"
                              variant="destructive"
                              className="h-7 w-7"
                              onClick={() => deleteGeneratedImage(img.id)}
                              title="Xóa"
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </TabsContent>
          </Tabs>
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