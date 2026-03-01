import { useState } from 'react';
import { Youtube, Download, Loader2 } from 'lucide-react';
import { downloadChannelData } from '../services/mongoApi';
import './YouTubeDownload.css';

function safeFileName(name) {
  if (!name || typeof name !== 'string') return 'channel';
  const cleaned = name.replace(/[^a-zA-Z0-9-_]/g, '_').slice(0, 80).replace(/_+/g, '_').replace(/^_|_$/g, '');
  return cleaned || 'channel';
}

export default function YouTubeDownload() {
  const [channelUrl, setChannelUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState('');
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    setError('');
    setResult(null);
    const url = channelUrl.trim();
    if (!url) {
      setError('Please enter a channel URL.');
      return;
    }
    const limit = Math.min(100, Math.max(1, parseInt(maxVideos, 10) || 10));
    setLoading(true);
    setProgress(10);
    try {
      const res = await downloadChannelData(url, limit);
      const payload =
        res.data && typeof res.data === 'object'
          ? res.data
          : Array.isArray(res.videos)
            ? { channelId: res.channelId, channelName: res.channelName, channelUrl: res.channelUrl, fetchedAt: res.fetchedAt, videos: res.videos }
            : null;
      if (!payload || !Array.isArray(payload.videos)) {
        throw new Error('No channel data received from server.');
      }
      setProgress(100);
      setResult({ channelName: payload.channelName, videoCount: payload.videos.length });
      const json = JSON.stringify(payload, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      const baseName = safeFileName(payload.channelName);
      const filename = `${baseName}_data.json`;
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (err) {
      setError(err.message || 'Download failed');
      setProgress(0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="youtube-download">
      <div className="youtube-download-card">
        <div className="youtube-download-header">
          <Youtube className="youtube-download-icon" size={28} />
          <h2>YouTube Channel Download</h2>
          <p>Fetch video metadata and transcripts, then save to a JSON file.</p>
        </div>

        <div className="youtube-download-form">
          <label>
            <span>Channel URL</span>
            <input
              type="text"
              placeholder="https://www.youtube.com/@channel or @handle"
              value={channelUrl}
              onChange={(e) => setChannelUrl(e.target.value)}
              disabled={loading}
            />
          </label>
          <label>
            <span>Max videos (1–100)</span>
            <input
              type="number"
              min={1}
              max={100}
              placeholder="10"
              value={maxVideos}
              onChange={(e) => setMaxVideos(e.target.value)}
              disabled={loading}
            />
          </label>

          <div className="youtube-download-progress-wrap">
            {(loading || progress === 100) && (
              <div className="youtube-download-progress">
                <div
                  className="youtube-download-progress-bar"
                  style={{ width: `${progress}%` }}
                />
                <span className="youtube-download-progress-text">
                  {loading ? 'Downloading…' : 'Done'}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="youtube-download-btn"
            onClick={handleDownload}
            disabled={loading}
          >
            {loading ? (
              <Loader2 size={18} className="spin" />
            ) : (
              <Download size={18} />
            )}
            Download Channel Data
          </button>
        </div>

        {error && <p className="youtube-download-error">{error}</p>}
        {result && (
          <div className="youtube-download-result">
            <p>Downloaded <strong>{safeFileName(result.channelName)}_data.json</strong> ({result.videoCount} videos).</p>
          </div>
        )}
      </div>
    </div>
  );
}
