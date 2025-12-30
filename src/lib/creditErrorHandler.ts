import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

export interface CreditErrorInfo {
  type: 'insufficient_credits' | 'quota_exhausted' | 'rate_limit' | 'ai_quota' | 'daily_limit' | 'unknown';
  message: string;
  showBuyCredits: boolean;
  errorCode?: string;
}

// Store for error report dialog callback
let openErrorReportDialog: ((errorInfo: { type: string; message: string; featureName: string; errorCode?: string }) => void) | null = null;

export function setErrorReportDialogHandler(
  handler: ((errorInfo: { type: string; message: string; featureName: string; errorCode?: string }) => void) | null
) {
  openErrorReportDialog = handler;
}

/**
 * Centralized handler for all credit, quota, and rate limit errors
 * This provides consistent user-friendly messages across the entire app
 */
export function parseCreditError(error: any, language: string = 'vi'): CreditErrorInfo {
  const errorMsg = typeof error === 'string' 
    ? error 
    : error?.message || error?.error || JSON.stringify(error) || '';
  
  const lowerMsg = errorMsg.toLowerCase();
  const errorCode = error?.code || (lowerMsg.includes('429') ? '429' : lowerMsg.includes('402') ? '402' : undefined);
  
  // Check for various error patterns
  
  // 1. User ran out of credits (402 from our edge functions)
  if (
    lowerMsg.includes('insufficient credits') || 
    lowerMsg.includes('hết credits') ||
    lowerMsg.includes('credits_required') ||
    (error?.credits_required !== undefined) ||
    (error?.current_balance === 0)
  ) {
    return {
      type: 'insufficient_credits',
      message: language === 'vi' 
        ? '💳 Bạn đã hết credits! Vui lòng nạp thêm để tiếp tục sử dụng.' 
        : '💳 You are out of credits! Please top up to continue.',
      showBuyCredits: true,
      errorCode: errorCode || 'INSUFFICIENT_CREDITS'
    };
  }
  
  // 2. AI Gateway quota exhausted (402 from Lovable AI)
  if (
    lowerMsg.includes('ai_quota_exhausted') ||
    lowerMsg.includes('payment_required') ||
    lowerMsg.includes('quota exhausted') ||
    lowerMsg.includes('hết quota ai') ||
    lowerMsg.includes('workspace') && lowerMsg.includes('credits')
  ) {
    return {
      type: 'ai_quota',
      message: language === 'vi' 
        ? '⚠️ Hệ thống AI đang tạm ngưng. Admin đã được thông báo để xử lý. Vui lòng thử lại sau ít phút.' 
        : '⚠️ AI system is temporarily unavailable. Admin has been notified. Please try again shortly.',
      showBuyCredits: false,
      errorCode: 'AI_QUOTA_EXHAUSTED'
    };
  }
  
  // 3. Rate limit (429)
  if (
    lowerMsg.includes('rate limit') || 
    lowerMsg.includes('429') ||
    lowerMsg.includes('quá tải') ||
    lowerMsg.includes('overloaded') ||
    lowerMsg.includes('ai_rate_limit') ||
    lowerMsg.includes('giới hạn ai')
  ) {
    return {
      type: 'rate_limit',
      message: language === 'vi' 
        ? '⏳ Hệ thống đang xử lý nhiều yêu cầu. Vui lòng đợi 1-2 phút rồi thử lại.' 
        : '⏳ System is processing many requests. Please wait 1-2 minutes and try again.',
      showBuyCredits: false,
      errorCode: 'AI_RATE_LIMIT'
    };
  }
  
  // 4. Daily free limit exceeded
  if (
    lowerMsg.includes('daily') && lowerMsg.includes('limit') ||
    lowerMsg.includes('hạn mức hàng ngày') ||
    lowerMsg.includes('giới hạn') && lowerMsg.includes('ngày') ||
    lowerMsg.includes('ảnh/ngày')
  ) {
    return {
      type: 'daily_limit',
      message: language === 'vi' 
        ? '📅 Bạn đã hết lượt miễn phí hôm nay. Mua credits để tiếp tục hoặc quay lại ngày mai!' 
        : '📅 You have used all free turns today. Buy credits to continue or come back tomorrow!',
      showBuyCredits: true,
      errorCode: 'DAILY_LIMIT_EXCEEDED'
    };
  }
  
  // 5. General payment/credit issues
  if (lowerMsg.includes('402') || lowerMsg.includes('payment')) {
    return {
      type: 'quota_exhausted',
      message: language === 'vi' 
        ? '💳 Không đủ credits để thực hiện. Vui lòng nạp thêm credits.' 
        : '💳 Insufficient credits. Please top up to continue.',
      showBuyCredits: true,
      errorCode: '402'
    };
  }
  
  // Unknown error - still provide helpful message
  return {
    type: 'unknown',
    message: language === 'vi' 
      ? '❌ Đã xảy ra lỗi. Vui lòng thử lại sau.' 
      : '❌ An error occurred. Please try again later.',
    showBuyCredits: false,
    errorCode: undefined
  };
}

/**
 * Show toast notification for credit/quota errors with appropriate styling
 */
export function showCreditErrorToast(error: any, language: string = 'vi'): CreditErrorInfo {
  const errorInfo = parseCreditError(error, language);
  
  switch (errorInfo.type) {
    case 'insufficient_credits':
    case 'quota_exhausted':
    case 'daily_limit':
      toast.error(errorInfo.message, {
        duration: 6000,
        action: errorInfo.showBuyCredits ? {
          label: language === 'vi' ? 'Nạp Credits' : 'Buy Credits',
          onClick: () => window.location.href = '/top-up'
        } : undefined
      });
      break;
      
    case 'ai_quota':
      toast.warning(errorInfo.message, {
        duration: 8000
      });
      break;
      
    case 'rate_limit':
      toast.warning(errorInfo.message, {
        duration: 5000
      });
      break;
      
    default:
      toast.error(errorInfo.message);
  }
  
  return errorInfo;
}

/**
 * Show toast notification for credit/quota errors with option to report to admin
 */
export function showCreditErrorWithReportOption(
  error: any, 
  language: string = 'vi',
  featureName: string
): CreditErrorInfo {
  const errorInfo = parseCreditError(error, language);
  
  const toastOptions = {
    duration: 8000,
    action: errorInfo.showBuyCredits ? {
      label: language === 'vi' ? 'Nạp Credits' : 'Buy Credits',
      onClick: () => window.location.href = '/top-up'
    } : {
      label: language === 'vi' ? 'Báo lỗi' : 'Report',
      onClick: () => {
        if (openErrorReportDialog) {
          openErrorReportDialog({
            type: errorInfo.type,
            message: errorInfo.message,
            featureName,
            errorCode: errorInfo.errorCode,
          });
        }
      }
    }
  };
  
  switch (errorInfo.type) {
    case 'insufficient_credits':
    case 'quota_exhausted':
    case 'daily_limit':
      toast.error(errorInfo.message, toastOptions);
      break;
      
    case 'ai_quota':
    case 'rate_limit':
      toast.warning(errorInfo.message, {
        ...toastOptions,
        action: {
          label: language === 'vi' ? 'Báo lỗi' : 'Report',
          onClick: () => {
            if (openErrorReportDialog) {
              openErrorReportDialog({
                type: errorInfo.type,
                message: errorInfo.message,
                featureName,
                errorCode: errorInfo.errorCode,
              });
            }
          }
        }
      });
      break;
      
    default:
      toast.error(errorInfo.message, {
        duration: 8000,
        action: {
          label: language === 'vi' ? 'Báo lỗi' : 'Report',
          onClick: () => {
            if (openErrorReportDialog) {
              openErrorReportDialog({
                type: errorInfo.type,
                message: errorInfo.message,
                featureName,
                errorCode: errorInfo.errorCode,
              });
            }
          }
        }
      });
  }
  
  return errorInfo;
}

/**
 * Check if an error is a credit/quota related error that should be handled specially
 */
export function isCreditRelatedError(error: any): boolean {
  const info = parseCreditError(error);
  return info.type !== 'unknown';
}

/**
 * Parse edge function response and handle errors appropriately
 * Returns the data if successful, or throws with proper error info
 */
export async function handleEdgeFunctionResponse(
  response: { data: any; error: any },
  language: string = 'vi'
): Promise<any> {
  const { data, error } = response;
  
  // Check for function invocation error
  if (error) {
    const errorInfo = parseCreditError(error, language);
    if (errorInfo.type !== 'unknown') {
      showCreditErrorToast(error, language);
      throw new Error(errorInfo.message);
    }
    throw error;
  }
  
  // Check for error in response data
  if (data?.error) {
    const errorInfo = parseCreditError(data.error, language);
    if (data.code === 'AI_RATE_LIMIT' || data.code === 'AI_QUOTA_EXHAUSTED') {
      showCreditErrorToast(data, language);
      throw new Error(errorInfo.message);
    }
    if (errorInfo.type !== 'unknown') {
      showCreditErrorToast(data.error, language);
      throw new Error(errorInfo.message);
    }
    throw new Error(data.error);
  }
  
  return data;
}
