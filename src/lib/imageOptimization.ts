export interface OptimizationOptions {
  maxWidth?: number;
  maxHeight?: number;
  quality?: number;
  maxSizeMB?: number;
}

export interface OptimizationResult {
  blob: Blob;
  dataUrl: string;
  originalSize: number;
  optimizedSize: number;
  wasOptimized: boolean;
}

const UNSUPPORTED_FORMATS = ['image/heic', 'image/heif', 'image/bmp', 'image/tiff', 'image/tif'];
const SUPPORTED_FORMATS = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

export const isFormatSupported = (mimeType: string): boolean => {
  return SUPPORTED_FORMATS.includes(mimeType.toLowerCase());
};

export const isFormatUnsupported = (mimeType: string): boolean => {
  return UNSUPPORTED_FORMATS.includes(mimeType.toLowerCase());
};

export const getFormatWarning = (mimeType: string, language: string = 'vi'): string | null => {
  if (isFormatUnsupported(mimeType)) {
    if (language === 'vi') {
      return `Định dạng ${mimeType.split('/')[1].toUpperCase()} không được hỗ trợ. Vui lòng chuyển đổi sang JPG, PNG hoặc WEBP trước khi tải lên.`;
    }
    return `${mimeType.split('/')[1].toUpperCase()} format is not supported. Please convert to JPG, PNG or WEBP before uploading.`;
  }
  return null;
};

/**
 * Optimize image by resizing and compressing
 */
export const optimizeImage = async (
  file: File,
  options: OptimizationOptions = {}
): Promise<OptimizationResult> => {
  const {
    maxWidth = 1920,
    maxHeight = 1920,
    quality = 0.85,
    maxSizeMB = 5
  } = options;

  const originalSize = file.size;
  const maxBytes = maxSizeMB * 1024 * 1024;

  // Check if format is unsupported
  if (isFormatUnsupported(file.type)) {
    throw new Error(`Unsupported format: ${file.type}. Please convert to JPG, PNG, or WEBP.`);
  }

  // If file is already small enough, return as-is
  if (originalSize <= maxBytes && originalSize <= 1024 * 1024) {
    const dataUrl = await fileToDataUrl(file);
    return {
      blob: file,
      dataUrl,
      originalSize,
      optimizedSize: originalSize,
      wasOptimized: false
    };
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.src = e.target?.result as string;
    };

    img.onload = () => {
      // Calculate new dimensions while maintaining aspect ratio
      let { width, height } = img;
      
      if (width > maxWidth || height > maxHeight) {
        const ratio = Math.min(maxWidth / width, maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      // Create canvas and draw resized image
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Failed to get canvas context'));
        return;
      }

      // Use high-quality image smoothing
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);

      // Determine output format (prefer WebP if supported, otherwise JPEG)
      const outputFormat = 'image/jpeg';
      
      canvas.toBlob(
        async (blob) => {
          if (!blob) {
            reject(new Error('Failed to create blob'));
            return;
          }

          const optimizedSize = blob.size;
          const dataUrl = await blobToDataUrl(blob);

          resolve({
            blob,
            dataUrl,
            originalSize,
            optimizedSize,
            wasOptimized: true
          });
        },
        outputFormat,
        quality
      );
    };

    img.onerror = () => {
      reject(new Error('Failed to load image'));
    };

    reader.onerror = () => {
      reject(new Error('Failed to read file'));
    };

    reader.readAsDataURL(file);
  });
};

/**
 * Convert File to data URL
 */
const fileToDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
};

/**
 * Convert Blob to data URL
 */
const blobToDataUrl = (blob: Blob): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target?.result as string);
    reader.onerror = () => reject(new Error('Failed to read blob'));
    reader.readAsDataURL(blob);
  });
};

/**
 * Format bytes to human-readable string
 */
export const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
};
