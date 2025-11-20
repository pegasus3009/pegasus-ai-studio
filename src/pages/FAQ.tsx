import { useLanguage } from "@/contexts/LanguageContext";
import { Header } from "@/components/Header";
import { PageBreadcrumb } from "@/components/PageBreadcrumb";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const FAQ = () => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  // FAQ categories with translation keys
  const faqCategories = [
    {
      titleKey: 'faq.category.about_service',
      titleFallback: 'Về Dịch Vụ',
      questions: [
        { qKey: 'faq.q1', aKey: 'faq.a1' },
        { qKey: 'faq.q2', aKey: 'faq.a2' },
        { qKey: 'faq.q3', aKey: 'faq.a3' },
        { qKey: 'faq.q4', aKey: 'faq.a4' },
      ]
    },
    {
      titleKey: 'faq.category.policy_security',
      titleFallback: 'Chính Sách & Bảo Mật',
      questions: [
        { qKey: 'faq.q5', aKey: 'faq.a5' },
        { qKey: 'faq.q6', aKey: 'faq.a6' },
        { qKey: 'faq.q7', aKey: 'faq.a7' },
        { qKey: 'faq.q8', aKey: 'faq.a8' },
      ]
    },
    {
      titleKey: 'faq.category.image_processing',
      titleFallback: 'Xử Lý Ảnh',
      questions: [
        { qKey: 'faq.q9', aKey: 'faq.a9' },
        { qKey: 'faq.q10', aKey: 'faq.a10' },
        { qKey: 'faq.q11', aKey: 'faq.a11' },
        { qKey: 'faq.q12', aKey: 'faq.a12' },
        { qKey: 'faq.q13', aKey: 'faq.a13' },
      ]
    },
    {
      titleKey: 'faq.category.account_credits',
      titleFallback: 'Tài Khoản & Credits',
      questions: [
        { qKey: 'faq.q14', aKey: 'faq.a14' },
        { qKey: 'faq.q15', aKey: 'faq.a15' },
        { qKey: 'faq.q16', aKey: 'faq.a16' },
        { qKey: 'faq.q17', aKey: 'faq.a17' },
        { qKey: 'faq.q18', aKey: 'faq.a18' },
        { qKey: 'faq.q19', aKey: 'faq.a19' },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-secondary/20">
      <Header />
      <PageBreadcrumb />
      <main className="container mx-auto px-4 pt-24 pb-16 max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-bold mb-4 bg-gradient-to-r from-primary to-purple-600 bg-clip-text text-transparent">
            {t('faq.title', 'Câu Hỏi Thường Gặp')}
          </h1>
          <p className="text-lg text-muted-foreground">
            {t('faq.subtitle', 'Tìm câu trả lời cho các câu hỏi phổ biến về dịch vụ của chúng tôi')}
          </p>
        </div>

        <div className="space-y-8">
          {faqCategories.map((category, categoryIndex) => (
            <div key={categoryIndex} className="space-y-4">
              <h2 className="text-2xl font-bold text-primary">
                {t(category.titleKey, category.titleFallback)}
              </h2>
              <Accordion type="single" collapsible className="space-y-2">
                {category.questions.map((qa, qaIndex) => (
                  <AccordionItem
                    key={`${categoryIndex}-${qaIndex}`}
                    value={`item-${categoryIndex}-${qaIndex}`}
                    className="border rounded-lg bg-card px-6"
                  >
                    <AccordionTrigger className="text-left hover:no-underline">
                      <span className="font-semibold">
                        {t(qa.qKey, qa.qKey)}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="text-muted-foreground leading-relaxed">
                      {t(qa.aKey, qa.aKey)}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </div>
          ))}
        </div>

        <div className="mt-16 text-center p-8 bg-gradient-to-r from-primary/10 to-purple-600/10 rounded-lg border border-primary/20">
          <h2 className="text-2xl font-bold mb-2">
            {t('faq.contact.title', 'Vẫn còn thắc mắc?')}
          </h2>
          <p className="text-muted-foreground mb-6">
            {t('faq.contact.description', 'Nếu bạn không tìm thấy câu trả lời, hãy liên hệ với chúng tôi.')}
          </p>
          <Button size="lg" onClick={() => navigate('/contact')}>
            {t('faq.contact.button', 'Liên Hệ Hỗ Trợ')}
          </Button>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default FAQ;
