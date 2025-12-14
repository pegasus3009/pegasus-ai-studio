-- Create table for AI assistant configuration
CREATE TABLE public.ai_assistant_config (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  assistant_name TEXT NOT NULL DEFAULT 'Pegasus',
  personality TEXT DEFAULT 'friendly',
  pronouns TEXT DEFAULT 'tôi/bạn',
  custom_instructions TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

-- Create table for tracking user feature usage
CREATE TABLE public.user_feature_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  feature_name TEXT NOT NULL,
  usage_count INTEGER NOT NULL DEFAULT 1,
  last_used_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create table for chat history
CREATE TABLE public.ai_chat_history (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ai_assistant_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_feature_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;

-- RLS policies for ai_assistant_config
CREATE POLICY "Users can view their own config" ON public.ai_assistant_config
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own config" ON public.ai_assistant_config
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own config" ON public.ai_assistant_config
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS policies for user_feature_usage
CREATE POLICY "Users can view their own usage" ON public.user_feature_usage
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own usage" ON public.user_feature_usage
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own usage" ON public.user_feature_usage
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS policies for ai_chat_history
CREATE POLICY "Users can view their own chat" ON public.ai_chat_history
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own chat" ON public.ai_chat_history
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own chat" ON public.ai_chat_history
  FOR DELETE USING (auth.uid() = user_id);

-- Create index for better performance
CREATE INDEX idx_user_feature_usage_user ON public.user_feature_usage(user_id);
CREATE INDEX idx_user_feature_usage_feature ON public.user_feature_usage(feature_name);
CREATE INDEX idx_ai_chat_history_user ON public.ai_chat_history(user_id);

-- Update timestamp trigger
CREATE TRIGGER update_ai_assistant_config_updated_at
  BEFORE UPDATE ON public.ai_assistant_config
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();