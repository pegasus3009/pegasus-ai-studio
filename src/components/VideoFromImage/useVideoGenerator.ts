import { useState, useCallback, useRef } from 'react';
import { VideoSettings, ExportProgress, QUALITY_SETTINGS, ASPECT_RATIOS } from './types';

export function useVideoGenerator() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameRef = useRef<number>(0);

  const getTransformForEffect = (effectId: string, progress: number): string => {
    const t = progress; // 0 to 1
    
    switch (effectId) {
      case 'ken-burns-zoom-in':
        return `scale(${1 + t * 0.3})`;
      case 'ken-burns-zoom-out':
        return `scale(${1.3 - t * 0.3})`;
      case 'pan-left':
        return `translateX(${10 - t * 20}%) scale(1.1)`;
      case 'pan-right':
        return `translateX(${-10 + t * 20}%) scale(1.1)`;
      case 'pan-up':
        return `translateY(${10 - t * 20}%) scale(1.1)`;
      case 'pan-down':
        return `translateY(${-10 + t * 20}%) scale(1.1)`;
      case 'zoom-pan-diagonal':
        return `scale(${1 + t * 0.2}) translate(${-5 + t * 10}%, ${-5 + t * 10}%)`;
      case 'pulse':
        const pulseScale = 1 + Math.sin(t * Math.PI * 4) * 0.05;
        return `scale(${pulseScale})`;
      case 'rotate-slow':
        return `rotate(${t * 5}deg) scale(1.15)`;
      case 'parallax-3d':
        return `perspective(1000px) rotateY(${-2 + t * 4}deg) scale(1.1)`;
      case 'glitch':
        const glitchOffset = Math.random() > 0.9 ? Math.random() * 5 - 2.5 : 0;
        return `translate(${glitchOffset}px, ${glitchOffset}px) scale(1.05)`;
      case 'fade-zoom':
        return `scale(${0.95 + t * 0.15})`;
      default:
        return 'scale(1)';
    }
  };

  const generateVideo = useCallback(async (
    imageUrl: string,
    settings: VideoSettings
  ): Promise<Blob | null> => {
    setIsGenerating(true);
    setProgress({ stage: 'preparing', progress: 0, message: 'Đang chuẩn bị...' });

    try {
      // Load image
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = reject;
        image.src = imageUrl;
      });

      setProgress({ stage: 'preparing', progress: 20, message: 'Đã tải ảnh...' });

      // Get dimensions based on aspect ratio
      const aspectRatio = ASPECT_RATIOS.find(r => r.id === settings.aspectRatio) || ASPECT_RATIOS[0];
      const width = aspectRatio.width;
      const height = aspectRatio.height;

      // Create canvas
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d')!;
      canvasRef.current = canvas;

      // Quality settings
      const qualityConfig = QUALITY_SETTINGS[settings.quality];
      const fps = qualityConfig.fps;
      const totalFrames = Math.floor(settings.duration * fps);
      
      setProgress({ stage: 'rendering', progress: 25, message: 'Đang render video...' });

      // Check for MediaRecorder support
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') 
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
          ? 'video/webm;codecs=vp8'
          : 'video/webm';

      const stream = canvas.captureStream(fps);
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: qualityConfig.bitrate
      });

      const chunks: Blob[] = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      const recordingPromise = new Promise<Blob>((resolve) => {
        mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: 'video/webm' });
          resolve(blob);
        };
      });

      mediaRecorder.start();

      // Render frames
      for (let frame = 0; frame <= totalFrames; frame++) {
        const t = frame / totalFrames;
        
        // Clear canvas
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);

        // Save context for transformations
        ctx.save();
        ctx.translate(width / 2, height / 2);

        // Apply effect transform
        const transform = getTransformForEffect(settings.effect.id, t);
        
        // Parse and apply transform
        const scaleMatch = transform.match(/scale\(([\d.]+)\)/);
        const translateXMatch = transform.match(/translateX\(([-\d.]+)%\)/);
        const translateYMatch = transform.match(/translateY\(([-\d.]+)%\)/);
        const rotateMatch = transform.match(/rotate\(([-\d.]+)deg\)/);

        const scale = scaleMatch ? parseFloat(scaleMatch[1]) : 1;
        const translateX = translateXMatch ? (parseFloat(translateXMatch[1]) / 100) * width : 0;
        const translateY = translateYMatch ? (parseFloat(translateYMatch[1]) / 100) * height : 0;
        const rotate = rotateMatch ? (parseFloat(rotateMatch[1]) * Math.PI) / 180 : 0;

        ctx.translate(translateX, translateY);
        ctx.rotate(rotate);
        ctx.scale(scale, scale);

        // Calculate image dimensions to cover canvas
        const imgAspect = img.width / img.height;
        const canvasAspect = width / height;
        let drawWidth, drawHeight;

        if (imgAspect > canvasAspect) {
          drawHeight = height;
          drawWidth = height * imgAspect;
        } else {
          drawWidth = width;
          drawHeight = width / imgAspect;
        }

        // Apply fade effect if needed
        if (settings.effect.id === 'fade-zoom') {
          ctx.globalAlpha = Math.min(1, t * 2);
        }

        // Glitch effect - RGB shift
        if (settings.effect.id === 'glitch' && Math.random() > 0.85) {
          // Red channel offset
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(255, 0, 0, 0.1)';
          ctx.fillRect(-drawWidth/2 + 3, -drawHeight/2, drawWidth, drawHeight);
        }

        // Draw image centered
        ctx.drawImage(img, -drawWidth / 2, -drawHeight / 2, drawWidth, drawHeight);

        ctx.restore();

        // Add watermark if enabled
        if (settings.showWatermark) {
          ctx.save();
          ctx.font = 'bold 24px Arial';
          ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
          ctx.textAlign = 'right';
          ctx.fillText('Pegasus AI', width - 20, height - 20);
          ctx.restore();
        }

        // Update progress
        const renderProgress = 25 + (frame / totalFrames) * 60;
        setProgress({ 
          stage: 'rendering', 
          progress: renderProgress, 
          message: `Đang render frame ${frame + 1}/${totalFrames + 1}...` 
        });

        // Wait for next frame timing
        await new Promise(resolve => setTimeout(resolve, 1000 / fps));
      }

      setProgress({ stage: 'encoding', progress: 90, message: 'Đang encode video...' });
      mediaRecorder.stop();

      const blob = await recordingPromise;
      
      setProgress({ stage: 'finalizing', progress: 95, message: 'Đang hoàn tất...' });
      
      // Small delay to ensure encoding is complete
      await new Promise(resolve => setTimeout(resolve, 500));
      
      setProgress({ stage: 'complete', progress: 100, message: 'Hoàn tất!' });
      setVideoBlob(blob);
      
      return blob;
    } catch (error) {
      console.error('Video generation error:', error);
      setProgress(null);
      throw error;
    } finally {
      setIsGenerating(false);
    }
  }, []);

  const downloadVideo = useCallback((blob: Blob, filename: string = 'ai-video.webm') => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, []);

  const reset = useCallback(() => {
    setVideoBlob(null);
    setProgress(null);
    setIsGenerating(false);
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
  }, []);

  return {
    isGenerating,
    progress,
    videoBlob,
    generateVideo,
    downloadVideo,
    reset
  };
}
