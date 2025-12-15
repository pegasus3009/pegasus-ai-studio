import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type FeatureLogRow = {
  id: string;
  user_id: string | null;
  feature_name: string;
  action: string;
  status: string;
  error_type: string | null;
  error_message: string | null;
  error_suggestion: string | null;
  prompt: string | null;
  metadata: unknown;
  created_at: string;
  resolved_at: string | null;
  resolved_by: string | null;
  admin_notes: string | null;
};

function safeTruncate(value: unknown, max = 2000): string {
  const str = typeof value === "string" ? value : JSON.stringify(value ?? "", null, 2);
  if (str.length <= max) return str;
  return str.slice(0, max) + "…";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { logId, language = "vi" } = await req.json();
    if (!logId) {
      return new Response(JSON.stringify({ error: "Missing logId" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } },
    );

    const { data: userData, error: userError } = await supabaseUser.auth.getUser();
    if (userError || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: isAdmin, error: roleError } = await supabaseUser.rpc("has_role", {
      _user_id: userData.user.id,
      _role: "admin",
    });

    if (roleError) {
      console.error("Role check error:", roleError);
    }

    if (!isAdmin) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    );

    const { data: log, error: logError } = await supabaseAdmin
      .from("feature_activity_logs")
      .select("*")
      .eq("id", logId)
      .single<FeatureLogRow>();

    if (logError || !log) {
      console.error("Log fetch error:", logError);
      return new Response(JSON.stringify({ error: "Log not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      return new Response(
        JSON.stringify({ error: "LOVABLE_API_KEY not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const analysisInput = {
      id: log.id,
      feature_name: log.feature_name,
      action: log.action,
      status: log.status,
      error_type: log.error_type,
      error_message: log.error_message,
      error_suggestion: log.error_suggestion,
      prompt: safeTruncate(log.prompt, 3000),
      metadata: safeTruncate(log.metadata, 2000),
      created_at: log.created_at,
    };

    const system = language === "vi"
      ? "Bạn là kỹ sư triage. Phân tích log lỗi sản phẩm, suy luận nguyên nhân gốc và đề xuất sửa. Trả về CHỈ văn bản tiếng Việt, định dạng dễ copy/paste cho ticket."
      : "You are an engineering triage assistant. Analyze a product error log, infer likely root cause and propose a fix. Return ONLY plain text in English, easy to copy/paste.";

    const userPrompt = `${language === "vi" ? "Dữ liệu log:" : "Log data:"}\n\n${JSON.stringify(analysisInput, null, 2)}\n\n${language === "vi" ? "Yêu cầu đầu ra:" : "Output requirements:"}\n- Tóm tắt lỗi (1-2 câu)\n- Nguyên nhân khả dĩ (bullet)\n- Cách tái hiện (bullet)\n- Hướng xử lý đề xuất (bullet, ưu tiên thay đổi nhỏ nhất)\n- Nội dung dán vào yêu cầu sửa (đoạn văn hoàn chỉnh)\n`;

    const aiRes = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: system },
          { role: "user", content: userPrompt },
        ],
      }),
    });

    if (!aiRes.ok) {
      const t = await aiRes.text();
      console.error("AI gateway error:", aiRes.status, t);
      return new Response(
        JSON.stringify({ error: "AI analysis failed", details: t }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const aiData = await aiRes.json();
    const text = aiData.choices?.[0]?.message?.content ?? "";

    return new Response(
      JSON.stringify({ analysis_text: text }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Error in analyze-feature-error:", error);
    return new Response(
      JSON.stringify({ error: (error as Error)?.message ?? "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
