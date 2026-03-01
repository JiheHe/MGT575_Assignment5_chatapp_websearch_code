// ── YouTube / JSON tool declarations for Gemini ─────────────────────────────

export const YOUTUBE_TOOL_DECLARATIONS = [
  {
    name: 'generateImage',
    description:
      'Generate an image from a text prompt and an optional anchor/reference image. Use when the user asks to create, generate, or visualize an image based on a description or to modify/transform an existing image.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: {
          type: 'STRING',
          description: 'Detailed text description of the image to generate.',
        },
        anchorImageData: {
          type: 'STRING',
          description: 'Optional base64-encoded image data to use as reference or anchor for generation. Omit if generating from text only.',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Plot a numeric metric (e.g. viewCount, likeCount, commentCount) vs. time (e.g. releaseDate) from the loaded YouTube channel JSON data. Use when the user asks for a chart, graph, or visualization of metrics over time.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metricField: {
          type: 'STRING',
          description: 'Name of the numeric field to plot (e.g. viewCount, likeCount, commentCount, durationSeconds).',
        },
        timeField: {
          type: 'STRING',
          description: 'Name of the date/time field for the X axis (default: releaseDate).',
        },
      },
      required: ['metricField'],
    },
  },
  {
    name: 'play_video',
    description:
      'Return a video from the loaded channel data so the user can play it. Use for queries like "play the most viewed video", "play the 3rd video", "open the first one", "play the video with the most likes".',
    parameters: {
      type: 'OBJECT',
      properties: {
        which: {
          type: 'STRING',
          description: 'Which video: "most viewed", "least viewed", "1st", "2nd", "3rd", "first", "last", "most liked", "most comments", etc.',
        },
      },
      required: ['which'],
    },
  },
  {
    name: 'compute_stats_json',
    description:
      'Compute descriptive statistics (Mean, Median, Std Dev, Min, Max) for a numeric field in the loaded JSON/YouTube channel data. Use when the user asks for stats, average, median, or distribution of a metric.',
    parameters: {
      type: 'OBJECT',
      properties: {
        field: {
          type: 'STRING',
          description: 'Numeric field name (e.g. viewCount, likeCount, commentCount, durationSeconds).',
        },
      },
      required: ['field'],
    },
  },
];

// ── Helpers ──────────────────────────────────────────────────────────────────

const numericValues = (rows, col) =>
  rows.map((r) => parseFloat(r[col])).filter((v) => !isNaN(v));

const median = (sorted) =>
  sorted.length % 2 === 0
    ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : sorted[Math.floor(sorted.length / 2)];

const fmt = (n) => (n != null && typeof n === 'number' ? +n.toFixed(4) : n);

function resolveField(rows, name) {
  if (!rows.length || !name) return name;
  const keys = Object.keys(rows[0]);
  if (keys.includes(name)) return name;
  const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, '');
  const target = norm(name);
  return keys.find((k) => norm(k) === target) || name;
}

// ── Execute YouTube/JSON tools (client-side except generateImage) ────────────

const TOOL_NAMES = ['compute_stats_json', 'plot_metric_vs_time', 'play_video', 'generateImage'];

function normalizeToolName(name) {
  if (!name || typeof name !== 'string') return name;
  const lower = name.trim().toLowerCase();
  return TOOL_NAMES.find((t) => t.toLowerCase() === lower) || name;
}

export async function executeYouTubeTool(toolName, args, jsonRows, generateImageApi) {
  const rows = Array.isArray(jsonRows) ? jsonRows : [];
  const availableFields = rows.length ? Object.keys(rows[0]) : [];
  const normalizedName = normalizeToolName(toolName);

  switch (normalizedName) {
    case 'compute_stats_json': {
      const field = resolveField(rows, args.field);
      const vals = numericValues(rows, field);
      if (!vals.length)
        return { error: `No numeric values for "${field}". Available: ${availableFields.join(', ')}` };
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const sorted = [...vals].sort((a, b) => a - b);
      const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
      return {
        _toolType: 'compute_stats_json',
        field,
        count: vals.length,
        mean: fmt(mean),
        median: fmt(median(sorted)),
        std: fmt(Math.sqrt(variance)),
        min: Math.min(...vals),
        max: Math.max(...vals),
      };
    }

    case 'plot_metric_vs_time': {
      if (!rows.length)
        return { error: 'No channel data loaded. Please attach a JSON file or use YouTube Channel Download first, then ask for the plot again.' };
      const metricField = resolveField(rows, args.metricField);
      const timeField = resolveField(rows, args.timeField || 'releaseDate');
      const vals = numericValues(rows, metricField);
      if (!vals.length)
        return { error: `No numeric values for "${metricField}". Available fields: ${availableFields.join(', ')}. Use one of these exact names.` };
      const data = rows
        .map((r) => ({
          time: r[timeField] || '',
          [metricField]: parseFloat(r[metricField]),
        }))
        .filter((d) => !isNaN(d[metricField]))
        .sort((a, b) => String(a.time).localeCompare(String(b.time)));
      return {
        _chartType: 'metric_vs_time',
        data,
        metricField,
        timeField,
      };
    }

    case 'play_video': {
      const which = String(args.which || '').trim().toLowerCase();
      let sorted = [...rows];
      const ordMatch = which.match(/(\d+)(st|nd|rd|th)?/);
      const byOrdinal = ordMatch ? parseInt(ordMatch[1], 10) : null;
      const byTitle = which && !byOrdinal && !/^(most|least|first|last|1st|2nd|3rd)/.test(which) ? which : null;

      if (byTitle) {
        const titleLower = byTitle.replace(/^(play|open)\s+(the\s+)?/i, '').trim();
        const found = rows.find((r) => (r.title || '').toLowerCase().includes(titleLower));
        if (found) {
          return {
            _toolType: 'play_video',
            videoUrl: found.videoUrl || `https://www.youtube.com/watch?v=${found.videoId}`,
            title: found.title || 'Video',
            thumbnailUrl: found.thumbnailUrl || '',
          };
        }
      }

      if (/\b(most|highest|top|first)\s*(viewed|views?)\b/.test(which) || which === 'most viewed') {
        sorted.sort((a, b) => (parseFloat(b.viewCount) || 0) - (parseFloat(a.viewCount) || 0));
      } else if (/\b(least|lowest|bottom)\s*(viewed|views?)\b/.test(which) || which === 'least viewed') {
        sorted.sort((a, b) => (parseFloat(a.viewCount) || 0) - (parseFloat(b.viewCount) || 0));
      } else if (/\bmost\s*likes?\b/.test(which) || which === 'most liked') {
        sorted.sort((a, b) => (parseFloat(b.likeCount) || 0) - (parseFloat(a.likeCount) || 0));
      } else if (/\bmost\s*comments?\b/.test(which)) {
        sorted.sort((a, b) => (parseFloat(b.commentCount) || 0) - (parseFloat(a.commentCount) || 0));
      } else if (/\blast\b/.test(which)) {
        sorted = sorted.reverse();
      }
      const ord = byOrdinal || 1;
      const idx = Math.min(ord - 1, sorted.length - 1);
      const video = sorted[Math.max(0, idx)];
      if (!video) return { error: 'No video found in loaded data.' };
      return {
        _toolType: 'play_video',
        videoUrl: video.videoUrl || `https://www.youtube.com/watch?v=${video.videoId}`,
        title: video.title || 'Video',
        thumbnailUrl: video.thumbnailUrl || '',
      };
    }

    case 'generateImage': {
      if (!generateImageApi) return { error: 'Image generation not configured.' };
      const prompt = (args && args.prompt) != null ? String(args.prompt) : '';
      if (!prompt.trim()) return { error: 'generateImage requires a non-empty "prompt" parameter.' };
      try {
        const result = await generateImageApi(prompt, (args && args.anchorImageData) || null);
        return { _toolType: 'generateImage', imageData: result.imageData, mimeType: result.mimeType || 'image/png', placeholder: result.placeholder };
      } catch (err) {
        return { error: err.message || 'Image generation failed.' };
      }
    }

    default:
      return { error: `Unknown tool: "${toolName}". Available: ${TOOL_NAMES.join(', ')}.` };
  }
}
