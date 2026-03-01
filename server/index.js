const dns = require('node:dns');
dns.setServers(['1.1.1.1', '8.8.8.8']);  // fixed from googling btw; AI not helpful.

require('dotenv').config();
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const { YoutubeTranscript } = require('youtube-transcript');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const URI =
  process.env.MONGODB_URI ||
  process.env.REACT_APP_MONGODB_URI ||
  process.env.REACT_APP_MONGO_URI;
const DB = 'chatapp';

let db;

async function connect() {
  if (!URI) {
    console.error('No MongoDB URI found. Set MONGODB_URI or REACT_APP_MONGODB_URI in .env');
    throw new Error('MONGODB_URI required');
  }
  const client = await MongoClient.connect(URI);
  db = client.db(DB);
  console.log('MongoDB connected');
}

app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family:sans-serif;padding:2rem;background:#00356b;color:white;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0">
        <div style="text-align:center">
          <h1>Chat API Server</h1>
          <p>Backend is running. Use the React app at <a href="http://localhost:3000" style="color:#ffd700">localhost:3000</a></p>
          <p><a href="/api/status" style="color:#ffd700">Check DB status</a></p>
        </div>
      </body>
    </html>
  `);
});

app.get('/api/status', async (req, res) => {
  try {
    const usersCount = await db.collection('users').countDocuments();
    const sessionsCount = await db.collection('sessions').countDocuments();
    res.json({ usersCount, sessionsCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Users ────────────────────────────────────────────────────────────────────

app.post('/api/users', async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = String(username).trim().toLowerCase();
    const existing = await db.collection('users').findOne({ username: name });
    if (existing) return res.status(400).json({ error: 'Username already exists' });
    const hashed = await bcrypt.hash(password, 10);
    await db.collection('users').insertOne({
      username: name,
      password: hashed,
      email: email ? String(email).trim().toLowerCase() : null,
      firstName: firstName ? String(firstName).trim() : null,
      lastName: lastName ? String(lastName).trim() : null,
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = username.trim().toLowerCase();
    const user = await db.collection('users').findOne({ username: name });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid password' });
    res.json({
      ok: true,
      username: name,
      firstName: user.firstName || null,
      lastName: user.lastName || null,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Sessions ─────────────────────────────────────────────────────────────────

app.get('/api/sessions', async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'username required' });
    const sessions = await db
      .collection('sessions')
      .find({ username })
      .sort({ createdAt: -1 })
      .toArray();
    res.json(
      sessions.map((s) => ({
        id: s._id.toString(),
        agent: s.agent || null,
        title: s.title || null,
        createdAt: s.createdAt,
        messageCount: (s.messages || []).length,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { username, agent } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });
    const { title } = req.body;
    const result = await db.collection('sessions').insertOne({
      username,
      agent: agent || null,
      title: title || null,
      createdAt: new Date().toISOString(),
      messages: [],
    });
    res.json({ id: result.insertedId.toString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sessions/:id', async (req, res) => {
  try {
    await db.collection('sessions').deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sessions/:id/title', async (req, res) => {
  try {
    const { title } = req.body;
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { title } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Messages ─────────────────────────────────────────────────────────────────

app.post('/api/messages', async (req, res) => {
  try {
    const { session_id, role, content, imageData, charts, toolCalls, csvName, jsonName, jsonItemCount } = req.body;
    if (!session_id || !role || content === undefined)
      return res.status(400).json({ error: 'session_id, role, content required' });
    const msg = {
      role,
      content,
      timestamp: new Date().toISOString(),
      ...(imageData && {
        imageData: Array.isArray(imageData) ? imageData : [imageData],
      }),
      ...(charts?.length && { charts }),
      ...(toolCalls?.length && { toolCalls }),
      ...(csvName && { csvName }),
      ...(jsonName && { jsonName }),
      ...(jsonItemCount != null && { jsonItemCount }),
    };
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(session_id) },
      { $push: { messages: msg } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', async (req, res) => {
  try {
    const { session_id } = req.query;
    if (!session_id) return res.status(400).json({ error: 'session_id required' });
    const doc = await db
      .collection('sessions')
      .findOne({ _id: new ObjectId(session_id) });
    const raw = doc?.messages || [];
    const msgs = raw.map((m, i) => {
      const arr = m.imageData
        ? Array.isArray(m.imageData)
          ? m.imageData
          : [m.imageData]
        : [];
      return {
        id: `${doc._id}-${i}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        images: arr.length
          ? arr.map((img) => ({ data: img.data, mimeType: img.mimeType }))
          : undefined,
        charts: m.charts?.length ? m.charts : undefined,
        toolCalls: m.toolCalls?.length ? m.toolCalls : undefined,
        csvName: m.csvName || undefined,
        jsonName: m.jsonName || undefined,
        jsonItemCount: m.jsonItemCount,
      };
    });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── YouTube Channel Download ──────────────────────────────────────────────────

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || process.env.REACT_APP_YOUTUBE_API_KEY;
function parseDuration(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const h = parseInt(match[1] || '0', 10);
  const m = parseInt(match[2] || '0', 10);
  const s = parseInt(match[3] || '0', 10);
  return h * 3600 + m * 60 + s;
}

async function getChannelIdFromUrl(channelUrl, apiKey) {
  const trimmed = String(channelUrl).trim();
  let handle = null;
  if (trimmed.includes('youtube.com/c/') || trimmed.includes('youtube.com/@')) {
    const m = trimmed.match(/(?:@|\/c\/)([^/?]+)/);
    handle = m ? m[1] : null;
  } else if (trimmed.startsWith('@')) {
    handle = trimmed.slice(1).split(/[\s/]/)[0];
  }
  if (!handle) return null;
  const url = `https://www.googleapis.com/youtube/v3/channels?part=id,contentDetails&forHandle=${encodeURIComponent(handle)}&key=${apiKey}`;
  const res = await fetch(url);
  const data = await res.json();
  const channel = data.items?.[0];
  return channel ? channel.id : null;
}

async function getTranscript(videoId) {
  try {
    const transcript = await YoutubeTranscript.fetchTranscript(videoId);
    return transcript.map((t) => t.text).join(' ');
  } catch {
    return null;
  }
}

app.post('/api/youtube/channel', async (req, res) => {
  try {
    if (!YOUTUBE_API_KEY) {
      return res.status(503).json({ error: 'YouTube API key not configured. Set YOUTUBE_API_KEY or REACT_APP_YOUTUBE_API_KEY in .env' });
    }
    const { channelUrl, maxVideos = 10 } = req.body;
    if (!channelUrl) return res.status(400).json({ error: 'channelUrl required' });
    const limit = Math.min(100, Math.max(1, parseInt(maxVideos, 10) || 10));

    const channelId = await getChannelIdFromUrl(channelUrl, YOUTUBE_API_KEY);
    if (!channelId) {
      return res.status(400).json({ error: 'Could not resolve channel. Use a URL like https://youtube.com/@handle or @handle' });
    }

    const channelRes = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails&id=${channelId}&key=${YOUTUBE_API_KEY}`
    );
    const channelData = await channelRes.json();
    const uploadsId = channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsId) return res.status(400).json({ error: 'Could not get uploads playlist' });

    const videoIds = [];
    let nextPageToken = '';
    do {
      const listUrl = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&playlistId=${uploadsId}&maxResults=50&key=${YOUTUBE_API_KEY}${nextPageToken ? `&pageToken=${nextPageToken}` : ''}`;
      const listRes = await fetch(listUrl);
      const listData = await listRes.json();
      for (const item of listData.items || []) {
        const id = item.snippet?.resourceId?.videoId;
        if (id) videoIds.push(id);
        if (videoIds.length >= limit) break;
      }
      nextPageToken = listData.nextPageToken || '';
      if (videoIds.length >= limit) break;
    } while (nextPageToken);

    const ids = videoIds.slice(0, limit);
    const detailsUrl = `https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,statistics&id=${ids.join(',')}&key=${YOUTUBE_API_KEY}`;
    const detailsRes = await fetch(detailsUrl);
    const detailsData = await detailsRes.json();

    const videos = [];
    for (let i = 0; i < (detailsData.items || []).length; i++) {
      const v = detailsData.items[i];
      const vid = v.id;
      const snippet = v.snippet || {};
      const stat = v.statistics || {};
      const transcript = await getTranscript(vid);
      videos.push({
        videoId: vid,
        title: snippet.title || '',
        description: (snippet.description || '').slice(0, 5000),
        transcript: transcript || '',
        durationSeconds: parseDuration(v.contentDetails?.duration),
        releaseDate: snippet.publishedAt || null,
        viewCount: parseInt(stat.viewCount, 10) || 0,
        likeCount: parseInt(stat.likeCount, 10) || 0,
        commentCount: parseInt(stat.commentCount, 10) || 0,
        videoUrl: `https://www.youtube.com/watch?v=${vid}`,
        thumbnailUrl: snippet.thumbnails?.medium?.url || snippet.thumbnails?.default?.url || '',
      });
    }

    const channelName = channelData.items?.[0]?.snippet?.title || 'Channel';
    const payload = { channelId, channelName, channelUrl, fetchedAt: new Date().toISOString(), videos };
    // Send payload at top level so the client can use it for the browser download (no file written to disk).
    res.json({ ...payload, ok: true, videoCount: videos.length });
  } catch (err) {
    console.error('YouTube channel download error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ── Image generation (Gemini 2.5 Flash Image) ─────────────────────────────────
const GEMINI_IMAGE_MODEL = 'gemini-2.5-flash-image';
const GEMINI_API_KEY = process.env.REACT_APP_GEMINI_API_KEY || process.env.GEMINI_API_KEY;

app.post('/api/generate-image', async (req, res) => {
  try {
    const { prompt, anchorImageData } = req.body || {};
    if (!prompt) return res.status(400).json({ error: 'prompt required' });
    if (!GEMINI_API_KEY) return res.status(503).json({ error: 'Gemini API key not set. Add REACT_APP_GEMINI_API_KEY or GEMINI_API_KEY to .env' });
    if (anchorImageData != null) {
      if (typeof anchorImageData !== 'string') return res.status(400).json({ error: 'anchorImageData must be a string' });
      const cleaned = anchorImageData.replace(/\s/g, '');
      if (!/^[A-Za-z0-9+/=]*$/.test(cleaned)) return res.status(400).json({ error: 'anchorImageData must be valid base64' });
    }

    const parts = [{ text: String(prompt).trim() }];
    if (anchorImageData) {
      parts.unshift({
        inlineData: { mimeType: 'image/png', data: anchorImageData.replace(/\s/g, '') },
      });
    }
    const body = {
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
      },
    };

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_IMAGE_MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const genRes = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await genRes.json();

    if (!genRes.ok) {
      const msg = data?.error?.message || data?.error?.code || genRes.statusText;
      return res.status(genRes.status >= 500 ? 502 : 400).json({ error: msg });
    }

    const candidate = data?.candidates?.[0];
    if (!candidate?.content?.parts?.length) {
      return res.status(502).json({ error: 'No image in Gemini response. The model may not support image generation for this request.' });
    }

    let imageData = null;
    let mimeType = 'image/png';
    for (const part of candidate.content.parts) {
      const raw = part.inlineData ?? part.inline_data;
      if (raw?.data) {
        imageData = raw.data;
        mimeType = raw.mimeType || raw.mime_type || 'image/png';
        break;
      }
    }
    if (!imageData) {
      return res.status(502).json({ error: 'Gemini did not return an image. Try a different prompt or check model support.' });
    }

    res.json({ imageData, mimeType, placeholder: false });
  } catch (err) {
    console.error('Generate image error:', err);
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;

connect()
  .then(() => {
    app.listen(PORT, () => console.log(`Server on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
