import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface VerificationEmailRequest {
  email: string;
  confirmationUrl: string;
  userName?: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log("Received verification email request");
    
    const { email, confirmationUrl, userName }: VerificationEmailRequest = await req.json();

    if (!email || !confirmationUrl) {
      console.error("Missing required fields:", { email: !!email, confirmationUrl: !!confirmationUrl });
      return new Response(
        JSON.stringify({ error: "Email and confirmation URL are required" }),
        {
          status: 400,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    // Check if RESEND_API_KEY is configured
    if (!RESEND_API_KEY) {
      console.error("RESEND_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "Email service not configured" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    const displayName = userName || email.split('@')[0];

    console.log("Sending verification email to:", email);

    // Send email using Resend API
    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from: "Pegasus AI <onboarding@resend.dev>",
        to: [email],
        subject: "Xác nhận tài khoản Pegasus AI",
        html: `
          <!DOCTYPE html>
          <html>
            <head>
              <meta charset="utf-8">
              <meta name="viewport" content="width=device-width, initial-scale=1.0">
              <style>
                body {
                  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', sans-serif;
                  background-color: #f4f4f4;
                  margin: 0;
                  padding: 0;
                }
                .container {
                  max-width: 600px;
                  margin: 40px auto;
                  background-color: #ffffff;
                  border-radius: 12px;
                  overflow: hidden;
                  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
                }
                .header {
                  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                  padding: 40px 20px;
                  text-align: center;
                }
                .header h1 {
                  color: #ffffff;
                  margin: 0;
                  font-size: 28px;
                  font-weight: bold;
                }
                .content {
                  padding: 40px 30px;
                }
                .content h2 {
                  color: #333;
                  font-size: 24px;
                  margin-bottom: 20px;
                }
                .content p {
                  color: #555;
                  font-size: 16px;
                  line-height: 1.6;
                  margin-bottom: 20px;
                }
                .button {
                  display: inline-block;
                  padding: 14px 32px;
                  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                  color: #ffffff !important;
                  text-decoration: none;
                  border-radius: 8px;
                  font-weight: 600;
                  font-size: 16px;
                  margin: 20px 0;
                  transition: transform 0.2s;
                }
                .button:hover {
                  transform: translateY(-2px);
                }
                .footer {
                  background-color: #f8f9fa;
                  padding: 20px 30px;
                  text-align: center;
                  color: #888;
                  font-size: 14px;
                }
                .divider {
                  height: 1px;
                  background-color: #e0e0e0;
                  margin: 30px 0;
                }
              </style>
            </head>
            <body>
              <div class="container">
                <div class="header">
                  <h1>🎨 Pegasus AI</h1>
                </div>
                <div class="content">
                  <h2>Xin chào ${displayName}! 👋</h2>
                  <p>
                    Cảm ơn bạn đã đăng ký tài khoản Pegasus AI. Chỉ còn một bước nữa để bắt đầu tạo những bức ảnh tuyệt vời!
                  </p>
                  <p>
                    Vui lòng nhấp vào nút bên dưới để xác nhận địa chỉ email và kích hoạt tài khoản của bạn:
                  </p>
                  <div style="text-align: center;">
                    <a href="${confirmationUrl}" class="button">
                      Xác nhận tài khoản
                    </a>
                  </div>
                  <div class="divider"></div>
                  <p style="font-size: 14px; color: #888;">
                    Nếu bạn không thể nhấp vào nút trên, hãy sao chép và dán đường link sau vào trình duyệt:
                  </p>
                  <p style="font-size: 13px; color: #667eea; word-break: break-all;">
                    ${confirmationUrl}
                  </p>
                  <div class="divider"></div>
                  <p style="font-size: 14px; color: #888;">
                    Nếu bạn không tạo tài khoản này, vui lòng bỏ qua email này.
                  </p>
                </div>
                <div class="footer">
                  <p>
                    © 2024 Pegasus AI. Tất cả quyền được bảo lưu.
                  </p>
                </div>
              </div>
            </body>
          </html>
        `,
      }),
    });

    const resendData = await resendResponse.json();

    if (!resendResponse.ok) {
      console.error("Resend API error:", resendData);
      return new Response(
        JSON.stringify({ 
          error: "Failed to send email",
          details: resendData 
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json", ...corsHeaders },
        }
      );
    }

    console.log("Email sent successfully:", resendData);

    return new Response(
      JSON.stringify({ 
        success: true,
        messageId: resendData.id 
      }),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          ...corsHeaders,
        },
      }
    );
  } catch (error: any) {
    console.error("Error in send-verification-email function:", error);
    return new Response(
      JSON.stringify({ 
        error: error.message || "Failed to send verification email",
        details: error.toString()
      }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
