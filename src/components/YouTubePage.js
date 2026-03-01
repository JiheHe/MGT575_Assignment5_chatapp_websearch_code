import { NavLink } from 'react-router-dom';
import { MessageSquare, Youtube } from 'lucide-react';
import YouTubeDownload from './YouTubeDownload';
import './YouTubePage.css';

export default function YouTubePage({ user, onLogout }) {
  return (
    <div className="chat-layout">
      <aside className="chat-sidebar">
        <div className="sidebar-top">
          <h1 className="sidebar-title">YouTube AI</h1>
          <nav className="sidebar-nav">
            <NavLink to="/" className="sidebar-nav-link">
              <MessageSquare size={16} />
              Chat
            </NavLink>
            <NavLink to="/youtube-download" className={({ isActive }) => `sidebar-nav-link${isActive ? ' active' : ''}`}>
              <Youtube size={16} />
              YouTube Channel Download
            </NavLink>
          </nav>
        </div>
        <div className="sidebar-sessions" style={{ flex: 1 }} />
        <div className="sidebar-footer">
          <span className="sidebar-username">{user?.username}</span>
          <button onClick={onLogout} className="sidebar-logout">
            Log out
          </button>
        </div>
      </aside>
      <div className="chat-main">
        <YouTubeDownload />
      </div>
    </div>
  );
}
