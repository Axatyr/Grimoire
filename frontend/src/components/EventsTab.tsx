import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCampaign } from '../context/CampaignContext';
import { apiFetch } from '../services/api';
import { CustomPropertiesEditor, type CustomProperty } from './CustomPropertiesEditor';
import { ShareModal } from './ShareModal';
import { Calendar, Plus, Edit3, Trash2, Eye, Lock, Share2, X } from 'lucide-react';

interface CampaignEvent {
  id: string;
  campaignId: string;
  title: string;
  dateInGame?: string | null;
  realDate?: string | null;
  description?: string | null;
  importance?: 'Low' | 'Medium' | 'High' | 'Critical' | null;
  customProperties?: CustomProperty[];
  visibility: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS' | 'ASSIGNED_ONLY';
}

const IMPORTANCE_COLORS: Record<string, string> = {
  Low: '#94a3b8',
  Medium: '#60a5fa',
  High: '#f59e0b',
  Critical: '#ef4444',
};

export const EventsTab: React.FC = () => {
  const { user } = useAuth();
  const { activeCampaign } = useCampaign();
  const isMaster = user?.role === 'MASTER' || user?.role === 'ADMIN';

  const [events, setEvents] = useState<CampaignEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CampaignEvent | null>(null);
  const [title, setTitle] = useState('');
  const [dateInGame, setDateInGame] = useState('');
  const [realDate, setRealDate] = useState('');
  const [importance, setImportance] = useState<'Low' | 'Medium' | 'High' | 'Critical'>('Medium');
  const [description, setDescription] = useState('');
  const [visibility, setVisibility] = useState<'PRIVATE_MASTER' | 'PUBLIC_PLAYERS'>('PUBLIC_PLAYERS');
  const [customProperties, setCustomProperties] = useState<CustomProperty[]>([]);

  const [shareEvent, setShareEvent] = useState<CampaignEvent | null>(null);

  const fetchEvents = async () => {
    if (!activeCampaign) return;
    setLoading(true);
    try {
      const res = await apiFetch(`/events?campaignId=${activeCampaign.id}`);
      setEvents(res.events || []);
    } catch (err) {
      console.error('Error fetching events', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, [activeCampaign?.id]);

  const openCreate = () => {
    setEditingEvent(null);
    setTitle('');
    setDateInGame('');
    setRealDate('');
    setImportance('Medium');
    setDescription('');
    setVisibility('PUBLIC_PLAYERS');
    setCustomProperties([]);
    setShowModal(true);
  };

  const openEdit = (ev: CampaignEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDateInGame(ev.dateInGame || '');
    setRealDate(ev.realDate ? ev.realDate.slice(0, 10) : '');
    setImportance(ev.importance || 'Medium');
    setDescription(ev.description || '');
    setVisibility(ev.visibility === 'PRIVATE_MASTER' ? 'PRIVATE_MASTER' : 'PUBLIC_PLAYERS');
    setCustomProperties(Array.isArray(ev.customProperties) ? ev.customProperties : []);
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCampaign || !title.trim()) return;

    const body = {
      campaignId: activeCampaign.id,
      title: title.trim(),
      dateInGame: dateInGame.trim() || null,
      realDate: realDate || null,
      importance,
      description: description.trim() || null,
      visibility,
      customProperties
    };

    try {
      if (editingEvent) {
        await apiFetch(`/events/${editingEvent.id}`, {
          method: 'PUT',
          body: JSON.stringify(body)
        });
      } else {
        await apiFetch('/events', {
          method: 'POST',
          body: JSON.stringify(body)
        });
      }
      setShowModal(false);
      await fetchEvents();
    } catch (err: any) {
      alert(err.message || 'Errore salvataggio evento');
    }
  };

  const handleDelete = async (ev: CampaignEvent) => {
    if (!confirm(`Eliminare l'evento "${ev.title}"?`)) return;
    try {
      await apiFetch(`/events/${ev.id}`, { method: 'DELETE' });
      await fetchEvents();
    } catch (err: any) {
      alert(err.message || 'Errore eliminazione evento');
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
            <Calendar color="var(--accent-gold)" /> Cronologia &amp; Eventi
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
            Tieni traccia degli avvenimenti chiave della campagna in-game e delle date reali di sessione.
          </p>
        </div>
        {isMaster && (
          <button onClick={openCreate} className="grimoire-btn grimoire-btn-gold">
            <Plus size={16} /> Nuovo Evento
          </button>
        )}
      </div>

      {loading ? (
        <div className="glass-panel" style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
          Caricamento eventi...
        </div>
      ) : events.length === 0 ? (
        <div className="glass-panel" style={{ padding: '50px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <Calendar size={40} style={{ opacity: 0.4, marginBottom: '12px' }} />
          <p>Nessun evento registrato per questa campagna.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {events.map(ev => {
            const color = IMPORTANCE_COLORS[ev.importance || 'Medium'] || '#60a5fa';
            return (
              <div
                key={ev.id}
                className="glass-panel"
                style={{ padding: '18px 20px', borderLeft: `4px solid ${color}` }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <h3 style={{ color: '#fff', fontSize: '1.15rem' }}>{ev.title}</h3>
                      {ev.importance && (
                        <span className="badge" style={{ background: `${color}22`, color, border: `1px solid ${color}55` }}>
                          {ev.importance}
                        </span>
                      )}
                      <span className="badge" style={{
                        background: ev.visibility === 'PRIVATE_MASTER' ? 'rgba(239,68,68,0.18)' : 'rgba(34,197,94,0.18)',
                        color: ev.visibility === 'PRIVATE_MASTER' ? '#fca5a5' : '#86efac'
                      }}>
                        {ev.visibility === 'PRIVATE_MASTER' ? <><Lock size={11} /> DM</> : <><Eye size={11} /> Pubblico</>}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                      {ev.dateInGame && <span>📅 In-game: <strong>{ev.dateInGame}</strong></span>}
                      {ev.realDate && <span>🗓 Sessione: {new Date(ev.realDate).toLocaleDateString('it-IT')}</span>}
                    </div>
                  </div>
                  {isMaster && (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        onClick={() => setShareEvent(ev)}
                        className="grimoire-btn grimoire-btn-gold"
                        style={{ padding: '5px 10px', fontSize: '0.78rem' }}
                        title="Condividi live"
                      >
                        <Share2 size={13} />
                      </button>
                      <button
                        onClick={() => openEdit(ev)}
                        className="grimoire-btn grimoire-btn-secondary"
                        style={{ padding: '5px 10px' }}
                        title="Modifica"
                      >
                        <Edit3 size={13} />
                      </button>
                      <button
                        onClick={() => handleDelete(ev)}
                        className="grimoire-btn grimoire-btn-secondary"
                        style={{ padding: '5px 10px', color: '#fca5a5' }}
                        title="Elimina"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>

                {ev.description && (
                  <p style={{ color: 'var(--text-main)', fontSize: '0.92rem', marginTop: '10px', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                    {ev.description}
                  </p>
                )}

                {Array.isArray(ev.customProperties) && ev.customProperties.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                    {ev.customProperties.map((p, idx) => (
                      <span
                        key={p.id || idx}
                        style={{
                          fontSize: '0.78rem',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          background: p.isSecret ? 'rgba(239, 68, 68, 0.14)' : 'rgba(255, 255, 255, 0.06)',
                          border: `1px solid ${p.isSecret ? 'rgba(239, 68, 68, 0.4)' : 'var(--border-subtle)'}`,
                          color: '#e2e8f0'
                        }}
                      >
                        {p.isSecret ? '🔒 ' : ''}<strong>{p.key}:</strong> {p.value}
                      </span>
                    ))}
                  </div>
                )}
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
                {editingEvent ? 'Modifica Evento' : 'Nuovo Evento'}
              </h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Titolo</label>
                <input className="grimoire-input" value={title} onChange={e => setTitle(e.target.value)} required />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Data In-Game</label>
                  <input className="grimoire-input" placeholder="es. 14 Tarsakh 1492" value={dateInGame} onChange={e => setDateInGame(e.target.value)} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Data Reale Sessione</label>
                  <input type="date" className="grimoire-input" value={realDate} onChange={e => setRealDate(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Importanza</label>
                  <select className="grimoire-input" value={importance} onChange={e => setImportance(e.target.value as any)}>
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Visibilità</label>
                  <select className="grimoire-input" value={visibility} onChange={e => setVisibility(e.target.value as any)}>
                    <option value="PUBLIC_PLAYERS">Pubblico (Party)</option>
                    <option value="PRIVATE_MASTER">Solo Master</option>
                  </select>
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Descrizione</label>
                <textarea className="grimoire-textarea" rows={4} value={description} onChange={e => setDescription(e.target.value)} />
              </div>

              <CustomPropertiesEditor properties={customProperties} onChange={setCustomProperties} />

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '8px' }}>
                <button type="button" onClick={() => setShowModal(false)} className="grimoire-btn grimoire-btn-secondary">Annulla</button>
                <button type="submit" className="grimoire-btn grimoire-btn-gold">Salva Evento</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {shareEvent && (
        <ShareModal
          isOpen={!!shareEvent}
          onClose={() => setShareEvent(null)}
          type="EVENT"
          title={shareEvent.title}
          payload={shareEvent}
        />
      )}
    </div>
  );
};
