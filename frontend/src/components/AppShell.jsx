import { SessionSidebar } from './SessionSidebar';

export function AppShell({ children, onNewSession, onSelectSession, onDeleteSession }) {
  return <main className="app-shell" dir="rtl"><SessionSidebar onNewSession={onNewSession} onSelectSession={onSelectSession} onDeleteSession={onDeleteSession} /><div className="main-column">{children}</div></main>;
}
