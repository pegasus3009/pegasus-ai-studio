import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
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

const getContactSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().trim()
    .min(1, { message: t('contact.validation.name_required', 'Please enter your name') })
    .max(100, { message: t('contact.validation.name_max', 'Name must not exceed 100 characters') }),
  email: z.string().trim()
    .email({ message: t('contact.validation.email_invalid', 'Invalid email address') })
    .max(255, { message: t('contact.validation.email_max', 'Email must not exceed 255 characters') }),
  subject: z.string().trim()
    .min(1, { message: t('contact.validation.subject_required', 'Please enter a subject') })
    .max(200, { message: t('contact.validation.subject_max', 'Subject must not exceed 200 characters') }),
  message: z.string().trim()
    .min(10, { message: t('contact.validation.message_min', 'Message must be at least 10 characters') })
    .max(2000, { message: t('contact.validation.message_max', 'Message must not exceed 2000 characters') })
});

const Contact = () => {
  const { language, t } = useLanguage();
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
      const contactSchema = getContactSchema(t);
      const validatedData = contactSchema.parse(formData);

      // Call edge function to send email
      const { error } = await supabase.functions.invoke('send-contact-email', {
        body: validatedData
      });

      if (error) throw error;

      toast.success(t('contact.success', 'Message sent successfully! We will get back to you soon.'));
      
      // Reset form
      setFormData({ name: '', email: '', subject: '', message: '' });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast.error(error.errors[0].message);
      } else {
        toast.error(t('contact.error', 'An error occurred while sending the message. Please try again.'));
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Header />
      <PageBreadcrumb />
      <main className="flex-1 container mx-auto px-4 pt-10 pb-12 max-w-4xl">
        <Card>
          <CardHeader>
            <CardTitle className="text-3xl font-bold flex items-center gap-2">
              <MessageSquare className="w-8 h-8 text-primary" />
              {t('contact.page_title', 'Contact Us')}
            </CardTitle>
            <CardDescription>
              {t('contact.page_desc', 'Have questions or need support? Send us a message and we will respond as soon as possible.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid gap-6 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="name">
                    {t('contact.full_name', 'Full Name')} <span className="text-destructive">*</span>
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
                    {t('auth.email', 'Email')} <span className="text-destructive">*</span>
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
                  {t('contact.subject', 'Subject')} <span className="text-destructive">*</span>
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
                  {t('contact.message', 'Message')} <span className="text-destructive">*</span>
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
                  t('contact.sending', 'Sending...')
                ) : (
                  <>
                    <Send className="w-4 h-4 mr-2" />
                    {t('contact.send_message', 'Send Message')}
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
