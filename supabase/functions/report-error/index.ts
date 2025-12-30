import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      errorType,
      errorMessage,
      errorCode,
      featureName,
      additionalDetails,
      language,
      userAgent,
      pageUrl,
    } = await req.json();

    console.log('Received error report:', { errorType, featureName, errorCode });

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Try to get user info if authenticated
    let userId = null;
    let userEmail = null;
    const authHeader = req.headers.get('Authorization');
    if (authHeader) {
      const supabaseUser = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_ANON_KEY') ?? '',
        { global: { headers: { Authorization: authHeader } } }
      );
      
      const { data: { user } } = await supabaseUser.auth.getUser();
      if (user) {
        userId = user.id;
        userEmail = user.email;
      }
    }

    // Log to feature_activity_logs
    const logData = {
      feature_name: featureName,
      action: 'user_error_report',
      status: 'error',
      error_type: errorType,
      error_message: `[User Report] ${errorMessage}`,
      error_suggestion: additionalDetails || null,
      user_id: userId,
      metadata: {
        error_code: errorCode,
        language,
        user_agent: userAgent,
        page_url: pageUrl,
        user_email: userEmail,
        reported_at: new Date().toISOString(),
      },
    };

    const { error: logError } = await supabase
      .from('feature_activity_logs')
      .insert(logData);

    if (logError) {
      console.error('Failed to log error report:', logError);
    }

    // Notify admins via notifications table
    const { data: admins, error: adminError } = await supabase
      .from('profiles')
      .select('id')
      .limit(10);

    if (!adminError && admins) {
      // Get admin user IDs (users who have admin access)
      const { data: adminUsers } = await supabase.rpc('get_admin_user_ids');
      
      if (adminUsers && adminUsers.length > 0) {
        const notifications = adminUsers.map((adminId: string) => ({
          user_id: adminId,
          type: 'system',
          title: language === 'vi' 
            ? `🚨 Báo cáo lỗi: ${featureName}` 
            : `🚨 Error Report: ${featureName}`,
          message: language === 'vi'
            ? `Người dùng ${userEmail || 'ẩn danh'} báo cáo lỗi ${errorType} tại tính năng ${featureName}. Mã lỗi: ${errorCode || 'N/A'}. Chi tiết: ${additionalDetails || errorMessage}`
            : `User ${userEmail || 'anonymous'} reported ${errorType} error in ${featureName}. Code: ${errorCode || 'N/A'}. Details: ${additionalDetails || errorMessage}`,
          reference_type: 'error_report',
          reference_id: userId || 'anonymous',
        }));

        const { error: notifyError } = await supabase
          .from('notifications')
          .insert(notifications);

        if (notifyError) {
          console.error('Failed to send admin notifications:', notifyError);
        } else {
          console.log(`Sent notifications to ${adminUsers.length} admins`);
        }
      }
    }

    console.log('Error report processed successfully');

    return new Response(
      JSON.stringify({
        success: true,
        message: language === 'vi' 
          ? 'Đã gửi báo cáo lỗi thành công' 
          : 'Error report sent successfully',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error processing error report:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
