import { Play } from 'lucide-react';

export default function VideoCard({ videoUrl, title, thumbnailUrl }) {
  const openVideo = () => window.open(videoUrl, '_blank', 'noopener,noreferrer');

  return (
    <div className="tool-result-video-card" onClick={openVideo} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && openVideo()}>
      <div className="tool-result-video-thumb">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" />
        ) : (
          <div className="tool-result-video-placeholder" />
        )}
        <span className="tool-result-video-play">
          <Play size={28} fill="currentColor" />
        </span>
      </div>
      <div className="tool-result-video-title">{title || 'Video'}</div>
    </div>
  );
}
