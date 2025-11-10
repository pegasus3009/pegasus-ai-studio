import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Index from "./pages/Index";
import Editor from "./pages/Editor";
import Trends from "./pages/Trends";
import Restoration from "./pages/Restoration";
import History from "./pages/History";
import Admin from "./pages/Admin";
import AdminDashboard from "./pages/AdminDashboard";
import AdminUsers from "./pages/AdminUsers";
import AdminTranslations from "./pages/AdminTranslations";
import AdminDomain from "./pages/AdminDomain";
import AdminTrends from "./pages/AdminTrends";
import Auth from "./pages/Auth";
import Profile from "./pages/Profile";
import Premium from "./pages/Premium";
import PricingComparison from "./pages/PricingComparison";
import AdminPayments from "./pages/AdminPayments";
import AdminRevenue from "./pages/AdminRevenue";
import AdminCredits from "./pages/AdminCredits";
import AdminCreditCodes from "./pages/AdminCreditCodes";
import TopUp from "./pages/TopUp";
import QuotaDashboard from "./pages/QuotaDashboard";
import Referral from "./pages/Referral";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <LanguageProvider>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/editor" element={<Editor />} />
              <Route path="/trends" element={<Trends />} />
              <Route path="/restoration" element={<Restoration />} />
              <Route path="/history" element={<History />} />
              <Route path="/admin" element={<Admin />} />
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/translations" element={<AdminTranslations />} />
              <Route path="/admin/payments" element={<AdminPayments />} />
              <Route path="/admin/revenue" element={<AdminRevenue />} />
              <Route path="/admin/credits" element={<AdminCredits />} />
              <Route path="/admin/credit-codes" element={<AdminCreditCodes />} />
              <Route path="/admin/domain" element={<AdminDomain />} />
              <Route path="/admin/trends" element={<AdminTrends />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/premium" element={<Premium />} />
              <Route path="/pricing" element={<PricingComparison />} />
              <Route path="/topup" element={<TopUp />} />
              <Route path="/quota-dashboard" element={<QuotaDashboard />} />
              <Route path="/referral" element={<Referral />} />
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
