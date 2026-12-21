import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCampaign } from '../context/CampaignContext';
import { apiFetch } from '../services/api';
import { ScrollText, Plus, Edit3, Trash2, X } from 'lucide-react';

interface LogEntry {
  id: string;
  campaignId: string;
  authorId: string;
  title: string;
  content: string;
  sessionDate?: string | null;
  createdAt: string;
  author?: { id: string; username: string };
}

export const LogsTab: React.FC = () => {
  const { user } = useAuth();
  const { activeCampaign } = useCampaign();
  const isMaster = user?.role === 'MASTER' || user?.role === 'ADMIN';

  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingLog, setEditingLog] = useState<LogEntry | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [sessionDate, setSessionDate] = useState('');

  const fetchLogs = async () => {
    if (!activeCampaign) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/logs?campaignId=${activeCampaign.id}`);
      setLogs(res.logs || []);
    } catch (err) {
      console.error('Error fetching logs', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [activeCampaign?.id]);

  const openCreate = () => {
    setEditingLog(null);
    setTitle('');
    setContent('');
    setSessionDate(new Date().toISOString().slice(0, 10));
    setShowModal(true);
  };

  const openEdit = (log: LogEntry) => {
    setEditingLog(log);
    setTitle(log.title);
    setContent(log.content);
    setSessionDate(log.sessionDate ? log.sessionDate.slice(0, 10) : '');
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCampaign || !title.trim() || !content.trim()) return;

    const body = {
      campaignId: activeCampaign.id,
      title: title.trim(),
      content: content.trim(),
      sessionDate: sessionDate || null
    };

    try {
      if (editingLog) {
        await apiFetch(`/logs/${editingLog.id}`, {
          method: 'PUT',
          body: JSON.stringify(body)
        });
      } else {
        await apiFetch('/logs', {
          method: 'POST',
          body: JSON.stringify(body)
        });
      }
      setShowModal(false);
      await fetchLogs();
    } catch (err: any) {
      alert(err.message || 'Errore salvataggio log');
    }
  };

  const handleDelete = async (log: LogEntry) => {
    if (!confirm(`Eliminare il log "${log.title}"?`)) return;
    try {
      await apiFetch(`/logs/${log.id}`, { method: 'DELETE' });
      await fetchLogs();
    } catch (err: any) {
      alert(err.message || 'Errore eliminazione log');
    }
  };

  return (
    <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '24px 16px' }} className="animate-fade-in">
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: '12px',
        marginBottom: '24px'
      }}>
        <div>
          <h2 style={{ fontSize: '1.8rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <ScrollText color="var(--accent-gold)" /> Diario di Sessione (Log)
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Resoconti cronologici delle sessioni condivisi tra Master e giocatori.
          </p>
        </div>
        <button onClick={openCreate} className="grimoire-btn grimoire-btn-gold">
          <Plus size={16} /> Nuovo Log
        </button>
      </div>

      {loading ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Caricamento log...
        </div>
      ) : logs.length === 0 ? (
        <div className="glass-panel" style={{ padding: '50px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <ScrollText size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
          <p>Nessun log di sessione ancora scritto.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {logs.map(log => {
            const canEdit = isMaster || log.authorId === user?.id;
            return (
              <div key={log.id} className="glass-panel" style={{ padding: '18px 20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <h3 style={{ color: '#fff', fontSize: '1.15rem', marginBottom: '4px' }}>{log.title}</h3>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                      {log.sessionDate && <span>🗓 {new Date(log.sessionDate).toLocaleDateString('it-IT')}</span>}
                      {log.author?.username && <span>✍ {log.author.username}</span>}
                    </div>
                  </div>
                  {canEdit && (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => openEdit(log)}
                        className="grimoire-btn grimoire-btn-secondary"
                        style={{ padding: '5px 10px' }}
                        title="Modifica"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(log)}
                        className="grimoire-btn grimoire-btn-secondary"
                        style={{ padding: '5px 10px', color: '#fca5a5' }}
                        title="Elimina"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
                <p style={{ color: 'var(--text-main)', fontSize: '0.93rem', marginTop: '12px', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                  {log.content}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {showModal && (
        <div className="modal-responsive-backdrop">
          <div className="glass-panel modal-responsive-content animate-fade-in" style={{ maxWidth: '560px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h3 style={{ color: '#fff', fontSize: '1.25rem' }}>
                {editingLog ? 'Modifica Log' : 'Nuovo Log di Sessione'}
              </h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Titolo Sessione</label>
                <input className="grimoire-input" placeholder="es. Sessione 12 — La Torre Infranta" value={title} onChange={e => setTitle(e.target.value)} required />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Data Sessione</label>
                <input type="date" className="grimoire-input" value={sessionDate} onChange={e => setSessionDate(e.target.value)} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Resoconto</label>
                <textarea className="grimoire-textarea" rows={6} value={content} onChange={e => setContent(e.target.value)} required />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setShowModal(false)} className="grimoire-btn grimoire-btn-secondary">Annulla</button>
                <button type="submit" className="grimoire-btn grimoire-btn-gold">Salva Log</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
