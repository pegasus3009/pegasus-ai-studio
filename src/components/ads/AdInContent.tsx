import { AdUnit } from './AdUnit';

interface AdInContentProps {
  className?: string;
}

export const AdInContent = ({ className = '' }: AdInContentProps) => {
  return (
    <div className={`ad-in-content my-4 ${className}`}>
      <AdUnit position="in_content" />
    </div>
  );
};
