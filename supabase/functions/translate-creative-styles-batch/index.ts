import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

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
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check if user is admin
    const { data: roles, error: roleError } = await supabaseClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (roleError || !roles) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { styleIds } = await req.json();

    if (!styleIds || !Array.isArray(styleIds) || styleIds.length === 0) {
      return new Response(
        JSON.stringify({ error: 'styleIds array is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const results = [];
    let succeeded = 0;
    let failed = 0;

    for (const styleId of styleIds) {
      try {
        // Get the creative style
        const { data: style, error: styleError } = await supabaseClient
          .from('creative_styles')
          .select('id, name, description, prompt, tags')
          .eq('id', styleId)
          .single();

        if (styleError || !style) {
          results.push({ styleId, success: false, error: 'Style not found' });
          failed++;
          continue;
        }

        // Detect source language
        const hasVietnamese = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i.test(
          (style.name || '') + (style.description || '') + (style.prompt || '')
        );
        const sourceLang = hasVietnamese ? 'vi' : 'en';
        const targetLang = hasVietnamese ? 'en' : 'vi';

        const fieldsToTranslate: Record<string, string> = {};

        // Translate name
        if (style.name) {
          fieldsToTranslate.name = await translateText(style.name, sourceLang, targetLang);
        }

        // Translate description
        if (style.description) {
          fieldsToTranslate.description = await translateText(style.description, sourceLang, targetLang);
        }

        // Translate prompt
        if (style.prompt) {
          fieldsToTranslate.prompt = await translateText(style.prompt, sourceLang, targetLang);
        }

        // Translate tags (join and split for efficiency)
        if (style.tags && Array.isArray(style.tags) && style.tags.length > 0) {
          const tagsText = style.tags.join(', ');
          const translatedTagsText = await translateText(tagsText, sourceLang, targetLang);
          fieldsToTranslate.tags = translatedTagsText;
        }

        // Save translations
        for (const [fieldName, translatedValue] of Object.entries(fieldsToTranslate)) {
          // Delete existing translation for this field
          await supabaseClient
            .from('dynamic_content_translations')
            .delete()
            .eq('content_type', 'creative_style')
            .eq('content_id', styleId)
            .eq('field_name', fieldName)
            .eq('language', targetLang);

          // Insert new translation
          const { error: insertError } = await supabaseClient
            .from('dynamic_content_translations')
            .insert({
              content_type: 'creative_style',
              content_id: styleId,
              field_name: fieldName,
              language: targetLang,
              translated_value: translatedValue,
            });

          if (insertError) {
            console.error(`Error inserting translation for ${fieldName}:`, insertError);
          }
        }

        results.push({ styleId, success: true, fieldsTranslated: Object.keys(fieldsToTranslate).length });
        succeeded++;
      } catch (error) {
        console.error(`Error translating style ${styleId}:`, error);
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        results.push({ styleId, success: false, error: errorMessage });
        failed++;
      }
    }

    return new Response(
      JSON.stringify({
        summary: {
          total: styleIds.length,
          succeeded,
          failed,
        },
        results,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

async function translateText(text: string, sourceLang: string, targetLang: string): Promise<string> {
  try {
    const response = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + sourceLang + '&tl=' + targetLang + '&dt=t&q=' + encodeURIComponent(text));
    const data = await response.json();
    return data[0].map((item: any) => item[0]).join('');
  } catch (error) {
    console.error('Translation error:', error);
    return text;
  }
}
