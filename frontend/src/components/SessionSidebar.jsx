import { useEffect, useState } from 'react';
import { ChefHat, MessageSquarePlus, PanelLeft, Trash2 } from 'lucide-react';
import { deleteSession, listSessions } from '../services/api';

export function SessionSidebar({ onNewSession, onSelectSession, onDeleteSession }) {
  const [sessions, setSessions] = useState([]);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const load = () => listSessions().then((data) => setSessions(data.sessions || [])).catch(() => {});
    load();
    window.addEventListener('mise:session-updated', load);
    return () => window.removeEventListener('mise:session-updated', load);
  }, []);

  async function removeSession(sessionId) {
    if (!window.confirm('واش متأكد بغيتي تحذف هاد المحادثة؟')) return;
    try {
      await deleteSession(sessionId);
      setSessions((items) => items.filter((session) => session.id !== sessionId));
      setDeleteError('');
      onDeleteSession(sessionId);
    } catch (error) {
      setDeleteError(error.message || 'تعذر حذف المحادثة');
    }
  }

  return (
    <aside className="session-sidebar">
      <div className="sidebar-brand"><span className="brand-mark"><ChefHat size={18} /></span><strong>mise<span className="accent">.</span>ai</strong><PanelLeft size={17} /></div>
      <button type="button" className="new-session" onClick={onNewSession}><MessageSquarePlus size={17} /> جلسة جديدة</button>
      <p className="sidebar-label">الجلسات السابقة</p>
      {sessions.length ? <div className="history-list">{sessions.map((session) => <div className="history-row" key={session.id}><button type="button" className="history-item" title={session.id} onClick={() => onSelectSession(session.id)}><strong>{session.title || 'جلسة طبخ'}</strong><small>{session.stage || 'جلسة جديدة'}</small></button><button type="button" className="delete-history" aria-label="حذف المحادثة" title="حذف المحادثة" onClick={() => removeSession(session.id)}><Trash2 size={16} /></button></div>)}</div> : <div className="empty-history">مازال ما كاينة حتى جلسة محفوظة.<br />بدا بصورة أو بالمكونات ديالك.</div>}
      {deleteError && <p className="history-error" role="alert">{deleteError}</p>}
      {/* <div className="sidebar-bottom">المحادثات محفوظة محليًا في SQLite.</div> */}
    </aside>
  );
}
