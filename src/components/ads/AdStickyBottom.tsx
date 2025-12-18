import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AdUnit } from './AdUnit';

interface AdStickyBottomProps {
  className?: string;
}

export const AdStickyBottom = ({ className = '' }: AdStickyBottomProps) => {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <div className={`fixed bottom-0 left-0 right-0 z-50 bg-background border-t ${className}`}>
      <div className="relative flex justify-center items-center py-1">
        <AdUnit position="sticky_bottom" />
        <Button
          variant="ghost"
          size="icon"
          className="absolute right-2 top-1/2 -translate-y-1/2 h-6 w-6"
          onClick={() => setIsVisible(false)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};
