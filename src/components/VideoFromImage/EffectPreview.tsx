import { useState, useEffect, useRef } from 'react';
import { AnimationEffect } from './types';
import { cn } from '@/lib/utils';

interface EffectPreviewProps {
  imageUrl: string;
  effect: AnimationEffect;
  isPlaying: boolean;
  aspectRatio: '9:16' | '1:1' | '4:5';
  className?: string;
}

export function EffectPreview({ 
  imageUrl, 
  effect, 
  isPlaying, 
  aspectRatio,
  className 
}: EffectPreviewProps) {
  const [animationProgress, setAnimationProgress] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const animationRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!isPlaying) {
      setAnimationProgress(0);
      return;
    }

    startTimeRef.current = performance.now();
    
    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTimeRef.current;
      const duration = effect.duration * 1000;
      const progress = (elapsed % duration) / duration;
      
      setAnimationProgress(progress);
      animationRef.current = requestAnimationFrame(animate);
    };

    animationRef.current = requestAnimationFrame(animate);

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isPlaying, effect.duration]);

  const getTransformStyle = (): React.CSSProperties => {
    const t = animationProgress;
    
    switch (effect.id) {
      case 'ken-burns-zoom-in':
        return { transform: `scale(${1 + t * 0.3})` };
      case 'ken-burns-zoom-out':
        return { transform: `scale(${1.3 - t * 0.3})` };
      case 'pan-left':
        return { transform: `translateX(${10 - t * 20}%) scale(1.1)` };
      case 'pan-right':
        return { transform: `translateX(${-10 + t * 20}%) scale(1.1)` };
      case 'pan-up':
        return { transform: `translateY(${10 - t * 20}%) scale(1.1)` };
      case 'pan-down':
        return { transform: `translateY(${-10 + t * 20}%) scale(1.1)` };
      case 'zoom-pan-diagonal':
        return { transform: `scale(${1 + t * 0.2}) translate(${-5 + t * 10}%, ${-5 + t * 10}%)` };
      case 'pulse':
        const pulseScale = 1 + Math.sin(t * Math.PI * 4) * 0.05;
        return { transform: `scale(${pulseScale})` };
      case 'rotate-slow':
        return { transform: `rotate(${t * 5}deg) scale(1.15)` };
      case 'parallax-3d':
        return { 
          transform: `perspective(1000px) rotateY(${-2 + t * 4}deg) scale(1.1)`,
          transformStyle: 'preserve-3d'
        };
      case 'glitch':
        const glitchX = Math.random() > 0.9 ? Math.random() * 5 - 2.5 : 0;
        const glitchY = Math.random() > 0.9 ? Math.random() * 5 - 2.5 : 0;
        return { 
          transform: `translate(${glitchX}px, ${glitchY}px) scale(1.05)`,
          filter: Math.random() > 0.9 ? 'hue-rotate(90deg)' : 'none'
        };
      case 'fade-zoom':
        return { 
          transform: `scale(${0.95 + t * 0.15})`,
          opacity: Math.min(1, t * 2)
        };
      default:
        return { transform: 'scale(1)' };
    }
  };

  const aspectRatioClass = {
    '9:16': 'aspect-[9/16]',
    '1:1': 'aspect-square',
    '4:5': 'aspect-[4/5]'
  }[aspectRatio];

  return (
    <div 
      ref={containerRef}
      className={cn(
        "relative overflow-hidden rounded-xl bg-black",
        aspectRatioClass,
        className
      )}
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <img
          src={imageUrl}
          alt="Preview"
          className="w-full h-full object-cover will-change-transform"
          style={{
            ...getTransformStyle(),
            transition: isPlaying ? 'none' : 'transform 0.3s ease-out'
          }}
        />
      </div>
      
      {/* Glitch overlay for glitch effect */}
      {effect.id === 'glitch' && isPlaying && (
        <>
          <div 
            className="absolute inset-0 pointer-events-none mix-blend-screen"
            style={{
              background: Math.random() > 0.9 
                ? `linear-gradient(${Math.random() * 180}deg, rgba(255,0,0,0.3), transparent)` 
                : 'none'
            }}
          />
          <div className="absolute inset-0 pointer-events-none bg-scanlines opacity-20" />
        </>
      )}

      {/* Effect indicator */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
        <div className="bg-black/60 backdrop-blur-sm rounded-full px-3 py-1 text-xs text-white flex items-center gap-2">
          <span>{effect.icon}</span>
          <span>{effect.nameVi}</span>
        </div>
        {isPlaying && (
          <div className="bg-red-500 rounded-full px-2 py-1 text-xs text-white flex items-center gap-1 animate-pulse">
            <div className="w-2 h-2 rounded-full bg-white" />
            <span>REC</span>
          </div>
        )}
      </div>

      {/* Progress bar */}
      {isPlaying && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
          <div 
            className="h-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all"
            style={{ width: `${animationProgress * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}
