import { useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Maximize2, Download } from 'lucide-react';

export default function MetricVsTimeChart({ data, metricField, timeField }) {
  const [modalOpen, setModalOpen] = useState(false);
  const chartRef = useRef(null);

  if (!data || !data.length) return null;

  const formatTime = (v) => {
    if (!v) return '';
    const d = new Date(v);
    return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString([], { month: 'short', day: 'numeric', year: '2-digit' });
  };

  const handleDownload = () => {
    const wrap = chartRef.current;
    const svg = wrap?.querySelector('svg');
    if (svg) {
      try {
        const clone = svg.cloneNode(true);
        const w = 800;
        const h = 450;
        clone.setAttribute('width', w);
        clone.setAttribute('height', h);
        const svgStr = new XMLSerializer().serializeToString(clone);
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = 'rgba(15,15,35,0.98)';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const a = document.createElement('a');
          a.href = canvas.toDataURL('image/png');
          a.download = `chart-${metricField}-vs-${timeField}.png`;
          a.click();
        };
        img.onerror = () => fallbackCsv();
        img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgStr)));
      } catch {
        fallbackCsv();
      }
    } else {
      fallbackCsv();
    }
  };

  const fallbackCsv = () => {
    const dataStr = 'data:text/csv;charset=utf-8,' + [
      [timeField, metricField].join(','),
      ...data.map((r) => [r.time, r[metricField]].join(',')),
    ].join('\n');
    const a = document.createElement('a');
    a.href = encodeURI(dataStr);
    a.download = 'chart-' + metricField + '-vs-' + timeField + '.csv';
    a.click();
  };

  const chartEl = (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 24 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
        <XAxis dataKey="time" tickFormatter={formatTime} tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 11 }} axisLine={{ stroke: 'rgba(255,255,255,0.12)' }} tickLine={false} />
        <YAxis tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 11 }} axisLine={false} tickLine={false} width={58} />
        <Tooltip contentStyle={{ background: 'rgba(15,15,35,0.92)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10, color: '#e2e8f0' }} labelFormatter={formatTime} />
        <Line type="monotone" dataKey={metricField} stroke="#818cf8" strokeWidth={2} dot={{ r: 3 }} name={metricField} />
      </LineChart>
    </ResponsiveContainer>
  );

  return (
    <>
      <div className="tool-result-chart-wrap metric-vs-time-chart" ref={chartRef}>
        <p className="tool-result-chart-label">{metricField} vs {timeField}</p>
        <div className="tool-result-chart-clickable" onClick={() => setModalOpen(true)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setModalOpen(true)} aria-label="Click to enlarge chart">
          {chartEl}
        </div>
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
          <div className="tool-modal-overlay" onClick={() => setModalOpen(false)} role="dialog" aria-modal="true" aria-label="Enlarged chart">
            <button type="button" className="tool-modal-close" onClick={() => setModalOpen(false)} aria-label="Close">×</button>
            <div className="tool-modal-content tool-modal-chart" onClick={(e) => e.stopPropagation()}>
              <div className="metric-vs-time-modal-chart-wrap" style={{ width: 'min(90vw, 720px)', height: 'min(85vh, 460px)' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data} margin={{ top: 12, right: 20, left: 16, bottom: 28 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" vertical={false} />
                    <XAxis dataKey="time" tickFormatter={formatTime} tick={{ fill: 'rgba(255,255,255,0.6)', fontSize: 12 }} />
                    <YAxis tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 12 }} axisLine={false} tickLine={false} width={72} tickFormatter={(v) => (v >= 1e6 ? (v / 1e6) + 'M' : v >= 1e3 ? (v / 1e3) + 'k' : v)} />
                    <Tooltip contentStyle={{ background: 'rgba(15,15,35,0.92)', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 10 }} labelFormatter={formatTime} />
                    <Line type="monotone" dataKey={metricField} stroke="#818cf8" strokeWidth={2} dot={{ r: 4 }} name={metricField} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        ),
        document.body
      )}
    </>
  );
}
