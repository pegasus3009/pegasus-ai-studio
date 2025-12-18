import { AdUnit } from './AdUnit';

interface AdBannerProps {
  position: 'header' | 'footer';
  className?: string;
}

export const AdBanner = ({ position, className = '' }: AdBannerProps) => {
  return (
    <div className={`ad-banner py-2 flex justify-center bg-muted/30 ${className}`}>
      <AdUnit position={position} />
    </div>
  );
};
