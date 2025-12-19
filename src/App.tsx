import { Suspense, lazy } from "react";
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

// Lazy load page components for code splitting
const Index = lazy(() => import("./pages/Index"));
const Studio = lazy(() => import("./pages/Studio"));
const Trends = lazy(() => import("./pages/Trends"));
const Restoration = lazy(() => import("./pages/Restoration"));
const History = lazy(() => import("./pages/History"));
const Admin = lazy(() => import("./pages/Admin"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminUsers = lazy(() => import("./pages/AdminUsers"));
const AdminTranslations = lazy(() => import("./pages/AdminTranslations"));
const AdminTranslationsDashboard = lazy(() => import("./pages/AdminTranslationsDashboard"));
const AdminDomain = lazy(() => import("./pages/AdminDomain"));
const AdminTrends = lazy(() => import("./pages/AdminTrends"));
const Auth = lazy(() => import("./pages/Auth"));
const Profile = lazy(() => import("./pages/Profile"));
const AdminPayments = lazy(() => import("./pages/AdminPayments"));
const AdminRevenue = lazy(() => import("./pages/AdminRevenue"));
const AdminCredits = lazy(() => import("./pages/AdminCredits"));
const AdminCreditCodes = lazy(() => import("./pages/AdminCreditCodes"));
const AdminPaymentConfig = lazy(() => import("./pages/AdminPaymentConfig"));
const AdminPaymentMethods = lazy(() => import("./pages/AdminPaymentMethods"));
const AdminVietQRLogs = lazy(() => import("./pages/AdminVietQRLogs"));
const AdminNowPayments = lazy(() => import("./pages/AdminNowPayments"));
const AdminNowPaymentsConfig = lazy(() => import("./pages/AdminNowPaymentsConfig"));
const AdminVNPayConfig = lazy(() => import("./pages/AdminVNPayConfig"));
const AdminPayOSConfig = lazy(() => import("./pages/AdminPayOSConfig"));
const AdminCreditsManagement = lazy(() => import("./pages/AdminCreditsManagement"));
const CreditsDashboard = lazy(() => import("./pages/CreditsDashboard"));
const Referral = lazy(() => import("./pages/Referral"));
const TransactionHistory = lazy(() => import("./pages/TransactionHistory"));
const PaymentHistory = lazy(() => import("./pages/PaymentHistory"));
const NotFound = lazy(() => import("./pages/NotFound"));
const MyStyles = lazy(() => import("./pages/MyStyles"));
const TopUp = lazy(() => import("./pages/TopUp"));
const Achievements = lazy(() => import("./pages/Achievements"));
const AdminPayOSTransactions = lazy(() => import("./pages/AdminPayOSTransactions"));
const AdminCreativeStyles = lazy(() => import("./pages/AdminCreativeStyles"));
const AdminStyleAnalytics = lazy(() => import("./pages/AdminStyleAnalytics"));
const AdminCreativeLibrary = lazy(() => import("./pages/AdminCreativeLibrary"));
const AdminImageHistory = lazy(() => import("./pages/AdminImageHistory"));
const AdminFraudAlerts = lazy(() => import("./pages/AdminFraudAlerts"));
const AdminErrorLogs = lazy(() => import("./pages/AdminErrorLogs"));
const AdminNotifications = lazy(() => import("./pages/AdminNotifications"));
const AdminAIUsage = lazy(() => import("./pages/AdminAIUsage"));
const PaymentStatus = lazy(() => import("./pages/PaymentStatus"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const TermsOfService = lazy(() => import("./pages/TermsOfService"));
const Contact = lazy(() => import("./pages/Contact"));
const FAQ = lazy(() => import("./pages/FAQ"));
const AuthCallback = lazy(() => import("./pages/AuthCallback"));
const TestVNPayPayment = lazy(() => import("./pages/TestVNPayPayment"));
const AdminNavigationSettings = lazy(() => import("./pages/AdminNavigationSettings"));
const AdminBanners = lazy(() => import("./pages/AdminBanners"));
const AdminPromptRewriter = lazy(() => import("./pages/AdminPromptRewriter"));
const AdminTranslationScanner = lazy(() => import("./pages/AdminTranslationScanner"));
const AdminTagTranslations = lazy(() => import("./pages/AdminTagTranslations"));
const AdminGamification = lazy(() => import("./pages/AdminGamification"));
const AdminCreditAudit = lazy(() => import("./pages/AdminCreditAudit"));
const AdminFeatureActivity = lazy(() => import("./pages/AdminFeatureActivity"));
const AdminAds = lazy(() => import("./pages/AdminAds"));
const SharedImage = lazy(() => import("./pages/SharedImage"));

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
