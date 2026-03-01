import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Maximize2, Download, ImageOff } from 'lucide-react';

export default function ImageResult({ imageData, mimeType = 'image/png', placeholder }) {
  const [modalOpen, setModalOpen] = useState(false);
  const src = imageData ? `data:${mimeType};base64,${imageData}` : null;
  if (!src) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = src;
    a.download = 'generated-image-' + Date.now() + '.png';
    a.click();
  };

  // Backend returns a 1x1 stub when no real image API is connected; show a clear message instead of a stretched pixel.
  if (placeholder) {
    return (
      <div className="tool-result-image-wrap tool-result-placeholder-block">
        <div className="tool-result-placeholder-inner">
          <ImageOff size={32} className="tool-result-placeholder-icon" />
          <p className="tool-result-placeholder-title">No image generated</p>
          <p className="tool-result-placeholder-desc">The image service is in placeholder mode. Connect a real API (e.g. Imagen) in <code>server/index.js</code> to generate images.</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="tool-result-image-wrap">
        <img src={src} alt="Generated" className="tool-result-image" onClick={() => setModalOpen(true)} />
        <div className="tool-result-actions">
          <button type="button" className="tool-result-btn" onClick={() => setModalOpen(true)} title="Enlarge">
            <Maximize2 size={16} />
          </button>
          <button type="button" className="tool-result-btn" onClick={handleDownload} title="Download">
            <Download size={16} />
          </button>
        </div>
      </div>
      {modalOpen && createPortal(
        (
          <div className="tool-modal-overlay" onClick={() => setModalOpen(false)} role="dialog" aria-modal="true" aria-label="Enlarged image">
            <button type="button" className="tool-modal-close" onClick={() => setModalOpen(false)} aria-label="Close">×</button>
            <div className="tool-modal-content" onClick={(e) => e.stopPropagation()}>
              <img src={src} alt="Generated enlarged" className="tool-modal-image" />
            </div>
          </div>
        ),
        document.body
      )}
    </>
  );
}
