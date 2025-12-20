export interface AnimationEffect {
  id: string;
  name: string;
  nameVi: string;
  description: string;
  icon: string;
  duration: number; // seconds
  preview: string;
}

export interface VideoSettings {
  effect: AnimationEffect;
  duration: number;
  quality: 'low' | 'medium' | 'high';
  aspectRatio: '9:16' | '1:1' | '4:5';
  music?: string;
  showWatermark: boolean;
}

export interface ExportProgress {
  stage: 'preparing' | 'rendering' | 'encoding' | 'finalizing' | 'complete';
  progress: number;
  message: string;
}

export const ANIMATION_EFFECTS: AnimationEffect[] = [
  {
    id: 'ken-burns-zoom-in',
    name: 'Ken Burns Zoom In',
    nameVi: 'Phóng to từ từ',
    description: 'Slowly zoom into the image center',
    icon: '🔍',
    duration: 5,
    preview: 'scale(1) → scale(1.3)'
  },
  {
    id: 'ken-burns-zoom-out',
    name: 'Ken Burns Zoom Out',
    nameVi: 'Thu nhỏ từ từ',
    description: 'Slowly zoom out from the image',
    icon: '🔎',
    duration: 5,
    preview: 'scale(1.3) → scale(1)'
  },
  {
    id: 'pan-left',
    name: 'Pan Left',
    nameVi: 'Di chuyển trái',
    description: 'Smoothly pan from right to left',
    icon: '⬅️',
    duration: 4,
    preview: 'translateX(10%) → translateX(-10%)'
  },
  {
    id: 'pan-right',
    name: 'Pan Right',
    nameVi: 'Di chuyển phải',
    description: 'Smoothly pan from left to right',
    icon: '➡️',
    duration: 4,
    preview: 'translateX(-10%) → translateX(10%)'
  },
  {
    id: 'pan-up',
    name: 'Pan Up',
    nameVi: 'Di chuyển lên',
    description: 'Smoothly pan from bottom to top',
    icon: '⬆️',
    duration: 4,
    preview: 'translateY(10%) → translateY(-10%)'
  },
  {
    id: 'pan-down',
    name: 'Pan Down',
    nameVi: 'Di chuyển xuống',
    description: 'Smoothly pan from top to bottom',
    icon: '⬇️',
    duration: 4,
    preview: 'translateY(-10%) → translateY(10%)'
  },
  {
    id: 'zoom-pan-diagonal',
    name: 'Zoom + Pan Diagonal',
    nameVi: 'Phóng to chéo',
    description: 'Zoom while panning diagonally',
    icon: '↗️',
    duration: 5,
    preview: 'scale(1) + translate → scale(1.2)'
  },
  {
    id: 'pulse',
    name: 'Pulse Effect',
    nameVi: 'Hiệu ứng nhịp',
    description: 'Gentle pulsing zoom effect',
    icon: '💓',
    duration: 3,
    preview: 'scale(1) ↔ scale(1.05)'
  },
  {
    id: 'rotate-slow',
    name: 'Slow Rotate',
    nameVi: 'Xoay chậm',
    description: 'Gentle rotation effect',
    icon: '🔄',
    duration: 6,
    preview: 'rotate(0°) → rotate(5°)'
  },
  {
    id: 'parallax-3d',
    name: '3D Parallax',
    nameVi: 'Hiệu ứng 3D',
    description: '3D depth parallax effect',
    icon: '🎭',
    duration: 5,
    preview: 'perspective + rotate3d'
  },
  {
    id: 'glitch',
    name: 'Glitch Effect',
    nameVi: 'Hiệu ứng nhiễu',
    description: 'Trendy glitch animation',
    icon: '📺',
    duration: 3,
    preview: 'RGB split + shake'
  },
  {
    id: 'fade-zoom',
    name: 'Fade + Zoom',
    nameVi: 'Mờ dần + Phóng to',
    description: 'Fade in while zooming',
    icon: '✨',
    duration: 4,
    preview: 'opacity(0→1) + scale(0.9→1.1)'
  }
];

export const ASPECT_RATIOS = [
  { id: '9:16', name: 'TikTok/Reels', width: 1080, height: 1920 },
  { id: '1:1', name: 'Instagram', width: 1080, height: 1080 },
  { id: '4:5', name: 'Instagram Portrait', width: 1080, height: 1350 }
] as const;

export const QUALITY_SETTINGS = {
  low: { fps: 24, bitrate: 2000000 },
  medium: { fps: 30, bitrate: 5000000 },
  high: { fps: 60, bitrate: 10000000 }
} as const;
