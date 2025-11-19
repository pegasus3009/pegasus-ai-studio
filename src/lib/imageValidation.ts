export interface ImageValidationResult {
  valid: boolean;
  error?: string;
  warning?: string;
  size?: number;
  format?: string;
  isDataUrl?: boolean;
  formatUnsupported?: boolean;
}

export const validateImageForAI = (file: File | null, imageUrl?: string): ImageValidationResult => {
  // Check if we have a file or URL
  if (!file && !imageUrl) {
    return {
      valid: false,
      error: 'Không có ảnh để xử lý'
    };
  }

  // Validate file if provided
  if (file) {
    // Check for unsupported formats that need conversion
    const unsupportedFormats = ['image/heic', 'image/heif', 'image/bmp', 'image/tiff', 'image/tif'];
    if (unsupportedFormats.includes(file.type.toLowerCase())) {
      return {
        valid: false,
        error: `Định dạng ${file.type.split('/')[1].toUpperCase()} không được hỗ trợ. Vui lòng chuyển đổi sang JPG, PNG hoặc WEBP.`,
        format: file.type,
        formatUnsupported: true
      };
    }

    // Check file type
    const validFormats = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!validFormats.includes(file.type)) {
      return {
        valid: false,
        error: 'Định dạng ảnh không hợp lệ. Chỉ chấp nhận JPG, PNG, WEBP',
        format: file.type
      };
    }

    // Check file size (max 10MB for AI processing)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      return {
        valid: false,
        error: 'Kích thước ảnh quá lớn! Tối đa 10MB cho xử lý AI'
      };
    }

    // Warning for large files (>5MB)
    if (file.size > 5 * 1024 * 1024) {
      return {
        valid: true,
        warning: 'Ảnh lớn (>5MB) có thể xử lý chậm hơn',
        size: file.size,
        format: file.type
      };
    }

    return {
      valid: true,
      size: file.size,
      format: file.type,
      isDataUrl: false
    };
  }

  // Validate URL
  if (imageUrl) {
    // Check if it's a data URL
    const isDataUrl = imageUrl.startsWith('data:image');
    
    if (isDataUrl) {
      // Estimate size from base64
      const base64Match = imageUrl.match(/^data:image\/(\w+);base64,(.+)$/);
      if (!base64Match) {
        return {
          valid: false,
          error: 'Data URL không hợp lệ'
        };
      }

      const format = base64Match[1];
      const base64Data = base64Match[2];
      const estimatedSize = (base64Data.length * 3) / 4;

      // Check size
      const maxSize = 10 * 1024 * 1024;
      if (estimatedSize > maxSize) {
        return {
          valid: false,
          error: 'Data URL quá lớn! Tối đa 10MB'
        };
      }

      // Warning for large data URLs
      if (estimatedSize > 5 * 1024 * 1024) {
        return {
          valid: true,
          warning: 'Data URL lớn (>5MB) có thể xử lý chậm',
          size: estimatedSize,
          format: `image/${format}`,
          isDataUrl: true
        };
      }

      return {
        valid: true,
        size: estimatedSize,
        format: `image/${format}`,
        isDataUrl: true
      };
    }

    // HTTP URL
    return {
      valid: true,
      isDataUrl: false
    };
  }

  return {
    valid: false,
    error: 'Không xác định được ảnh'
  };
};

export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};

export const truncatePrompt = (prompt: string, maxLength: number = 2500): { truncated: string; wasTruncated: boolean } => {
  if (prompt.length <= maxLength) {
    return { truncated: prompt, wasTruncated: false };
  }

  const lines = prompt.split('\n');
  let truncated = '';
  let currentLength = 0;
  
  // Prioritize lines with important keywords
  const importantKeywords = ['style', 'color', 'lighting', 'composition', 'aesthetic', 'phong cách', 'màu sắc', 'ánh sáng'];
  const importantLines: string[] = [];
  const regularLines: string[] = [];
  
  for (const line of lines) {
    const lowerLine = line.toLowerCase();
    if (importantKeywords.some(keyword => lowerLine.includes(keyword))) {
      importantLines.push(line);
    } else {
      regularLines.push(line);
    }
  }
  
  // Build truncated prompt with important lines first
  for (const line of [...importantLines, ...regularLines]) {
    if (currentLength + line.length + 1 > maxLength) break;
    truncated += line + '\n';
    currentLength += line.length + 1;
  }
  
  return { 
    truncated: truncated.trim() || prompt.substring(0, maxLength),
    wasTruncated: true 
  };
};
