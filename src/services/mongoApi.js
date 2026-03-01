const API = process.env.REACT_APP_API_URL || '';

const api = async (path, options = {}) => {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(text || res.statusText);
  return text ? JSON.parse(text) : {};
};

// ── Users ────────────────────────────────────────────────────────────────────

export const createUser = async (username, password, email = '', firstName = '', lastName = '') => {
  await api('/api/users', {
    method: 'POST',
    body: JSON.stringify({ username, password, email, firstName, lastName }),
  });
};

export const findUser = async (username, password) => {
  const data = await api('/api/users/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  return data.ok
    ? {
        username: data.username,
        firstName: data.firstName ?? null,
        lastName: data.lastName ?? null,
      }
    : null;
};

// ── Sessions ─────────────────────────────────────────────────────────────────

export const getSessions = async (username) => {
  return api(`/api/sessions?username=${encodeURIComponent(username)}`);
};

export const createSession = async (username, agent = null, title = null) => {
  return api('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ username, agent, title }),
  });
};

export const deleteSession = async (sessionId) => {
  return api(`/api/sessions/${sessionId}`, { method: 'DELETE' });
};

export const updateSessionTitle = async (sessionId, title) => {
  return api(`/api/sessions/${sessionId}/title`, {
    method: 'PATCH',
    body: JSON.stringify({ title }),
  });
};

// ── Messages ─────────────────────────────────────────────────────────────────

export const saveMessage = async (sessionId, role, content, imageData = null, charts = null, toolCalls = null, attachments = null) => {
  const body = { session_id: sessionId, role, content, imageData, charts, toolCalls };
  if (attachments && (attachments.csvName || attachments.jsonName)) {
    body.csvName = attachments.csvName ?? null;
    body.jsonName = attachments.jsonName ?? null;
    body.jsonItemCount = attachments.jsonItemCount ?? null;
  }
  return api('/api/messages', {
    method: 'POST',
    body: JSON.stringify(body),
  });
};

export const loadMessages = async (sessionId) => {
  return api(`/api/messages?session_id=${encodeURIComponent(sessionId)}`);
};

// ── YouTube ───────────────────────────────────────────────────────────────────

export const downloadChannelData = async (channelUrl, maxVideos = 10) => {
  const data = await api('/api/youtube/channel', {
    method: 'POST',
    body: JSON.stringify({ channelUrl, maxVideos }),
  });
  if (!data.ok) throw new Error(data.error || 'Download failed');
  return data;
};

export const generateImage = async (prompt, anchorImageData = null) => {
  try {
    const data = await api('/api/generate-image', {
      method: 'POST',
      body: JSON.stringify({ prompt, anchorImageData }),
    });
    return data;
  } catch (err) {
    let msg = err.message;
    try {
      const parsed = JSON.parse(msg);
      if (parsed && typeof parsed.error === 'string') msg = parsed.error;
    } catch (_) {}
    throw new Error(msg);
  }
};
