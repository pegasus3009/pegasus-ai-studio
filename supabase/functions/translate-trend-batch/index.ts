import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.7.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Get the authorization header
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      throw new Error('No authorization header');
    }

    // Extract the JWT token
    const token = authHeader.replace('Bearer ', '');

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: `Bearer ${token}` },
        },
      }
    );

    // Verify user authentication by passing the token explicitly
    const { data: { user }, error: userError } = await supabaseClient.auth.getUser(token);
    
    if (userError || !user) {
      console.error('Auth error:', userError);
      throw new Error('Unauthorized');
    }

    // Verify admin access
    const { data: roles, error: roleError } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (roleError || !roles) {
      console.error('Role check error:', roleError);
      throw new Error('Admin access required');
    }

    const { trendIds } = await req.json();

    if (!Array.isArray(trendIds) || trendIds.length === 0) {
      throw new Error('Invalid trend IDs');
    }

    console.log(`Starting batch translation for ${trendIds.length} trends`);

    const results = [];
    
    for (const trendId of trendIds) {
      try {
        // Fetch trend data
        const { data: trend, error: trendError } = await supabaseClient
          .from('trend_templates')
          .select('id, title, description')
          .eq('id', trendId)
          .single();

        if (trendError || !trend) {
          console.error(`Error fetching trend ${trendId}:`, trendError);
          results.push({
            trendId,
            success: false,
            error: 'Trend not found'
          });
          continue;
        }

        // Detect language (Vietnamese has special characters)
        const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
          trend.title + trend.description
        );
        
        const sourceLanguage = hasVietnamese ? 'vi' : 'en';
        const targetLanguage = hasVietnamese ? 'en' : 'vi';

        console.log(`Translating trend ${trendId} from ${sourceLanguage} to ${targetLanguage}`);

        // Translate title
        const { data: titleTranslation } = await supabaseClient.functions.invoke('translate-content', {
          body: {
            text: trend.title,
            sourceLang: sourceLanguage,
            targetLang: targetLanguage,
            provider: 'google'
          }
        });

        // Translate description
        const { data: descTranslation } = await supabaseClient.functions.invoke('translate-content', {
          body: {
            text: trend.description,
            sourceLang: sourceLanguage,
            targetLang: targetLanguage,
            provider: 'google'
          }
        });

        if (!titleTranslation?.translatedText || !descTranslation?.translatedText) {
          throw new Error('Translation failed');
        }

        // Check if translations already exist
        const { data: existingTranslations } = await supabaseClient
          .from('dynamic_content_translations')
          .select('field_name')
          .eq('content_type', 'trend_template')
          .eq('content_id', trendId)
          .eq('language', targetLanguage);

        const existingFields = new Set(existingTranslations?.map(t => t.field_name) || []);

        // Insert or update translations
        const translations = [];
        
        if (!existingFields.has('title')) {
          translations.push({
            content_type: 'trend_template',
            content_id: trendId,
            field_name: 'title',
            language: targetLanguage,
            translated_value: titleTranslation.translatedText
          });
        }

        if (!existingFields.has('description')) {
          translations.push({
            content_type: 'trend_template',
            content_id: trendId,
            field_name: 'description',
            language: targetLanguage,
            translated_value: descTranslation.translatedText
          });
        }

        if (translations.length > 0) {
          const { error: insertError } = await supabaseClient
            .from('dynamic_content_translations')
            .insert(translations);

          if (insertError) {
            console.error(`Error inserting translations for ${trendId}:`, insertError);
            throw insertError;
          }
        }

        results.push({
          trendId,
          success: true,
          sourceLanguage,
          targetLanguage,
          translationsAdded: translations.length
        });

        console.log(`Successfully translated trend ${trendId}`);

      } catch (error) {
        console.error(`Error translating trend ${trendId}:`, error);
        results.push({
          trendId,
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error'
        });
      }
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    console.log(`Batch translation complete: ${successCount} succeeded, ${failCount} failed`);

    return new Response(
      JSON.stringify({
        success: true,
        results,
        summary: {
          total: trendIds.length,
          succeeded: successCount,
          failed: failCount
        }
      }),
      { 
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );

  } catch (error) {
    console.error('Batch translation error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json' 
        } 
      }
    );
  }
});
