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
