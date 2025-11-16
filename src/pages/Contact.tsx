import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { useLanguage } from "@/contexts/LanguageContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { z } from "zod";
import { Mail, MessageSquare, Send, Phone } from "lucide-react";

const contactSchema = z.object({
  name: z.string().trim().min(1, { message: "Vui lòng nhập tên" }).max(100, { message: "Tên không được quá 100 ký tự" }),
  email: z.string().trim().email({ message: "Email không hợp lệ" }).max(255, { message: "Email không được quá 255 ký tự" }),
  subject: z.string().trim().min(1, { message: "Vui lòng nhập tiêu đề" }).max(200, { message: "Tiêu đề không được quá 200 ký tự" }),
  message: z.string().trim().min(10, { message: "Tin nhắn phải có ít nhất 10 ký tự" }).max(2000, { message: "Tin nhắn không được quá 2000 ký tự" })
});

const Contact = () => {
  const { language } = useLanguage();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      // Validate form data
      const validatedData = contactSchema.parse(formData);

      // Call edge function to send email
      const { error } = await supabase.functions.invoke('send-contact-email', {
        body: validatedData
      });

      if (error) throw error;

      toast.success(
        language === 'vi' 
          ? 'Tin nhắn đã được gửi thành công! Chúng tôi sẽ liên hệ lại với bạn sớm.' 
          : 'Message sent successfully! We will get back to you soon.'
      );
      
      // Reset form
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error(
          language === 'vi' 
            ? 'Có lỗi xảy ra khi gửi tin nhắn. Vui lòng thử lại.' 
            : 'An error occurred while sending the message. Please try again.'
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl font-bold flex items-center gap-2">
              <MessageSquare className="w-8 h-8 text-primary" />
              {language === 'vi' ? 'Liên Hệ' : 'Contact Us'}
            </CardTitle>
            <CardDescription>
              {language === 'vi' 
                ? 'Có câu hỏi hoặc cần hỗ trợ? Gửi tin nhắn cho chúng tôi và chúng tôi sẽ phản hồi sớm nhất có thể.' 
                : 'Have questions or need support? Send us a message and we will respond as soon as possible.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">
                    {language === 'vi' ? 'Họ và tên' : 'Full Name'} <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder={language === 'vi' ? 'Nguyễn Văn A' : 'John Doe'}
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    maxLength={100}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">
                    Email <span className="text-destructive">*</span>
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="example@email.com"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    maxLength={255}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="subject">
                  {language === 'vi' ? 'Tiêu đề' : 'Subject'} <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="subject"
                  type="text"
                  placeholder={language === 'vi' ? 'Chủ đề tin nhắn của bạn' : 'Your message subject'}
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  maxLength={200}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="message">
                  {language === 'vi' ? 'Tin nhắn' : 'Message'} <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="message"
                  placeholder={language === 'vi' ? 'Nội dung tin nhắn của bạn...' : 'Your message content...'}
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  maxLength={2000}
                  rows={8}
                  required
                />
                <p className="text-xs text-muted-foreground text-right">
                  {formData.message.length}/2000
                </p>
              </div>

              <Button 
                type="submit" 
                size="lg" 
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  language === 'vi' ? 'Đang gửi...' : 'Sending...'
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    {language === 'vi' ? 'Gửi tin nhắn' : 'Send Message'}
                  </>
                )}
              </Button>
            </form>

            <div className="mt-8 pt-8 border-t border-border">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="flex items-start gap-3 text-sm text-muted-foreground">
                  <Mail className="w-5 h-5 mt-0.5 text-primary" />
                  <div>
                    <p className="font-medium text-foreground mb-1">
                      {language === 'vi' ? 'Email hỗ trợ' : 'Support Email'}
                    </p>
                    <p>support@pegasus-ai.com</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 text-sm text-muted-foreground">
                  <Phone className="w-5 h-5 mt-0.5 text-primary" />
                  <div>
                    <p className="font-medium text-foreground mb-1">
                      {language === 'vi' ? 'Hỗ trợ Zalo' : 'Zalo Support'}
                    </p>
                    <p>0909300982</p>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default Contact;
