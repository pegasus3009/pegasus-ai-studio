import { supabase } from "@/integrations/supabase/client";

interface ErrorLogData {
  error_message: string;
  error_stack?: string;
  page_url: string;
  page_route?: string;
  user_agent?: string;
}

export const logError = async (error: Error, additionalInfo?: Partial<ErrorLogData>) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    
    const errorData: ErrorLogData = {
      error_message: error.message || 'Unknown error',
      error_stack: error.stack,
      page_url: window.location.href,
      page_route: window.location.pathname,
      user_agent: navigator.userAgent,
      ...additionalInfo
    };

    const { error: logError } = await supabase
      .from('error_logs')
      .insert({
        user_id: user?.id || null,
        ...errorData
      });

    if (logError) {
      console.error('Failed to log error:', logError);
    }
  } catch (e) {
    console.error('Error logger failed:', e);
  }
};
