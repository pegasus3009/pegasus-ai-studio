import { supabase } from "@/integrations/supabase/client";

/**
 * Resolve image URL - converts storage paths to public URLs
 * @param url - Image URL (can be full HTTP URL or storage path)
 * @returns Full public URL for the image
 */
export const resolveImageUrl = (url: string): string => {
  if (!url) return "";
  if (url.startsWith("http")) return url;
  try {
    const { data } = supabase.storage.from("style-images").getPublicUrl(url);
    return data.publicUrl;
  } catch {
    return url;
  }
};

/**
 * Compress image to reduce file size before sending to AI
 * @param imageUrl - Base64 or blob URL of the image
 * @param maxSizeMB - Maximum size in MB (default 2MB)
 * @param maxWidthOrHeight - Maximum width or height in pixels (default 2048)
 * @returns Compressed image as base64 string
 */
/**
 * Automatically resize image if over 10MB
 * @param file - File object to check and resize
 * @param onProgress - Optional callback for progress updates (0-100)
 * @returns Resized file as base64 or original if under 10MB
 */
export const autoResizeIfNeeded = async (
  file: File, 
  onProgress?: (progress: number) => void
): Promise<string> => {
  const fileSizeMB = file.size / (1024 * 1024);
  
  if (fileSizeMB > 10) {
    console.log(`Image size ${fileSizeMB.toFixed(2)}MB exceeds 10MB, auto-resizing...`);
    onProgress?.(10); // Reading file
    const reader = new FileReader();
    return new Promise((resolve, reject) => {
      reader.onload = async (e) => {
        try {
          onProgress?.(30); // File loaded, starting compression
          const compressed = await compressImage(
            e.target?.result as string, 
            9.5, 
            2048,
            (progress) => {
              // Map compression progress (0-100) to remaining progress (30-100)
              onProgress?.(30 + (progress * 0.7));
            }
          );
          onProgress?.(100);
          resolve(compressed);
        } catch (error) {
          reject(error);
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
  
  // Under 10MB, return as-is
  onProgress?.(50);
  const reader = new FileReader();
  return new Promise((resolve, reject) => {
    reader.onload = (e) => {
      onProgress?.(100);
      resolve(e.target?.result as string);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

export const compressImage = async (
  imageUrl: string,
  maxSizeMB: number = 2,
  maxWidthOrHeight: number = 2048,
  onProgress?: (progress: number) => void
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      onProgress?.(20); // Image loaded
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      // Calculate new dimensions while maintaining aspect ratio
      let width = img.width;
      let height = img.height;

      if (width > height) {
        if (width > maxWidthOrHeight) {
          height = (height * maxWidthOrHeight) / width;
          width = maxWidthOrHeight;
        }
      } else {
        if (height > maxWidthOrHeight) {
          width = (width * maxWidthOrHeight) / height;
          height = maxWidthOrHeight;
        }
      }

      canvas.width = width;
      canvas.height = height;
      onProgress?.(40); // Canvas prepared
      ctx.drawImage(img, 0, 0, width, height);
      onProgress?.(60); // Image drawn

      // Try different quality levels to meet size requirement
      let quality = 0.9;
      const maxBytes = maxSizeMB * 1024 * 1024;
      let attempts = 0;
      const maxAttempts = 5;
      
      const tryCompress = () => {
        attempts++;
        const progressPercent = 60 + (attempts / maxAttempts) * 30;
        onProgress?.(progressPercent);
        
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        const sizeInBytes = (dataUrl.length * 3) / 4;
        
        if (sizeInBytes <= maxBytes || quality <= 0.5) {
          console.log(`Image compressed: ${(sizeInBytes / 1024 / 1024).toFixed(2)}MB at ${Math.round(quality * 100)}% quality`);
          onProgress?.(100);
          resolve(dataUrl);
        } else {
          quality -= 0.1;
          tryCompress();
        }
      };

      tryCompress();
    };

    img.onerror = () => reject(new Error('Failed to load image for compression'));
    img.src = imageUrl;
  });
};

export const cropAndResizeImage = async (
  imageUrl: string,
  aspectRatio: '3x4' | '4x6',
  brightness: number = 0,
  contrast: number = 0,
  skinTone: number = 0
): Promise<string> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Could not get canvas context'));
        return;
      }

      // Calculate dimensions based on aspect ratio
      let targetWidth: number, targetHeight: number;
      
      if (aspectRatio === '3x4') {
        // 3x4 standard (e.g., 600x800)
        targetWidth = 600;
        targetHeight = 800;
      } else {
        // 4x6 standard (e.g., 800x1200)
        targetWidth = 800;
        targetHeight = 1200;
      }

      // Calculate crop dimensions to maintain aspect ratio
      const imgAspect = img.width / img.height;
      const targetAspect = targetWidth / targetHeight;
      
      let sx = 0, sy = 0, sWidth = img.width, sHeight = img.height;
      
      if (imgAspect > targetAspect) {
        // Image is wider, crop width
        sWidth = img.height * targetAspect;
        sx = (img.width - sWidth) / 2;
      } else {
        // Image is taller, crop height
        sHeight = img.width / targetAspect;
        sy = (img.height - sHeight) / 2;
      }

      canvas.width = targetWidth;
      canvas.height = targetHeight;

      // Draw image
      ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, targetWidth, targetHeight);

      // Apply adjustments
      if (brightness !== 0 || contrast !== 0 || skinTone !== 0) {
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;

        // Apply brightness and contrast
        const contrastFactor = (259 * (contrast + 255)) / (255 * (259 - contrast));
        
        for (let i = 0; i < data.length; i += 4) {
          // Apply contrast
          data[i] = contrastFactor * (data[i] - 128) + 128;
          data[i + 1] = contrastFactor * (data[i + 1] - 128) + 128;
          data[i + 2] = contrastFactor * (data[i + 2] - 128) + 128;

          // Apply brightness
          data[i] = Math.max(0, Math.min(255, data[i] + brightness));
          data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + brightness));
          data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + brightness));

          // Apply skin tone adjustment (warm/cool tones)
          if (skinTone !== 0) {
            // Detect skin tones (simple heuristic)
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            
            if (r > 95 && g > 40 && b > 20 && r > g && r > b) {
              // Likely skin pixel
              data[i] = Math.max(0, Math.min(255, r + skinTone * 0.3)); // Red
              data[i + 1] = Math.max(0, Math.min(255, g + skinTone * 0.15)); // Green
              data[i + 2] = Math.max(0, Math.min(255, b - skinTone * 0.1)); // Blue
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);
      }

      resolve(canvas.toDataURL('image/jpeg', 0.95));
    };

    img.onerror = () => reject(new Error('Failed to load image'));
    img.src = imageUrl;
  });
};
