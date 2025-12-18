import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CreditAlertDialog } from "@/components/CreditAlertDialog";
import { LowCreditBanner } from "@/components/LowCreditBanner";
import { AIAssistantWidget } from "@/components/AIAssistant";
import { FeatureTracker } from "@/components/FeatureTracker";
import Index from "./pages/Index";
import Studio from "./pages/Studio";
import Trends from "./pages/Trends";
import Restoration from "./pages/Restoration";
import History from "./pages/History";
import Admin from "./pages/Admin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import AdminTranslations from "./pages/AdminTranslations";
import AdminTranslationsDashboard from "./pages/AdminTranslationsDashboard";
import AdminDomain from "./pages/AdminDomain";
import AdminTrends from "./pages/AdminTrends";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import AdminPayments from "./pages/AdminPayments";
import AdminRevenue from "./pages/AdminRevenue";
import AdminCredits from "./pages/AdminCredits";
import AdminCreditCodes from "./pages/AdminCreditCodes";
import AdminPaymentConfig from "./pages/AdminPaymentConfig";
import AdminPaymentMethods from "./pages/AdminPaymentMethods";
import AdminVietQRLogs from "./pages/AdminVietQRLogs";
import AdminNowPayments from "./pages/AdminNowPayments";
import AdminNowPaymentsConfig from "./pages/AdminNowPaymentsConfig";
import AdminVNPayConfig from "./pages/AdminVNPayConfig";
import AdminPayOSConfig from "./pages/AdminPayOSConfig";
import AdminCreditsManagement from "./pages/AdminCreditsManagement";
import CreditsDashboard from "./pages/CreditsDashboard";
import Referral from "./pages/Referral";
import TransactionHistory from "./pages/TransactionHistory";
import PaymentHistory from "./pages/PaymentHistory";
import NotFound from "./pages/NotFound";
import MyStyles from "./pages/MyStyles";
import TopUp from "./pages/TopUp";
import Achievements from "./pages/Achievements";

import AdminPayOSTransactions from "./pages/AdminPayOSTransactions";
import AdminCreativeStyles from "./pages/AdminCreativeStyles";
import AdminStyleAnalytics from "./pages/AdminStyleAnalytics";
import AdminCreativeLibrary from "./pages/AdminCreativeLibrary";
import AdminImageHistory from "./pages/AdminImageHistory";
import AdminFraudAlerts from "./pages/AdminFraudAlerts";
import AdminErrorLogs from "./pages/AdminErrorLogs";
import AdminNotifications from "./pages/AdminNotifications";
import AdminAIUsage from "./pages/AdminAIUsage";
import PaymentStatus from "./pages/PaymentStatus";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsOfService from "./pages/TermsOfService";
import Contact from "./pages/Contact";
import FAQ from "./pages/FAQ";
import AuthCallback from "./pages/AuthCallback";
import TestVNPayPayment from "./pages/TestVNPayPayment";
import AdminNavigationSettings from "./pages/AdminNavigationSettings";
import AdminBanners from "./pages/AdminBanners";
import AdminPromptRewriter from "./pages/AdminPromptRewriter";
import AdminTranslationScanner from "./pages/AdminTranslationScanner";
import AdminTagTranslations from "./pages/AdminTagTranslations";
import AdminGamification from "./pages/AdminGamification";
import AdminCreditAudit from "./pages/AdminCreditAudit";
import AdminFeatureActivity from "./pages/AdminFeatureActivity";
import AdminAds from "./pages/AdminAds";
import { AdminLayout } from "./components/AdminLayout";
import SharedImage from "./pages/SharedImage";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <LanguageProvider>
            <CreditAlertDialog />
            <LowCreditBanner />
            <FeatureTracker />
            <AIAssistantWidget />
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/studio" element={<Studio />} />
              <Route path="/trends" element={<Trends />} />
              <Route path="/restoration" element={<Restoration />} />
              <Route path="/history" element={<History />} />
              
              <Route path="/admin" element={<AdminLayout><Admin /></AdminLayout>} />
              <Route path="/admin/dashboard" element={<AdminLayout><AdminDashboard /></AdminLayout>} />
              <Route path="/admin/users" element={<AdminLayout><AdminUsers /></AdminLayout>} />
              <Route path="/admin/translations" element={<AdminLayout><AdminTranslations /></AdminLayout>} />
              <Route path="/admin/translations-dashboard" element={<AdminLayout><AdminTranslationsDashboard /></AdminLayout>} />
              <Route path="/admin/translation-scanner" element={<AdminLayout><AdminTranslationScanner /></AdminLayout>} />
              <Route path="/admin/tag-translations" element={<AdminLayout><AdminTagTranslations /></AdminLayout>} />
              <Route path="/admin/payments" element={<AdminLayout><AdminPayments /></AdminLayout>} />
              <Route path="/admin/payment-methods" element={<AdminLayout><AdminPaymentMethods /></AdminLayout>} />
              <Route path="/admin/revenue" element={<AdminLayout><AdminRevenue /></AdminLayout>} />
              <Route path="/admin/credits" element={<AdminLayout><AdminCreditsManagement /></AdminLayout>} />
              <Route path="/admin/credits-old" element={<AdminLayout><AdminCredits /></AdminLayout>} />
              <Route path="/admin/credit-codes" element={<AdminLayout><AdminCreditCodes /></AdminLayout>} />
              <Route path="/admin/payment-config" element={<AdminLayout><AdminPaymentConfig /></AdminLayout>} />
              <Route path="/admin/vnpay-config" element={<AdminLayout><AdminVNPayConfig /></AdminLayout>} />
              <Route path="/admin/payos-config" element={<AdminLayout><AdminPayOSConfig /></AdminLayout>} />
              <Route path="/admin/test-vnpay" element={<AdminLayout><TestVNPayPayment /></AdminLayout>} />
              <Route path="/admin/vietqr-logs" element={<AdminLayout><AdminVietQRLogs /></AdminLayout>} />
              <Route path="/admin/nowpayments" element={<AdminLayout><AdminNowPayments /></AdminLayout>} />
              <Route path="/admin/nowpayments-config" element={<AdminLayout><AdminNowPaymentsConfig /></AdminLayout>} />
              <Route path="/admin/fraud-alerts" element={<AdminLayout><AdminFraudAlerts /></AdminLayout>} />
              <Route path="/admin/notifications" element={<AdminLayout><AdminNotifications /></AdminLayout>} />
              <Route path="/admin/ai-usage" element={<AdminLayout><AdminAIUsage /></AdminLayout>} />
              <Route path="/admin/error-logs" element={<AdminLayout><AdminErrorLogs /></AdminLayout>} />
              <Route path="/admin/payos-transactions" element={<AdminLayout><AdminPayOSTransactions /></AdminLayout>} />
              <Route path="/admin/domain" element={<AdminLayout><AdminDomain /></AdminLayout>} />
              <Route path="/admin/navigation-settings" element={<AdminLayout><AdminNavigationSettings /></AdminLayout>} />
              <Route path="/admin/banners" element={<AdminLayout><AdminBanners /></AdminLayout>} />
              <Route path="/admin/trends" element={<AdminLayout><AdminTrends /></AdminLayout>} />
              <Route path="/admin/creative-styles" element={<AdminLayout><AdminCreativeStyles /></AdminLayout>} />
              <Route path="/admin/style-analytics" element={<AdminLayout><AdminStyleAnalytics /></AdminLayout>} />
              <Route path="/admin/creative-library" element={<AdminLayout><AdminCreativeLibrary /></AdminLayout>} />
              <Route path="/admin/prompt-rewriter" element={<AdminLayout><AdminPromptRewriter /></AdminLayout>} />
              <Route path="/admin/image-history" element={<AdminLayout><AdminImageHistory /></AdminLayout>} />
              <Route path="/admin/gamification" element={<AdminLayout><AdminGamification /></AdminLayout>} />
              <Route path="/admin/credit-audit" element={<AdminLayout><AdminCreditAudit /></AdminLayout>} />
              <Route path="/admin/feature-activity" element={<AdminFeatureActivity />} />
              <Route path="/admin/ads" element={<AdminAds />} />
              
              <Route path="/auth" element={<Auth />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/credits-dashboard" element={<CreditsDashboard />} />
              <Route path="/premium" element={<TopUp />} />
              <Route path="/top-up" element={<TopUp />} />
              <Route path="/topup" element={<TopUp />} />
              <Route path="/referral" element={<Referral />} />
              <Route path="/transaction-history" element={<TransactionHistory />} />
              <Route path="/payment-history" element={<PaymentHistory />} />
              <Route path="/payment-status" element={<PaymentStatus />} />
              <Route path="/my-styles" element={<MyStyles />} />
              <Route path="/achievements" element={<Achievements />} />
              <Route path="/privacy-policy" element={<PrivacyPolicy />} />
              <Route path="/terms-of-service" element={<TermsOfService />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/faq" element={<FAQ />} />
              <Route path="/shared/:token" element={<SharedImage />} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </LanguageProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
