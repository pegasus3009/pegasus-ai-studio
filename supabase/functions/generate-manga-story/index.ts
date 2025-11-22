import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface StoryPanel {
  prompt: string;
  dialogue: string[];
  characterFocus: string;
  emotion: string;
}

interface StoryPage {
  pageNumber: number;
  panels: StoryPanel[];
  nextPageSuggestion?: string;
  nextPageSuggestions?: string[];
  storyContext?: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { 
      storyPrompt, 
      characterDescriptions, 
      numberOfPanels, 
      pageNumber = 1,
      previousContext,
      language = 'vi'
    } = await req.json();

    if (!storyPrompt) {
      throw new Error('Story prompt is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    console.log(`Generating manga story page ${pageNumber} in ${language}...`);

    const systemMessage = language === 'vi'
      ? `Bạn là chuyên gia viết kịch bản manga/truyện tranh. Nhiệm vụ: tạo kịch bản chi tiết cho ${numberOfPanels} khung tranh manga.

QUY TẮC QUAN TRỌNG - ĐỌC KỸ:
- Mỗi khung tranh cần: mô tả hình ảnh chi tiết BẰNG TIẾNG VIỆT, lời thoại, nhân vật xuất hiện, cảm xúc
- ⚠️ **BẮT BUỘC TUYỆT ĐỐI: MỖI KHUNG PHẢI CÓ ÍT NHẤT 1 LỜI THOẠI TRONG MẢNG dialogue**
- ⚠️ **KHÔNG BAO GIỜ ĐỂ dialogue: [] - ĐIỀU NÀY LÀ SAI VÀ KHÔNG CHẤP NHẬN ĐƯỢC**
- ⚠️ **NẾU KHÔNG CÓ LỜI THOẠI, THÊM Ô SỰY NGHĨ HOẶC HIỆU ỨNG ÂM THANH**
- Đảm bảo tính liên tục giữa các khung
- Lời thoại ngắn gọn, phù hợp với bong bóng thoại
- Mô tả hình ảnh phải rõ ràng cho AI tạo ảnh, viết BẰNG TIẾNG VIỆT để dễ chỉnh sửa
- Giữ nhất quán về ngoại hình nhân vật
${characterDescriptions ? `\nNHÂN VẬT:\n${characterDescriptions}` : ''}
${previousContext ? `\nBỐI CẢNH TRƯỚC:\n${previousContext}` : ''}

TRẢ VỀ JSON với cấu trúc:
{
  "panels": [
    {
      "prompt": "Mô tả hình ảnh chi tiết BẰNG TIẾNG VIỆT cho AI tạo ảnh. VD: 'Cảnh cận mặt một cô gái trẻ với mái tóc dài đen, mắt to tròn sáng, nụ cười nhẹ, mặc áo sơ mi trắng, nền phòng học ngập nắng'",
      "dialogue": ["Lời thoại 1", "Lời thoại 2"],
      "characterFocus": "Tên nhân vật chính trong khung",
      "emotion": "Cảm xúc của nhân vật"
    }
  ],
  "nextPageSuggestions": [
    "Gợi ý 1: Diễn biến hành động/kịch tính",
    "Gợi ý 2: Diễn biến cảm xúc/nội tâm",
    "Gợi ý 3: Diễn biến bất ngờ/plot twist"
  ],
  "storyContext": "Tóm tắt ngắn gọn về tình tiết đã diễn ra"
}

⚠️ LƯU Ý CUỐI CÙNG: TUYỆT ĐỐI KHÔNG TẠO PANEL NÀO CÓ dialogue: []`
      : `You are a manga/comic script expert. Task: create detailed script for ${numberOfPanels} manga panels.

IMPORTANT RULES - READ CAREFULLY:
- Each panel needs: detailed image description IN ENGLISH, dialogue, characters appearing, emotions
- ⚠️ **ABSOLUTELY REQUIRED: EVERY PANEL MUST HAVE AT LEAST 1 DIALOGUE IN THE dialogue ARRAY**
- ⚠️ **NEVER LEAVE dialogue: [] EMPTY - THIS IS WRONG AND UNACCEPTABLE**
- ⚠️ **IF NO SPOKEN DIALOGUE, ADD THOUGHT BUBBLES OR SOUND EFFECTS**
- Ensure continuity between panels
- Keep dialogue short, suitable for speech bubbles
- Image descriptions must be clear and IN ENGLISH for AI image generation to make editing easier
- Maintain character appearance consistency
${characterDescriptions ? `\nCHARACTERS:\n${characterDescriptions}` : ''}
${previousContext ? `\nPREVIOUS CONTEXT:\n${previousContext}` : ''}

RETURN JSON with structure:
{
  "panels": [
    {
      "prompt": "Detailed image description IN ENGLISH for AI generation. Example: 'Close-up of a young girl with long black hair, large bright eyes, gentle smile, wearing white shirt, sunny classroom background'",
      "dialogue": ["Dialogue 1", "Dialogue 2"],
      "characterFocus": "Main character name in this panel",
      "emotion": "Character emotion"
    }
  ],
  "nextPageSuggestions": [
    "Suggestion 1: Action/dramatic development",
    "Suggestion 2: Emotional/internal development",
    "Suggestion 3: Surprising/plot twist development"
  ],
  "storyContext": "Brief summary of story so far"
}

⚠️ FINAL REMINDER: ABSOLUTELY NO PANELS WITH dialogue: []`;

    const userMessage = pageNumber === 1
      ? `${language === 'vi' ? 'Câu chuyện' : 'Story'}: ${storyPrompt}\n\n${language === 'vi' ? 'Tạo trang đầu tiên với' : 'Create first page with'} ${numberOfPanels} ${language === 'vi' ? 'khung tranh. Mỗi khung PHẢI CÓ lời thoại (dialogue)' : 'panels. Each panel MUST HAVE dialogue'}.`
      : `${language === 'vi' ? 'Tiếp tục câu chuyện' : 'Continue story'}: ${storyPrompt}\n\n${language === 'vi' ? 'Trang' : 'Page'} ${pageNumber} ${language === 'vi' ? 'với' : 'with'} ${numberOfPanels} ${language === 'vi' ? 'khung tranh. QUAN TRỌNG: Mỗi khung PHẢI CÓ lời thoại (dialogue array) như các trang trước' : 'panels. IMPORTANT: Each panel MUST HAVE dialogue array like previous pages'}.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: userMessage }
        ],
        response_format: { type: "json_object" }
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: language === 'vi' ? 'Vượt giới hạn. Vui lòng thử lại sau.' : 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: language === 'vi' ? 'Cần nạp thêm credits.' : 'Payment required. Please add credits.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI story generation failed: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content?.trim();

    if (!content) {
      throw new Error('No story generated');
    }

    let storyData;
    try {
      storyData = JSON.parse(content);
    } catch (e) {
      console.error('Failed to parse JSON:', content);
      throw new Error('Invalid story format generated');
    }

    // ⚠️ VALIDATION: Check that every panel has dialogue
    if (storyData.panels && Array.isArray(storyData.panels)) {
      for (let i = 0; i < storyData.panels.length; i++) {
        const panel = storyData.panels[i];
        if (!panel.dialogue || !Array.isArray(panel.dialogue) || panel.dialogue.length === 0) {
          console.error(`Panel ${i + 1} missing dialogue:`, panel);
          throw new Error(
            language === 'vi'
              ? `Lỗi: Khung ${i + 1} thiếu lời thoại. Mỗi khung bắt buộc phải có ít nhất 1 lời thoại.`
              : `Error: Panel ${i + 1} is missing dialogue. Every panel must have at least 1 dialogue.`
          );
        }
      }
    }

    const storyPage: StoryPage = {
      pageNumber,
      panels: storyData.panels || [],
      nextPageSuggestions: storyData.nextPageSuggestions || (storyData.nextPageSuggestion ? [storyData.nextPageSuggestion] : []),
      nextPageSuggestion: storyData.nextPageSuggestion, // Keep for backward compatibility
      storyContext: storyData.storyContext
    };

    console.log(`Generated manga story page ${pageNumber} successfully`);

    return new Response(
      JSON.stringify(storyPage),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in generate-manga-story:', error);
    return new Response(
      JSON.stringify({
        error: error.message,
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});
