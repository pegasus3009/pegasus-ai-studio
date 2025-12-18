import React, { useState, useRef } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Trash2, Camera, X, ImagePlus } from 'lucide-react';

interface AssistantConfig {
  assistant_name: string;
  personality: string;
  pronouns: string;
  custom_instructions?: string;
  avatar_url?: string;
  reference_image_url?: string;
}

interface AIAssistantSettingsProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  config: AssistantConfig;
  onConfigChange: (config: AssistantConfig) => void;
}

const personalities = [
  { value: 'friendly', label: 'Thân thiện' },
  { value: 'professional', label: 'Chuyên nghiệp' },
  { value: 'playful', label: 'Vui tươi' },
  { value: 'caring', label: 'Quan tâm' },
  { value: 'wise', label: 'Thông thái' },
];

const pronounOptions = [
  { value: 'tôi/bạn', label: 'Tôi - Bạn' },
  { value: 'mình/bạn', label: 'Mình - Bạn' },
  { value: 'em/anh', label: 'Em - Anh' },
  { value: 'em/chị', label: 'Em - Chị' },
  { value: 'tớ/cậu', label: 'Tớ - Cậu' },
];

const defaultAvatars = [
  'https://api.dicebear.com/7.x/bottts/svg?seed=pegasus',
  'https://api.dicebear.com/7.x/bottts/svg?seed=luna',
  'https://api.dicebear.com/7.x/bottts/svg?seed=max',
  'https://api.dicebear.com/7.x/bottts/svg?seed=aria',
  'https://api.dicebear.com/7.x/bottts/svg?seed=nova',
  'https://api.dicebear.com/7.x/bottts/svg?seed=spark',
];

export function AIAssistantSettings({
  open,
  onOpenChange,
  config,
  onConfigChange,
}: AIAssistantSettingsProps) {
  const { user } = useAuth();
  const [localConfig, setLocalConfig] = useState(config);
  const [isSaving, setIsSaving] = useState(false);
  const [isClearing, setIsClearing] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isUploadingReference, setIsUploadingReference] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const referenceInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Vui lòng chọn file ảnh');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error('Ảnh phải nhỏ hơn 2MB');
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/assistant-avatar.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      setLocalConfig({ ...localConfig, avatar_url: publicUrl + '?t=' + Date.now() });
      toast.success('Đã tải lên avatar');
    } catch (error) {
      console.error('Avatar upload error:', error);
      toast.error('Không thể tải lên avatar');
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleReferenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

    setIsUploadingReference(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/assistant-reference-${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('style-images')
        .upload(fileName, file, { upsert: true });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('style-images')
        .getPublicUrl(fileName);

      setLocalConfig({ ...localConfig, reference_image_url: publicUrl });
      toast.success('Đã tải lên ảnh tham chiếu');
    } catch (error) {
      console.error('Reference upload error:', error);
      toast.error('Không thể tải lên ảnh');
    } finally {
      setIsUploadingReference(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;
    setIsSaving(true);

    try {
      const { error } = await supabase
        .from('ai_assistant_config')
        .upsert({
          user_id: user.id,
          assistant_name: localConfig.assistant_name,
          personality: localConfig.personality,
          pronouns: localConfig.pronouns,
          custom_instructions: localConfig.custom_instructions || null,
          avatar_url: localConfig.avatar_url || null,
          reference_image_url: localConfig.reference_image_url || null,
          updated_at: new Date().toISOString()
        }, {
          onConflict: 'user_id'
        });

      if (error) throw error;

      onConfigChange(localConfig);
      toast.success('Đã lưu cấu hình');
      onOpenChange(false);
    } catch (error) {
      console.error('Save config error:', error);
      toast.error('Không thể lưu cấu hình');
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearHistory = async () => {
    if (!user) return;
    setIsClearing(true);

    try {
      const { error } = await supabase
        .from('ai_chat_history')
        .delete()
        .eq('user_id', user.id);

      if (error) throw error;

      toast.success('Đã xóa lịch sử chat');
      onOpenChange(false);
      window.location.reload();
    } catch (error) {
      console.error('Clear history error:', error);
      toast.error('Không thể xóa lịch sử');
    } finally {
      setIsClearing(false);
    }
  };

  const getInitials = (name: string) => {
    return name.slice(0, 2).toUpperCase();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Cấu hình Trợ lý AI</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Avatar section */}
          <div className="space-y-3">
            <Label>Avatar trợ lý</Label>
            <div className="flex items-center gap-4">
              <div className="relative">
                <Avatar className="h-16 w-16">
                  <AvatarImage src={localConfig.avatar_url} />
                  <AvatarFallback className="bg-primary/10 text-primary text-lg">
                    {getInitials(localConfig.assistant_name)}
                  </AvatarFallback>
                </Avatar>
                {localConfig.avatar_url && (
                  <button
                    onClick={() => setLocalConfig({ ...localConfig, avatar_url: undefined })}
                    className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
              <div className="flex-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  className="w-full"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Camera className="h-4 w-4 mr-2" />
                  )}
                  Tải lên ảnh
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
            </div>
            
            {/* Default avatars */}
            <div className="flex gap-2 flex-wrap">
              {defaultAvatars.map((url, idx) => (
                <button
                  key={idx}
                  onClick={() => setLocalConfig({ ...localConfig, avatar_url: url })}
                  className={`rounded-full p-0.5 transition-all ${
                    localConfig.avatar_url === url 
                      ? 'ring-2 ring-primary ring-offset-2' 
                      : 'hover:ring-2 hover:ring-muted-foreground hover:ring-offset-1'
                  }`}
                >
                  <Avatar className="h-8 w-8">
                    <AvatarImage src={url} />
                  </Avatar>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Tên trợ lý</Label>
            <Input
              id="name"
              value={localConfig.assistant_name}
              onChange={(e) =>
                setLocalConfig({ ...localConfig, assistant_name: e.target.value })
              }
              placeholder="VD: Pegasus, Luna, Max..."
            />
          </div>

          <div className="space-y-2">
            <Label>Tính cách</Label>
            <Select
              value={localConfig.personality}
              onValueChange={(value) =>
                setLocalConfig({ ...localConfig, personality: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {personalities.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Xưng hô</Label>
            <Select
              value={localConfig.pronouns}
              onValueChange={(value) =>
                setLocalConfig({ ...localConfig, pronouns: value })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {pronounOptions.map((p) => (
                  <SelectItem key={p.value} value={p.value}>
                    {p.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Reference image section */}
          <div className="space-y-3">
            <Label>Ảnh tham chiếu mặc định (tùy chọn)</Label>
            <p className="text-xs text-muted-foreground">
              Ảnh này sẽ được sử dụng làm tham chiếu khi tạo ảnh AI
            </p>
            <div className="flex items-start gap-4">
              {localConfig.reference_image_url ? (
                <div className="relative">
                  <img 
                    src={localConfig.reference_image_url} 
                    alt="Reference" 
                    className="h-20 w-20 object-cover rounded-lg border border-border"
                  />
                  <button
                    onClick={() => setLocalConfig({ ...localConfig, reference_image_url: undefined })}
                    className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <div className="h-20 w-20 border-2 border-dashed border-muted-foreground/30 rounded-lg flex items-center justify-center">
                  <ImagePlus className="h-6 w-6 text-muted-foreground/50" />
                </div>
              )}
              <div className="flex-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => referenceInputRef.current?.click()}
                  disabled={isUploadingReference}
                  className="w-full"
                >
                  {isUploadingReference ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <ImagePlus className="h-4 w-4 mr-2" />
                  )}
                  Tải lên ảnh tham chiếu
                </Button>
                <input
                  ref={referenceInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleReferenceUpload}
                  className="hidden"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="instructions">Chỉ dẫn đặc biệt (tùy chọn)</Label>
            <Textarea
              id="instructions"
              value={localConfig.custom_instructions || ''}
              onChange={(e) =>
                setLocalConfig({
                  ...localConfig,
                  custom_instructions: e.target.value,
                })
              }
              placeholder="VD: Luôn nhắc tôi uống nước, gợi ý style anime khi tạo ảnh..."
              rows={3}
            />
          </div>

          <div className="flex gap-2 pt-4">
            <Button
              variant="outline"
              onClick={handleClearHistory}
              disabled={isClearing}
              className="flex-1"
            >
              {isClearing ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Trash2 className="h-4 w-4 mr-2" />
              )}
              Xóa lịch sử
            </Button>
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="flex-1"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Lưu cấu hình
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
