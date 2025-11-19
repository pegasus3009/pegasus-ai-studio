import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.38.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const encryptionKey = Deno.env.get("API_KEY_ENCRYPTION_SECRET");

// AES-GCM encryption (industry standard)
async function encryptAESGCM(plaintext: string, keyString: string): Promise<string> {
  const encoder = new TextEncoder();
  
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(keyString.padEnd(32, '0').slice(0, 32)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  
  const key = await crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: encoder.encode("supabase-encryption-salt"),
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt"]
  );
  
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryptedData = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(plaintext)
  );
  
  const combined = new Uint8Array(iv.length + encryptedData.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encryptedData), iv.length);
  
  return btoa(String.fromCharCode(...combined));
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    console.log("encrypt-vnpay - Auth header present:", !!authHeader);
    
    if (!authHeader.startsWith("Bearer ")) {
      console.error("encrypt-vnpay - Invalid or missing Authorization header");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Decode JWT to get user id (sub)
    let userId: string | null = null;
    try {
      const token = authHeader.replace("Bearer ", "");
      const payloadPart = token.split(".")[1];
      const payload = JSON.parse(atob(payloadPart));
      userId = payload.sub ?? null;
      console.log("encrypt-vnpay - User ID from JWT:", userId);
    } catch (e) {
      console.error("encrypt-vnpay - Failed to decode JWT:", e);
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!userId) {
      console.error("encrypt-vnpay - No user id in JWT");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      serviceRoleKey
    );

    // Check if user is admin using service role client (bypasses RLS but we enforce access here)
    const { data: roleData, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();

    if (roleError) {
      console.error("encrypt-vnpay - Error checking user role:", roleError.message);
      return new Response(
        JSON.stringify({ error: "Role check failed" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!roleData) {
      console.error("encrypt-vnpay - User is not admin");
      return new Response(
        JSON.stringify({ error: "Admin access required" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!encryptionKey) {
      console.error("API_KEY_ENCRYPTION_SECRET not configured");
      return new Response(
        JSON.stringify({ error: "Encryption not configured" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { tmnCode, hashSecret } = await req.json();

    if (!tmnCode || !hashSecret) {
      return new Response(
        JSON.stringify({ error: "Both tmnCode and hashSecret are required" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const encryptedTmnCode = await encryptAESGCM(tmnCode, encryptionKey);
    const encryptedHashSecret = await encryptAESGCM(hashSecret, encryptionKey);

    return new Response(
      JSON.stringify({ 
        encrypted_tmn_code: encryptedTmnCode,
        encrypted_hash_secret: encryptedHashSecret
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, "Content-Type": "application/json" } 
      }
    );
  } catch (error: any) {
    console.error("Error in encrypt-vnpay-credentials:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
};

serve(handler);
