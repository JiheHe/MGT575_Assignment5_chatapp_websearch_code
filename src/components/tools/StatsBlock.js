import { Download } from 'lucide-react';

export default function StatsBlock({ field, count, mean, median, std, min, max }) {
  const handleDownload = () => {
    const text = `Field: ${field}\nCount: ${count}\nMean: ${mean}\nMedian: ${median}\nStd: ${std}\nMin: ${min}\nMax: ${max}`;
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `stats-${field}-${Date.now()}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="tool-result-stats-wrap">
      <p className="tool-result-stats-label">Statistics: {field}</p>
      <table className="tool-result-stats-table">
        <tbody>
          <tr><td>Count</td><td>{count}</td></tr>
          <tr><td>Mean</td><td>{mean}</td></tr>
          <tr><td>Median</td><td>{median}</td></tr>
          <tr><td>Std Dev</td><td>{std}</td></tr>
          <tr><td>Min</td><td>{min}</td></tr>
          <tr><td>Max</td><td>{max}</td></tr>
        </tbody>
      </table>
      <button type="button" className="tool-result-btn" onClick={handleDownload} title="Download">
        <Download size={14} /> Download
      </button>
    </div>
  );
}
