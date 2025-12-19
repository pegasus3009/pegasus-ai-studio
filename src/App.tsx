import { Suspense } from "react";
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
import { AdminLayout } from "./components/AdminLayout";
import { lazyWithRetry } from "@/lib/lazyWithRetry";

// Lazy load page components for code splitting with retry logic
const Index = lazyWithRetry(() => import("./pages/Index"));
const Studio = lazyWithRetry(() => import("./pages/Studio"));
const Trends = lazyWithRetry(() => import("./pages/Trends"));
const Restoration = lazyWithRetry(() => import("./pages/Restoration"));
const History = lazyWithRetry(() => import("./pages/History"));
const Admin = lazyWithRetry(() => import("./pages/Admin"));
const AdminDashboard = lazyWithRetry(() => import("./pages/AdminDashboard"));
const AdminUsers = lazyWithRetry(() => import("./pages/AdminUsers"));
const AdminTranslations = lazyWithRetry(() => import("./pages/AdminTranslations"));
const AdminTranslationsDashboard = lazyWithRetry(() => import("./pages/AdminTranslationsDashboard"));
const AdminDomain = lazyWithRetry(() => import("./pages/AdminDomain"));
const AdminTrends = lazyWithRetry(() => import("./pages/AdminTrends"));
const Auth = lazyWithRetry(() => import("./pages/Auth"));
const Profile = lazyWithRetry(() => import("./pages/Profile"));
const AdminPayments = lazyWithRetry(() => import("./pages/AdminPayments"));
const AdminRevenue = lazyWithRetry(() => import("./pages/AdminRevenue"));
const AdminCredits = lazyWithRetry(() => import("./pages/AdminCredits"));
const AdminCreditCodes = lazyWithRetry(() => import("./pages/AdminCreditCodes"));
const AdminPaymentConfig = lazyWithRetry(() => import("./pages/AdminPaymentConfig"));
const AdminPaymentMethods = lazyWithRetry(() => import("./pages/AdminPaymentMethods"));
const AdminVietQRLogs = lazyWithRetry(() => import("./pages/AdminVietQRLogs"));
const AdminNowPayments = lazyWithRetry(() => import("./pages/AdminNowPayments"));
const AdminNowPaymentsConfig = lazyWithRetry(() => import("./pages/AdminNowPaymentsConfig"));
const AdminVNPayConfig = lazyWithRetry(() => import("./pages/AdminVNPayConfig"));
const AdminPayOSConfig = lazyWithRetry(() => import("./pages/AdminPayOSConfig"));
const AdminCreditsManagement = lazyWithRetry(() => import("./pages/AdminCreditsManagement"));
const CreditsDashboard = lazyWithRetry(() => import("./pages/CreditsDashboard"));
const Referral = lazyWithRetry(() => import("./pages/Referral"));
const TransactionHistory = lazyWithRetry(() => import("./pages/TransactionHistory"));
const PaymentHistory = lazyWithRetry(() => import("./pages/PaymentHistory"));
const NotFound = lazyWithRetry(() => import("./pages/NotFound"));
const MyStyles = lazyWithRetry(() => import("./pages/MyStyles"));
const TopUp = lazyWithRetry(() => import("./pages/TopUp"));
const Achievements = lazyWithRetry(() => import("./pages/Achievements"));
const AdminPayOSTransactions = lazyWithRetry(() => import("./pages/AdminPayOSTransactions"));
const AdminCreativeStyles = lazyWithRetry(() => import("./pages/AdminCreativeStyles"));
const AdminStyleAnalytics = lazyWithRetry(() => import("./pages/AdminStyleAnalytics"));
const AdminCreativeLibrary = lazyWithRetry(() => import("./pages/AdminCreativeLibrary"));
const AdminImageHistory = lazyWithRetry(() => import("./pages/AdminImageHistory"));
const AdminFraudAlerts = lazyWithRetry(() => import("./pages/AdminFraudAlerts"));
const AdminErrorLogs = lazyWithRetry(() => import("./pages/AdminErrorLogs"));
const AdminNotifications = lazyWithRetry(() => import("./pages/AdminNotifications"));
const AdminAIUsage = lazyWithRetry(() => import("./pages/AdminAIUsage"));
const PaymentStatus = lazyWithRetry(() => import("./pages/PaymentStatus"));
const PrivacyPolicy = lazyWithRetry(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazyWithRetry(() => import("./pages/TermsOfService"));
const Contact = lazyWithRetry(() => import("./pages/Contact"));
const FAQ = lazyWithRetry(() => import("./pages/FAQ"));
const AuthCallback = lazyWithRetry(() => import("./pages/AuthCallback"));
const TestVNPayPayment = lazyWithRetry(() => import("./pages/TestVNPayPayment"));
const AdminNavigationSettings = lazyWithRetry(() => import("./pages/AdminNavigationSettings"));
const AdminBanners = lazyWithRetry(() => import("./pages/AdminBanners"));
const AdminPromptRewriter = lazyWithRetry(() => import("./pages/AdminPromptRewriter"));
const AdminTranslationScanner = lazyWithRetry(() => import("./pages/AdminTranslationScanner"));
const AdminTagTranslations = lazyWithRetry(() => import("./pages/AdminTagTranslations"));
const AdminGamification = lazyWithRetry(() => import("./pages/AdminGamification"));
const AdminCreditAudit = lazyWithRetry(() => import("./pages/AdminCreditAudit"));
const AdminFeatureActivity = lazyWithRetry(() => import("./pages/AdminFeatureActivity"));
const AdminAds = lazyWithRetry(() => import("./pages/AdminAds"));
const SharedImage = lazyWithRetry(() => import("./pages/SharedImage"));

const queryClient = new QueryClient();

// Minimal loading fallback
const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
  </div>
);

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
            <Suspense fallback={<PageLoader />}>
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
            </Suspense>
          </LanguageProvider>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
