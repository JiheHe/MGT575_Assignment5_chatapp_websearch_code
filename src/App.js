import { useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YouTubePage from './components/YouTubePage';
import './App.css';

function App() {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('chatapp_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const handleLogin = (userObj) => {
    const payload =
      typeof userObj === 'string'
        ? { username: userObj, firstName: null, lastName: null }
        : {
            username: userObj.username,
            firstName: userObj.firstName ?? null,
            lastName: userObj.lastName ?? null,
          };
    localStorage.setItem('chatapp_user', JSON.stringify(payload));
    setUser(payload);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    setUser(null);
  };

  if (!user) {
    return <Auth onLogin={handleLogin} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/youtube-download" element={<YouTubePage user={user} onLogout={handleLogout} />} />
        <Route path="/*" element={<Chat user={user} onLogout={handleLogout} />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
