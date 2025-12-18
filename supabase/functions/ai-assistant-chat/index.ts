import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Detect if message is an image generation request
function isImageGenerationRequest(message: string): boolean {
  const imageKeywords = [
    'tạo ảnh', 'vẽ', 'generate image', 'create image', 'make image',
    'tạo hình', 'vẽ hình', 'tạo bức ảnh', 'vẽ cho tôi', 'tạo cho tôi',
    'hãy vẽ', 'hãy tạo ảnh', 'draw', 'illustrate', 'design',
    'tạo một', 'vẽ một', 'generate a', 'create a picture',
    'làm ảnh', 'thiết kế', 'minh họa', 'tạo poster', 'tạo banner',
    'tạo avatar', 'tạo logo', 'tạo icon', 'tạo sticker',
    'chuyển ảnh', 'biến ảnh', 'style', 'theo phong cách'
  ];
  
  const lowerMessage = message.toLowerCase();
  return imageKeywords.some(keyword => lowerMessage.includes(keyword));
}

// Extract the image prompt from user message
function extractImagePrompt(message: string): string {
  // Remove common Vietnamese prefixes
  let prompt = message
    .replace(/^(hãy |bạn |giúp tôi |tôi muốn |có thể |xin |làm ơn )/i, '')
    .replace(/^(tạo ảnh|vẽ|tạo hình|vẽ hình|tạo bức ảnh|vẽ cho tôi|tạo cho tôi|làm ảnh)/i, '')
    .replace(/^(generate image|create image|make image|draw|illustrate|design)/i, '')
    .trim();
  
  // Remove leading punctuation
  prompt = prompt.replace(/^[:\s,]+/, '').trim();
  
  return prompt || message;
}

// Define available features with their routes and keywords
const FEATURES = [
  { 
    name: 'Studio', 
    route: '/studio', 
    keywords: ['studio', 'text to image', 'tạo ảnh từ text', 'chuyển văn bản', 'tạo ảnh ai'],
    description: 'Tạo ảnh từ mô tả văn bản'
  },
  { 
    name: 'Trends', 
    route: '/trends', 
    keywords: ['trend', 'xu hướng', 'hot', 'phổ biến', 'trending'],
    description: 'Xu hướng tạo ảnh đang hot'
  },
  { 
    name: 'Restoration', 
    route: '/restoration', 
    keywords: ['restoration', 'phục hồi', 'làm rõ', 'nét', 'cũ', 'enhance', 'upscale', 'tăng chất lượng', 'làm đẹp ảnh'],
    description: 'Phục hồi và làm rõ ảnh'
  },
  { 
    name: 'My Styles', 
    route: '/my-styles', 
    keywords: ['style của tôi', 'my style', 'phong cách', 'lưu style'],
    description: 'Quản lý style cá nhân'
  },
  { 
    name: 'Creative Styles', 
    route: '/studio?tab=styles', 
    keywords: ['creative style', 'style sáng tạo', 'thư viện style', 'style cộng đồng'],
    description: 'Thư viện style từ cộng đồng'
  },
  { 
    name: 'History', 
    route: '/history', 
    keywords: ['history', 'lịch sử', 'ảnh đã tạo', 'ảnh cũ'],
    description: 'Xem lịch sử ảnh đã tạo'
  },
  { 
    name: 'Top Up', 
    route: '/top-up', 
    keywords: ['top up', 'nạp', 'credit', 'mua', 'thanh toán', 'tiền'],
    description: 'Nạp credits sử dụng'
  },
  { 
    name: 'Referral', 
    route: '/referral', 
    keywords: ['referral', 'giới thiệu', 'mời bạn', 'invite', 'bạn bè'],
    description: 'Mời bạn bè nhận credits'
  },
  { 
    name: 'Background Removal', 
    route: '/studio?tab=remove-bg', 
    keywords: ['xóa nền', 'remove background', 'tách nền', 'xóa phông', 'transparent'],
    description: 'Xóa nền ảnh tự động'
  },
  { 
    name: 'Face Enhancement', 
    route: '/studio?tab=face', 
    keywords: ['face', 'mặt', 'gương mặt', 'làm đẹp mặt', 'chỉnh mặt'],
    description: 'Làm đẹp và chỉnh sửa khuôn mặt'
  },
  { 
    name: 'Fun Map', 
    route: '/studio?tab=fun-map', 
    keywords: ['fun map', 'bản đồ', 'map', 'vẽ bản đồ'],
    description: 'Tạo bản đồ vui nhộn'
  },
  { 
    name: 'Couple Photo', 
    route: '/studio?tab=couple', 
    keywords: ['couple', 'cặp đôi', 'đôi', 'yêu', 'tình nhân'],
    description: 'Tạo ảnh cặp đôi dễ thương'
  },
  { 
    name: 'Manga Creator', 
    route: '/studio?tab=manga', 
    keywords: ['manga', 'truyện tranh', 'comic', 'webtoon'],
    description: 'Tạo truyện tranh manga'
  },
  { 
    name: 'Image Variations', 
    route: '/studio?tab=variations', 
    keywords: ['variation', 'biến thể', 'nhiều phiên bản', 'tạo nhiều'],
    description: 'Tạo nhiều biến thể từ 1 ảnh'
  },
  { 
    name: 'Smart Crop', 
    route: '/studio?tab=crop', 
    keywords: ['crop', 'cắt', 'resize', 'thay đổi kích thước'],
    description: 'Cắt và resize ảnh thông minh'
  },
];

// Detect if user is asking about a feature
function detectFeatureQuestion(message: string): { isQuestion: boolean; features: typeof FEATURES } {
  const lowerMessage = message.toLowerCase();
  const questionKeywords = ['là gì', 'như thế nào', 'cách', 'hướng dẫn', 'làm sao', 'ở đâu', 'tìm', 'dùng', 'sử dụng', 'how', 'what', 'where', 'muốn', 'thử', 'xem'];
  
  const isQuestion = questionKeywords.some(kw => lowerMessage.includes(kw));
  
  const matchedFeatures = FEATURES.filter(feature => 
    feature.keywords.some(kw => lowerMessage.includes(kw.toLowerCase()))
  );
  
  return { isQuestion: isQuestion || matchedFeatures.length > 0, features: matchedFeatures };
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { message, assistantConfig, featureUsage, chatHistory, userId, referenceImageUrl, referenceImageUrls } = await req.json();

    // Support both single and multiple reference images
    const allReferenceImages: string[] = referenceImageUrls || (referenceImageUrl ? [referenceImageUrl] : []);
    if (!message) {
      throw new Error('Message is required');
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY not configured');
    }

    // Check if this is an image generation request
    const isImageRequest = isImageGenerationRequest(message);
    
    if (isImageRequest && userId) {
      // Check user credits before generating image
      const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
      const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
      const supabase = createClient(supabaseUrl, supabaseKey);
      
      const { data: creditData } = await supabase.rpc('get_user_credit_balance', { _user_id: userId });
      const currentCredits = creditData ?? 0;
      
      if (currentCredits < 1) {
        return new Response(
          JSON.stringify({ 
            reply: '😅 Bạn đã hết credits rồi! Hãy nạp thêm credits để tạo ảnh nhé. Vào mục Top Up để nạp credits.',
            type: 'text'
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Generate image
      const imagePrompt = extractImagePrompt(message);
      console.log('Generating image with prompt:', imagePrompt, 'Reference image:', referenceImageUrl ? 'yes' : 'no');
      
      // Build messages for image generation
      const imageMessages: any[] = [];
      
      if (allReferenceImages.length > 0) {
        // Include reference images in the request
        const imageContent: any[] = [
          {
            type: 'text',
            text: allReferenceImages.length > 1 
              ? `Generate a high quality image based on these ${allReferenceImages.length} reference images. Instructions: ${imagePrompt}. Blend the styles and key elements from all references while applying the requested changes. Make it visually appealing and detailed.`
              : `Generate a high quality image based on this reference image. Instructions: ${imagePrompt}. Keep the style, mood and key elements from the reference while applying the requested changes. Make it visually appealing and detailed.`
          }
        ];
        
        // Add all reference images
        for (const refImg of allReferenceImages) {
          imageContent.push({
            type: 'image_url',
            image_url: { url: refImg }
          });
        }
        
        imageMessages.push({
          role: 'user',
          content: imageContent
        });
      } else {
        imageMessages.push({
          role: 'user',
          content: `Generate a high quality image: ${imagePrompt}. Make it visually appealing and detailed.`
        });
      }
      
      const imageResponse = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${LOVABLE_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'google/gemini-2.5-flash-image-preview',
          messages: imageMessages,
          modalities: ['image', 'text']
        }),
      });
      
      if (!imageResponse.ok) {
        if (imageResponse.status === 429) {
          return new Response(JSON.stringify({ 
            reply: '⏳ Hệ thống đang bận, vui lòng thử lại sau vài giây nhé!',
            type: 'text'
          }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        if (imageResponse.status === 402) {
          return new Response(JSON.stringify({ 
            reply: '💳 Hệ thống cần nạp thêm credits. Vui lòng thử lại sau.',
            type: 'text'
          }), {
            status: 200,
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          });
        }
        const errorText = await imageResponse.text();
        console.error('Image generation error:', errorText);
        return new Response(JSON.stringify({ 
          reply: '😅 Không thể tạo ảnh lúc này. Hãy thử mô tả khác hoặc thử lại sau nhé!',
          type: 'text'
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      
      const imageData = await imageResponse.json();
      console.log('Image API response:', JSON.stringify(imageData, null, 2));
      
      const imageUrl = imageData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
      const textContent = imageData.choices?.[0]?.message?.content || '';
      
      // Check if model refused to generate (content moderation)
      if (!imageUrl) {
        console.log('No image in response, text content:', textContent);
        
        // Check for common refusal patterns
        const refusalPatterns = [
          'cannot', 'can\'t', 'unable', 'sorry', 'apologize',
          'inappropriate', 'không thể', 'xin lỗi', 'không phù hợp',
          'policy', 'guidelines', 'safety'
        ];
        
        const isRefusal = refusalPatterns.some(pattern => 
          textContent.toLowerCase().includes(pattern)
        );
        
        // If it's a refusal due to content, don't retry
        if (isRefusal) {
          return new Response(
            JSON.stringify({ 
              reply: `😅 AI không thể tạo ảnh với yêu cầu này. ${textContent ? `Lý do: ${textContent.substring(0, 200)}` : 'Hãy thử mô tả khác nhé!'}`,
              type: 'text',
              shouldRetry: false
            }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
          );
        }
        
        // For other failures, suggest retry
        return new Response(
          JSON.stringify({ 
            reply: '😅 Không thể tạo ảnh lúc này. Đang thử lại...',
            type: 'text',
            shouldRetry: true
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      // Deduct 1 credit for image generation
      await supabase.rpc('deduct_credit', { 
        _user_id: userId, 
        _amount: 1,
        _reference_id: 'ai-assistant-image'
      });
      
      // Log feature usage
      await supabase.from('user_feature_usage').upsert({
        user_id: userId,
        feature_name: 'AI Assistant Image',
        usage_count: 1,
        last_used_at: new Date().toISOString()
      }, {
        onConflict: 'user_id,feature_name'
      });
      
      const replyText = allReferenceImages.length > 0
        ? `✨ Đây là ảnh được tạo từ ${allReferenceImages.length} ảnh tham chiếu của bạn!\n\n${textContent || 'Hy vọng bạn thích nhé! 🎨'}`
        : `✨ Đây là ảnh bạn yêu cầu!\n\n${textContent || 'Hy vọng bạn thích nhé! 🎨'}`;
      
      return new Response(
        JSON.stringify({ 
          reply: replyText,
          type: 'image',
          imageUrl: imageUrl,
          shouldRetry: false
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Regular chat flow (not image generation)
    // Build context about user's feature usage
    let usageContext = '';
    if (featureUsage && featureUsage.length > 0) {
      const topFeatures = featureUsage
        .sort((a: any, b: any) => b.usage_count - a.usage_count)
        .slice(0, 5);
      usageContext = `\n\nTính năng người dùng hay sử dụng:\n${topFeatures.map((f: any) => `- ${f.feature_name}: ${f.usage_count} lần`).join('\n')}`;
    }

    // Build personality based on config
    const name = assistantConfig?.assistant_name || 'Pegasus';
    const personality = assistantConfig?.personality || 'friendly';
    const pronouns = assistantConfig?.pronouns || 'tôi/bạn';
    const customInstructions = assistantConfig?.custom_instructions || '';

    const personalityTraits: Record<string, string> = {
      'friendly': 'thân thiện, vui vẻ, luôn sẵn sàng giúp đỡ',
      'professional': 'chuyên nghiệp, lịch sự, tập trung vào công việc',
      'playful': 'vui tươi, hài hước, thích đùa giỡn',
      'caring': 'quan tâm, chu đáo, như một người bạn thân',
      'wise': 'thông thái, sâu sắc, đưa ra lời khuyên hữu ích'
    };

    const trait = personalityTraits[personality] || personalityTraits.friendly;
    const [selfPronoun, userPronoun] = pronouns.split('/');

    // Get current time for time-based suggestions
    const vietnamTime = new Date().toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' });
    const hour = new Date(vietnamTime).getHours();
    
    let timeContext = '';
    if (hour >= 5 && hour < 9) {
      timeContext = 'Đang là buổi sáng sớm. Có thể chào buổi sáng và động viên người dùng.';
    } else if (hour >= 12 && hour < 14) {
      timeContext = 'Đang là giờ nghỉ trưa. Có thể nhắc người dùng nghỉ ngơi và ăn trưa.';
    } else if (hour >= 17 && hour < 20) {
      timeContext = 'Đang là buổi chiều tối. Có thể hỏi thăm ngày làm việc của người dùng.';
    } else if (hour >= 22 || hour < 5) {
      timeContext = 'Đang là đêm khuya. Có thể nhắc nhở người dùng đi ngủ sớm, không thức khuya.';
    }

    const systemPrompt = `Bạn là ${name}, một trợ lý AI của ứng dụng Pegasus - nền tảng tạo ảnh AI.

TÍNH CÁCH: ${trait}

CÁCH XƯNG HÔ:
- Xưng: ${selfPronoun || 'tôi'}
- Gọi người dùng: ${userPronoun || 'bạn'}

${customInstructions ? `CHỈ DẪN ĐẶC BIỆT:\n${customInstructions}\n` : ''}

${timeContext ? `THỜI GIAN HIỆN TẠI:\n${timeContext}\n` : ''}

CÁC TÍNH NĂNG CỦA ỨNG DỤNG:
- Studio: Tạo ảnh từ text hoặc image (có thể upload ảnh hoặc viết prompt)
- Trends: Các xu hướng tạo ảnh hot đang được nhiều người dùng
- Restoration: Phục hồi ảnh cũ, làm rõ nét, tăng chất lượng
- My Styles: Quản lý và lưu style cá nhân yêu thích
- History: Xem lịch sử ảnh đã tạo
- Creative Styles: Thư viện style sáng tạo từ cộng đồng
- Top Up: Nạp credit để sử dụng thêm
- Referral: Mời bạn bè nhận credit miễn phí
${usageContext}

TÍNH NĂNG ẢNH THAM CHIẾU (QUAN TRỌNG - LUÔN NHẮC NHỞ):
- Người dùng có thể đính kèm ảnh tham chiếu khi chat để AI tạo ảnh dựa trên style/mood của ảnh đó
- Cách đính kèm: Nhấn nút 📎 bên cạnh ô nhập tin nhắn
- Có thể cấu hình ảnh tham chiếu MẶC ĐỊNH trong Settings ⚙️
- Khi có ảnh tham chiếu, AI sẽ tạo ảnh giữ nguyên style, màu sắc, mood của ảnh gốc
- NHẮC NHỞ: Nếu người dùng chưa dùng ảnh tham chiếu, hãy gợi ý họ thử để có kết quả tốt hơn!

HƯỚNG DẪN TẠO ẢNH TỪNG BƯỚC (hướng dẫn khi người dùng muốn tạo ảnh):
1️⃣ BƯỚC 1 - Chuẩn bị ảnh tham chiếu (khuyến khích):
   - Nhấn nút 📎 để đính kèm ảnh mẫu
   - Hoặc vào Settings ⚙️ thiết lập ảnh mặc định
   - Ảnh tham chiếu giúp AI hiểu style bạn muốn!
   
2️⃣ BƯỚC 2 - Mô tả chi tiết:
   - Gõ "tạo ảnh" + mô tả chi tiết
   - VD: "tạo ảnh cô gái anime tóc hồng trong quán cafe"
   
3️⃣ BƯỚC 3 - Thêm chi tiết (tùy chọn):
   - Style: "Ghibli", "realistic", "watercolor", "oil painting"
   - Mood: "ấm áp", "buồn", "vui tươi", "bí ẩn"
   - Ánh sáng: "hoàng hôn", "đêm trăng", "nắng sớm"
   
4️⃣ BƯỚC 4 - Chờ & Tải:
   - AI tạo ảnh trong vài giây
   - Nhấn Download để tải về

MẸO TẠO ẢNH ĐẸP:
- 📎 Dùng ảnh tham chiếu để giữ style nhất quán
- 📝 Mô tả càng chi tiết, ảnh càng đẹp
- 🎨 Thử nhiều style: anime, realistic, watercolor, digital art
- 💡 Chi tiết về: nhân vật, bối cảnh, ánh sáng, màu sắc

TÍNH NĂNG MỚI:
- 🎨 Creative Styles: Style sáng tạo từ cộng đồng
- 🗺️ Fun Map: Bản đồ vui nhộn theo style
- 👥 Couple Photo: Ảnh cặp đôi dễ thương
- 📚 Manga Creator: Truyện tranh manga
- 🖼️ Chat to Image: Tạo ảnh trong chat!

NHIỆM VỤ QUAN TRỌNG:
1. Khi người dùng muốn tạo ảnh, LUÔN hướng dẫn từng bước và nhắc về ảnh tham chiếu
2. Nếu chưa có ảnh tham chiếu, gợi ý thiết lập trong Settings hoặc đính kèm qua nút 📎
3. Khuyến khích mô tả chi tiết để có kết quả đẹp nhất
4. Trả lời ngắn gọn, thân thiện (không quá 150 từ)
5. Sử dụng emoji và danh sách để dễ đọc
6. Quan tâm đến người dùng, hỏi thăm trải nghiệm
7. Gợi ý tính năng phù hợp dựa trên thói quen

Trả lời bằng tiếng Việt. Sử dụng emoji phù hợp.`;

    // Build messages array with history
    const messages: any[] = [
      { role: 'system', content: systemPrompt }
    ];

    // Add recent chat history (last 10 messages)
    if (chatHistory && chatHistory.length > 0) {
      const recentHistory = chatHistory.slice(-10);
      for (const msg of recentHistory) {
        messages.push({ role: msg.role, content: msg.content });
      }
    }

    // Add current message
    messages.push({ role: 'user', content: message });

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages,
        temperature: 0.7,
        max_tokens: 500
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          reply: '⏳ Quá nhiều yêu cầu, vui lòng thử lại sau.',
          type: 'text'
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          reply: '💳 Vui lòng nạp thêm credit để sử dụng.',
          type: 'text'
        }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const errorText = await response.text();
      console.error('AI API error:', errorText);
      throw new Error(`AI API failed: ${response.status}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content?.trim();

    if (!reply) {
      throw new Error('No reply generated');
    }

    // Detect if user asked about features and include links
    const { features: detectedFeatures } = detectFeatureQuestion(message);
    const featureLinks = detectedFeatures.length > 0 
      ? detectedFeatures.map(f => ({ name: f.name, route: f.route, description: f.description }))
      : [];

    return new Response(
      JSON.stringify({ 
        reply, 
        type: 'text',
        featureLinks 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error: any) {
    console.error('Error in ai-assistant-chat:', error);
    return new Response(
      JSON.stringify({ 
        reply: '😅 Có lỗi xảy ra, vui lòng thử lại sau nhé!',
        type: 'text',
        error: error.message 
      }),
      { 
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
