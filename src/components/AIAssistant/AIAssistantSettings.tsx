import React, { useState } from 'react';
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
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Loader2, Trash2 } from 'lucide-react';

interface AssistantConfig {
  assistant_name: string;
  personality: string;
  pronouns: string;
  custom_instructions?: string;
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

  React.useEffect(() => {
    setLocalConfig(config);
  }, [config]);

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
      // Trigger reload
      window.location.reload();
    } catch (error) {
      console.error('Clear history error:', error);
      toast.error('Không thể xóa lịch sử');
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Cấu hình Trợ lý AI</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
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
