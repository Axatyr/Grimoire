import React from 'react';
import { useCampaign } from '../context/CampaignContext';
import { X, Award, Lock, Users } from 'lucide-react';
import { BACKEND_URL } from '../services/api';


export const HandoutBroadcastModal: React.FC = () => {
  const { liveHandout, dismissHandout } = useCampaign();

  if (!liveHandout) return null;

  const { type, payload, isPrivate, targetUsername, senderName } = liveHandout;

  return (
    <div className="modal-responsive-backdrop">
      <div className="glass-panel modal-responsive-content animate-fade-in" style={{
        maxWidth: '650px',
        border: isPrivate ? '2px solid var(--accent-crimson)' : '2px solid var(--accent-gold)',
        boxShadow: isPrivate
          ? '0 0 50px rgba(239, 68, 68, 0.3), 0 20px 40px rgba(0, 0, 0, 0.9)'
          : '0 0 50px rgba(245, 158, 11, 0.3), 0 20px 40px rgba(0, 0, 0, 0.9)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {isPrivate ? (
              <span style={{
                background: 'rgba(239, 68, 68, 0.2)',
                border: '1px solid rgba(239, 68, 68, 0.5)',
                padding: '6px 12px',
                borderRadius: '9999px',
                color: '#fca5a5',
                fontSize: '0.8rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <Lock size={14} /> INDIZIO SEGRETO {targetUsername ? `PER ${targetUsername.toUpperCase()}` : 'SOLO PER TE'}
              </span>
            ) : (
              <span style={{
                background: 'rgba(245, 158, 11, 0.2)',
                border: '1px solid var(--border-gold)',
                padding: '6px 12px',
                borderRadius: '9999px',
                color: 'var(--accent-gold)',
                fontSize: '0.8rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}>
                <Users size={14} /> TRASMISSIONE A TUTTO IL PARTY ({senderName ? `DAL DM ${senderName}` : 'DAL MASTER'})
              </span>
            )}
          </div>
          <button
            onClick={dismissHandout}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Content Type Handling */}
        {type === 'IMAGE' && (
          <div>
            <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '12px' }}>{payload.altText || payload.filename}</h3>
            <img
              src={payload.url.startsWith('http') ? payload.url : `${BACKEND_URL}${payload.url}`}
              alt={payload.altText || 'Handout'}
              style={{
                width: '100%',
                maxHeight: '450px',
                objectFit: 'contain',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border-subtle)',
                background: '#070a10'
              }}
            />
          </div>
        )}

        {type === 'MONSTER' && (
          <div style={{ background: 'rgba(10, 14, 24, 0.9)', padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '14px' }}>
              <div>
                <h3 style={{ fontSize: '1.6rem', color: '#fff' }}>{payload.name}</h3>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{payload.type || 'Creatura'} • Grado di Sfida: {payload.cr || 'N/D'}</p>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                <span className="badge badge-rarity-artifact">HP: {payload.hp}</span>
                <span className="badge badge-rarity-rare">AC: {payload.ac}</span>
              </div>
            </div>
            {payload.imageUrl && (
              <img
                src={payload.imageUrl.startsWith('http') ? payload.imageUrl : `${BACKEND_URL}${payload.imageUrl}`}
                alt={payload.name}
                style={{ width: '100%', maxHeight: '250px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', marginBottom: '14px' }}
              />
            )}
            <p style={{ color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
              {payload.description || 'Nessuna descrizione.'}
            </p>
          </div>
        )}

        {type === 'QUEST' && (
          <div style={{ background: 'rgba(10, 14, 24, 0.9)', padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-gold)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <Award color="var(--accent-gold)" size={20} />
              <h3 style={{ fontSize: '1.4rem', color: 'var(--accent-gold)' }}>{payload.title}</h3>
            </div>
            <h4 style={{ fontSize: '1rem', color: '#fff', margin: '10px 0 6px 0' }}>Obiettivo:</h4>
            <p style={{ color: 'var(--text-main)', marginBottom: '14px' }}>{payload.objective}</p>
            {payload.description && (
              <>
                <h4 style={{ fontSize: '1rem', color: '#fff', margin: '10px 0 6px 0' }}>Dettagli:</h4>
                <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', lineHeight: '1.5' }}>{payload.description}</p>
              </>
            )}
          </div>
        )}

        {type === 'NOTE' && (
          <div style={{ background: 'rgba(10, 14, 24, 0.9)', padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-glow)' }}>
            <h3 style={{ fontSize: '1.4rem', color: '#fff', marginBottom: '12px' }}>{payload.title}</h3>
            <div style={{ color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
              {payload.content}
            </div>
          </div>
        )}

        {type === 'EVENT' && (
          <div style={{ background: 'rgba(10, 14, 24, 0.9)', padding: '20px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-gold)' }}>
            <h3 style={{ fontSize: '1.4rem', color: 'var(--accent-gold)', marginBottom: '8px' }}>{payload.title}</h3>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              {payload.dateInGame && <span>📅 {payload.dateInGame}</span>}
              {payload.importance && <span style={{ marginLeft: '12px' }}>• Importanza: {payload.importance}</span>}
            </div>
            <div style={{ color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
              {payload.description || 'Nessuna descrizione.'}
            </div>
          </div>
        )}

        <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={dismissHandout} className="grimoire-btn grimoire-btn-primary">
            Chiudi Handout
          </button>
        </div>
      </div>
    </div>
  );
};
