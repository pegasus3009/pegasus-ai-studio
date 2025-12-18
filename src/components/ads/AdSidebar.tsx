import { AdUnit } from './AdUnit';

interface AdSidebarProps {
  side: 'left' | 'right';
  className?: string;
}

export const AdSidebar = ({ side, className = '' }: AdSidebarProps) => {
  const position = side === 'left' ? 'sidebar_left' : 'sidebar_right';
  
  return (
    <div className={`ad-sidebar sticky top-20 ${className}`}>
      <AdUnit position={position} />
    </div>
  );
};
