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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Check if user is admin
    const { data: { user }, error: userError } = await supabase.auth.getUser(authHeader.replace('Bearer ', ''));
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: roles } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (!roles) {
      return new Response(
        JSON.stringify({ error: 'Admin access required' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'LOVABLE_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch all creative styles
    const { data: styles, error: fetchError } = await supabase
      .from('creative_styles')
      .select('id, name, prompt, description, is_approved')
      .eq('is_approved', true)
      .order('created_at', { ascending: false });

    if (fetchError) {
      console.error('Error fetching styles:', fetchError);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch styles' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`📋 Found ${styles?.length || 0} approved styles to process`);

    const results = {
      total: styles?.length || 0,
      processed: 0,
      updated: 0,
      skipped: 0,
      errors: 0,
      details: [] as any[]
    };

    // Process each style
    for (const style of styles || []) {
      try {
        console.log(`\n🔄 Processing style: ${style.name} (${style.id})`);
        console.log(`📝 Original prompt (${style.prompt.length} chars):`);
        console.log(style.prompt.substring(0, 200) + '...');

        // Check if prompt contains character-specific descriptions
        const hasCharacterDesc = /\b(người|nam|nữ|đàn ông|phụ nữ|cô gái|chàng trai|tóc|mặc|đang|wearing|hair|man|woman|girl|boy|he|she)\b/i.test(style.prompt);
        
        if (!hasCharacterDesc) {
          console.log('✅ Prompt already style-focused, skipping');
          results.skipped++;
          results.details.push({
            id: style.id,
            name: style.name,
            status: 'skipped',
            reason: 'Already style-focused'
          });
          continue;
        }

        // Use AI to convert prompt from character description to style description
        const conversionPrompt = `You are a creative style expert. Convert the following image prompt from a CHARACTER-SPECIFIC description to a GENERAL STYLE description.

IMPORTANT RULES:
1. REMOVE all specific character details (gender, hair color, clothing items, poses, facial features)
2. KEEP and ENHANCE the artistic style, mood, lighting, colors, atmosphere, composition
3. Focus on what makes this aesthetic unique: lighting techniques, color palettes, mood, artistic influences
4. Write in Vietnamese, natural and flowing
5. Length: 300-600 words
6. Format: Describe the STYLE that can be applied to ANY person's photo

ORIGINAL PROMPT (character-focused):
"""
${style.prompt}
"""

OUTPUT FORMAT (respond with ONLY the new style-focused prompt, no extra text):
PHONG CÁCH: [General style description]

KHÔNG GIAN & BỐI CẢNH: [Setting and environment details]

ÁNH SÁNG: [Lighting techniques and quality]

MÀU SẮC & TONE: [Color palette and grading]

MOOD & CẢM XÚC: [Emotional atmosphere]

KỸ THUẬT: [Technical aspects and artistic influences]

Now write the new style-focused prompt:`;

        const aiResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${LOVABLE_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'google/gemini-2.5-flash',
            messages: [{
              role: 'user',
              content: conversionPrompt
            }],
            temperature: 0.7
          })
        });

        if (!aiResponse.ok) {
          throw new Error(`AI API error: ${aiResponse.status}`);
        }

        const aiData = await aiResponse.json();
        const newPrompt = aiData.choices?.[0]?.message?.content?.trim() || '';

        if (!newPrompt || newPrompt.length < 100) {
          throw new Error('AI returned invalid prompt');
        }

        console.log(`✅ New prompt generated (${newPrompt.length} chars):`);
        console.log(newPrompt.substring(0, 200) + '...');

        // Update the style in database
        const { error: updateError } = await supabase
          .from('creative_styles')
          .update({ 
            prompt: newPrompt,
            updated_at: new Date().toISOString()
          })
          .eq('id', style.id);

        if (updateError) {
          throw updateError;
        }

        results.processed++;
        results.updated++;
        results.details.push({
          id: style.id,
          name: style.name,
          status: 'updated',
          oldLength: style.prompt.length,
          newLength: newPrompt.length,
          preview: newPrompt.substring(0, 150) + '...'
        });

        console.log(`✅ Updated style: ${style.name}`);

        // Add small delay to avoid rate limits
        await new Promise(resolve => setTimeout(resolve, 1000));

      } catch (error: any) {
        console.error(`❌ Error processing ${style.name}:`, error);
        results.errors++;
        results.details.push({
          id: style.id,
          name: style.name,
          status: 'error',
          error: error.message
        });
      }
    }

    console.log('\n📊 Processing complete:', results);

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${results.total} styles: ${results.updated} updated, ${results.skipped} skipped, ${results.errors} errors`,
        results
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );

  } catch (error: any) {
    console.error('Function error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});