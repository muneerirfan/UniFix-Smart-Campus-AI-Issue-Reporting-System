// UNIFIX – NotificationBell.jsx (LinkedIn-style popup notifications)
import { useState, useEffect, useRef } from 'react';
import { apiGetNotifications, apiMarkRead, apiMarkAllRead, apiClearNotifications, apiUnreadCount } from '../api';

const TYPE_COLORS = {
  success: { bg: '#f0fdf4', border: '#bbf7d0', dot: '#16a34a' },
  warning: { bg: '#fffbeb', border: '#fde68a', dot: '#d97706' },
  error:   { bg: '#fef2f2', border: '#fecaca', dot: '#dc2626' },
  info:    { bg: '#eff6ff', border: '#bfdbfe', dot: '#2563eb' },
};

// Real-time relative time — updates every second for fresh notifications
function timeSince(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 0) return 'Just now';
  const s = Math.floor(diff / 1000);
  if (s < 10) return 'Just now';
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export default function NotificationBell({ theme = 'dark' }) {
  const [open, setOpen]         = useState(false);
  const [notifs, setNotifs]     = useState([]);
  const [unread, setUnread]     = useState(0);
  const [loading, setLoading]   = useState(false);
  const [tick, setTick]         = useState(0); // forces re-render for live timestamps
  const dropRef                 = useRef(null);
  const pollRef                 = useRef(null);
  const tickRef                 = useRef(null);
  const light = theme === 'light';

  function fetchCount() {
    apiUnreadCount().then(r => setUnread(r.data.unread_count || 0)).catch(() => {});
  }

  function fetchAll() {
    setLoading(true);
    apiGetNotifications({ limit: 30 })
      .then(r => { setNotifs(r.data.notifications || []); setUnread(r.data.unread_count || 0); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    fetchCount();
    pollRef.current = setInterval(fetchCount, 30000); // poll every 30s
    return () => clearInterval(pollRef.current);
  }, []);

  // Tick every second so timestamps update live when dropdown is open
  useEffect(() => {
    if (open) {
      tickRef.current = setInterval(() => setTick(t => t + 1), 1000);
    } else {
      clearInterval(tickRef.current);
    }
    return () => clearInterval(tickRef.current);
  }, [open]);

  useEffect(() => {
    if (open) fetchAll();
  }, [open]);

  // Close on outside click
  useEffect(() => {
    function handle(e) {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  async function handleMarkRead(id) {
    await apiMarkRead(id).catch(() => {});
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    setUnread(prev => Math.max(0, prev - 1));
  }

  async function handleMarkAllRead() {
    await apiMarkAllRead().catch(() => {});
    setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnread(0);
  }

  async function handleClear() {
    await apiClearNotifications().catch(() => {});
    setNotifs([]);
    setUnread(0);
  }

  return (
    <div ref={dropRef} style={{ position: 'relative' }}>
      {/* Bell button */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          position: 'relative', background: open ? (light ? 'var(--gray-100)' : 'rgba(255,255,255,0.15)') : 'none',
          border: 'none', cursor: 'pointer', padding: '6px 8px', borderRadius: 4,
          color: light ? 'var(--gray-700)' : 'var(--white)', fontSize: 18, display: 'flex', alignItems: 'center',
        }}
        title="Notifications"
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2,
            background: '#ef4444', color: 'var(--white)',
            borderRadius: '50%', width: 17, height: 17,
            fontSize: 10, fontWeight: 700,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: `2px solid ${light ? 'var(--white)' : 'var(--blue-dark)'}`,
          }}>
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>

      {/* Dropdown */}
      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 8px)', right: 0,
          width: 360, background: 'var(--white)',
          border: '1px solid var(--border)', boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
          zIndex: 500, maxHeight: 520, display: 'flex', flexDirection: 'column',
        }}>
          {/* Header */}
          <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 700, fontSize: 15, color: '#111' }}>
              Notifications {unread > 0 && <span style={{ background: '#ef4444', color: '#fff', borderRadius: 10, fontSize: 11, padding: '1px 7px', marginLeft: 6 }}>{unread}</span>}
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {unread > 0 && (
                <button onClick={handleMarkAllRead} style={{ fontSize: 11, background: 'none', border: '1px solid var(--border)', cursor: 'pointer', padding: '3px 8px', color: 'var(--blue-dark)', fontWeight: 600 }}>
                  Mark all read
                </button>
              )}
              {notifs.length > 0 && (
                <button onClick={handleClear} style={{ fontSize: 11, background: 'none', border: '1px solid var(--border)', cursor: 'pointer', padding: '3px 8px', color: 'var(--gray-500)' }}>
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* List */}
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {loading && (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--gray-400)', fontSize: 13 }}>Loading...</div>
            )}
            {!loading && notifs.length === 0 && (
              <div style={{ padding: 32, textAlign: 'center' }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>🔔</div>
                <div style={{ fontSize: 13, color: '#555' }}>No notifications yet</div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 4 }}>Activity updates will appear here</div>
              </div>
            )}
            {!loading && notifs.map(n => {
              const c = TYPE_COLORS[n.type] || TYPE_COLORS.info;
              return (
                <div
                  key={n.id}
                  onClick={() => !n.is_read && handleMarkRead(n.id)}
                  style={{
                    padding: '12px 16px', borderBottom: '1px solid var(--gray-100)',
                    background: n.is_read ? 'var(--white)' : c.bg,
                    cursor: n.is_read ? 'default' : 'pointer',
                    display: 'flex', gap: 12, alignItems: 'flex-start',
                    borderLeft: n.is_read ? '3px solid transparent' : `3px solid ${c.dot}`,
                    transition: 'background 0.2s',
                  }}
                >
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: n.is_read ? 'var(--gray-300)' : c.dot, flexShrink: 0, marginTop: 5 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    {/* Message text always in dark/black color */}
                    <div style={{ fontSize: 13, lineHeight: 1.5, color: '#1a1a1a', wordBreak: 'break-word' }}>
                      {n.message}
                    </div>
                    <div style={{ fontSize: 11, color: '#777', marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                      {/* Live real-time timestamp */}
                      <span>{timeSince(n.created_at)}</span>
                      {!n.is_read && <span style={{ marginLeft: 4, color: c.dot, fontWeight: 600 }}>● New</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
