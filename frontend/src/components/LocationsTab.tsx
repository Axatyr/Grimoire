import React, { useState, useEffect } from 'react';
import { useCampaign } from '../context/CampaignContext';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import {
  Map,
  Plus,
  MapPin,
  Trash2,
  Edit2,
  X,
  Eye,
  EyeOff,
  AlertTriangle,
  Search,
  RotateCcw,
  ArrowUpRight,
  ArrowLeft,
  Users,
  Shield,
  Briefcase,
  Compass,
  Link2,
  List,
  ChevronRight
} from 'lucide-react';
import { CustomPropertiesEditor, CustomPropertiesView, type CustomProperty } from './CustomPropertiesEditor';

interface PointOfInterest {
  id?: string;
  name: string;
  description?: string;
}

interface LocationRef {
  id: string;
  name: string;
  visibility?: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS';
}

interface LinkedCharacter {
  id: string;
  name: string;
  role?: string;
  class?: string;
  race?: string;
  faction?: string;
  attitude?: string;
  level?: number;
  hpCurrent?: number;
  hpMax?: number;
  ac?: number;
  secrets?: string;
  inventoryNotes?: string;
  stats?: Record<string, any>;
  isNpc?: boolean;
  visibility?: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS';
  avatarUrl?: string;
  location?: { id: string; name: string } | null;
  items?: LinkedItem[];
  quests?: LinkedQuest[];
  customProperties?: CustomProperty[];
}

interface LinkedMonster {
  id: string;
  name: string;
  cr?: string;
  type?: string;
  hp?: number;
  ac?: number;
  stats?: Record<string, any>;
  actions?: any;
  description?: string;
  visibility?: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS';
  imageUrl?: string;
  customProperties?: CustomProperty[];
}

interface LinkedItem {
  id: string;
  name: string;
  description?: string;
  type?: string;
  rarity?: string;
  value?: string;
  weight?: number | null;
  lootGroup?: string | null;
  properties?: Record<string, any>;
  assignedCharacter?: { id: string; name: string } | null;
  visibility?: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS';
  customProperties?: CustomProperty[];
}

interface LinkedQuest {
  id: string;
  title: string;
  objective: string;
  description?: string;
  status: string;
  rewards?: any;
  linkedNpc?: { id: string; name: string } | null;
  linkedLocation?: { id: string; name: string } | null;
  visibility?: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS';
  customProperties?: CustomProperty[];
}

interface LocationEntityLink {
  id?: string;
  entityType: 'CHARACTER' | 'MONSTER' | 'ITEM';
  entityId: string;
}

interface Location {
  id: string;
  name: string;
  description?: string;
  mapImageUrl?: string;
  parentId?: string | null;
  parent?: LocationRef | null;
  children?: LocationRef[];
  characters?: LinkedCharacter[];
  linkedCharacters?: LinkedCharacter[];
  linkedMonsters?: LinkedMonster[];
  linkedItems?: LinkedItem[];
  quests?: LinkedQuest[];
  entityLinks?: LocationEntityLink[];
  pointsOfInterest?: PointOfInterest[] | null;
  visibility: 'PRIVATE_MASTER' | 'PUBLIC_PLAYERS';
  customProperties?: CustomProperty[];
}

type DetailTab = 'details' | 'characters' | 'monsters' | 'items' | 'quests';
type FormTab = 'base' | 'properties' | 'links';

type ModalEntry =
  | { kind: 'LOCATION'; id: string; tab: DetailTab; data?: Location }
  | { kind: 'CHARACTER'; id: string; data?: LinkedCharacter }
  | { kind: 'MONSTER'; id: string; data?: LinkedMonster }
  | { kind: 'ITEM'; id: string; data?: LinkedItem }
  | { kind: 'QUEST'; id: string; data?: LinkedQuest };

const QUEST_STATUS_LABELS: Record<string, string> = {
  DRAFT: 'Bozza',
  ACTIVE: 'Attiva',
  COMPLETED: 'Completata',
  FAILED: 'Fallita',
};

export const LocationsTab: React.FC = () => {
  const { activeCampaign } = useCampaign();
  const { user } = useAuth();
  const isMaster = user?.role === 'MASTER' || user?.role === 'ADMIN';

  const [locations, setLocations] = useState<Location[]>([]);
  const [availableCharacters, setAvailableCharacters] = useState<LinkedCharacter[]>([]);
  const [availableMonsters, setAvailableMonsters] = useState<LinkedMonster[]>([]);
  const [availableItems, setAvailableItems] = useState<LinkedItem[]>([]);

  // Stacked expanded detail modal state (supports Back navigation across locations & linked entities)
  const [modalStack, setModalStack] = useState<ModalEntry[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const currentEntry = modalStack.length > 0 ? modalStack[modalStack.length - 1] : null;
  const currentLocation = currentEntry?.kind === 'LOCATION' ? currentEntry.data || null : null;
  const currentDetailTab: DetailTab = currentEntry?.kind === 'LOCATION' ? currentEntry.tab : 'details';

  // Create / edit modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [formTab, setFormTab] = useState<FormTab>('base');

  // Delete confirmation modal state
  const [deleteConfirmLocation, setDeleteConfirmLocation] = useState<Location | null>(null);

  // Wiki Search & Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterHierarchy, setFilterHierarchy] = useState<'ALL' | 'ROOT' | 'SUB'>('ALL');
  const [filterVisibility, setFilterVisibility] = useState('ALL');

  // Form state
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mapImageUrl, setMapImageUrl] = useState('');
  const [parentId, setParentId] = useState('');
  const [visibility, setVisibility] = useState<'PUBLIC_PLAYERS' | 'PRIVATE_MASTER'>('PUBLIC_PLAYERS');
  const [pointsOfInterest, setPointsOfInterest] = useState<PointOfInterest[]>([]);
  const [newPoiName, setNewPoiName] = useState('');
  const [newPoiDesc, setNewPoiDesc] = useState('');
  const [customProperties, setCustomProperties] = useState<CustomProperty[]>([]);
  const [selectedCharIds, setSelectedCharIds] = useState<string[]>([]);
  const [selectedMonsterIds, setSelectedMonsterIds] = useState<string[]>([]);
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);

  const fetchLocations = async () => {
    if (!activeCampaign) return;
    try {
      const res = await apiFetch(`/locations?campaignId=${activeCampaign.id}`);
      setLocations(res.locations || []);
    } catch (err) {
      console.error('Failed to load locations', err);
    }
  };

  const fetchLinkableEntities = async () => {
    if (!activeCampaign || !isMaster) return;
    try {
      const [charsRes, monstersRes, itemsRes] = await Promise.all([
        apiFetch(`/characters?campaignId=${activeCampaign.id}`),
        apiFetch(`/monsters?campaignId=${activeCampaign.id}`),
        apiFetch(`/items?campaignId=${activeCampaign.id}`),
      ]);
      setAvailableCharacters(charsRes.characters || []);
      setAvailableMonsters(monstersRes.monsters || []);
      setAvailableItems(itemsRes.items || []);
    } catch (err) {
      console.error('Failed to load linkable entities', err);
    }
  };

  useEffect(() => {
    fetchLocations();
    fetchLinkableEntities();
  }, [activeCampaign?.id, isMaster]);

  const setCurrentLocationTab = (tab: DetailTab) => {
    setModalStack(prev => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      if (last.kind !== 'LOCATION') return prev;
      return [...prev.slice(0, -1), { ...last, tab }];
    });
  };

  const openLocationDetail = async (locId: string, initialTab: DetailTab = 'details', pushToStack = false) => {
    const cached = locations.find(l => l.id === locId);
    const entry: ModalEntry = { kind: 'LOCATION', id: locId, tab: initialTab, data: cached };

    setModalStack(prev => (pushToStack && prev.length > 0 ? [...prev, entry] : [entry]));
    setDetailLoading(true);
    try {
      const res = await apiFetch(`/locations/${locId}`);
      if (res.location) {
        setModalStack(prev =>
          prev.map(item =>
            item.kind === 'LOCATION' && item.id === locId ? { ...item, data: res.location } : item
          )
        );
      }
    } catch (err: any) {
      alert(err.message || 'Impossibile aprire i dettagli del luogo');
    } finally {
      setDetailLoading(false);
    }
  };

  const openEntityDetail = async (
    kind: 'CHARACTER' | 'MONSTER' | 'ITEM' | 'QUEST',
    id: string,
    previewData?: any
  ) => {
    const entry: ModalEntry = { kind, id, data: previewData } as ModalEntry;
    setModalStack(prev => [...prev, entry]);
    setDetailLoading(true);

    const endpointMap = {
      CHARACTER: `/characters/${id}`,
      MONSTER: `/monsters/${id}`,
      ITEM: `/items/${id}`,
      QUEST: `/quests/${id}`,
    };
    const keyMap = {
      CHARACTER: 'character',
      MONSTER: 'monster',
      ITEM: 'item',
      QUEST: 'quest',
    };

    try {
      const res = await apiFetch(endpointMap[kind]);
      const data = res[keyMap[kind]];
      if (data) {
        setModalStack(prev =>
          prev.map(item =>
            item.kind === kind && item.id === id ? ({ ...item, data } as ModalEntry) : item
          )
        );
      }
    } catch (err: any) {
      alert(err.message || 'Impossibile caricare i dettagli dell\'entità');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleGoBack = () => {
    setModalStack(prev => (prev.length > 1 ? prev.slice(0, -1) : []));
  };

  const closeDetailModal = () => {
    setModalStack([]);
  };

  const resetForm = () => {
    setName('');
    setDescription('');
    setMapImageUrl('');
    setParentId('');
    setVisibility('PUBLIC_PLAYERS');
    setPointsOfInterest([]);
    setNewPoiName('');
    setNewPoiDesc('');
    setCustomProperties([]);
    setSelectedCharIds([]);
    setSelectedMonsterIds([]);
    setSelectedItemIds([]);
    setFormTab('base');
    setEditingLocation(null);
    setShowAddModal(false);
  };

  const openCreateModal = () => {
    resetForm();
    fetchLinkableEntities();
    setShowAddModal(true);
  };

  const openEditModal = (loc: Location) => {
    setEditingLocation(loc);
    setName(loc.name);
    setDescription(loc.description || '');
    setMapImageUrl(loc.mapImageUrl || '');
    setParentId(loc.parentId || (loc.parent ? loc.parent.id : ''));
    setVisibility(loc.visibility || 'PUBLIC_PLAYERS');
    setPointsOfInterest(Array.isArray(loc.pointsOfInterest) ? loc.pointsOfInterest : []);
    setNewPoiName('');
    setNewPoiDesc('');
    setCustomProperties(Array.isArray(loc.customProperties) ? loc.customProperties : []);

    const links = loc.entityLinks || [];
    setSelectedCharIds(links.filter(l => l.entityType === 'CHARACTER').map(l => l.entityId));
    setSelectedMonsterIds(links.filter(l => l.entityType === 'MONSTER').map(l => l.entityId));
    setSelectedItemIds(links.filter(l => l.entityType === 'ITEM').map(l => l.entityId));

    setFormTab('base');
    setShowAddModal(false);
    fetchLinkableEntities();
  };

  const toggleSelection = (id: string, setter: React.Dispatch<React.SetStateAction<string[]>>) => {
    setter(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleAddPoi = () => {
    if (!newPoiName.trim()) return;
    setPointsOfInterest(prev => [
      ...prev,
      { id: `${Date.now()}`, name: newPoiName.trim(), description: newPoiDesc.trim() }
    ]);
    setNewPoiName('');
    setNewPoiDesc('');
  };

  const handleRemovePoi = (index: number) => {
    setPointsOfInterest(prev => prev.filter((_, idx) => idx !== index));
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !activeCampaign) return;

    const links: LocationEntityLink[] = [
      ...selectedCharIds.map(entityId => ({ entityType: 'CHARACTER' as const, entityId })),
      ...selectedMonsterIds.map(entityId => ({ entityType: 'MONSTER' as const, entityId })),
      ...selectedItemIds.map(entityId => ({ entityType: 'ITEM' as const, entityId })),
    ];

    const payload = {
      campaignId: activeCampaign.id,
      name: name.trim(),
      description: description.trim() || undefined,
      mapImageUrl: mapImageUrl.trim() || null,
      parentId: parentId || null,
      visibility,
      pointsOfInterest,
      customProperties,
      links,
    };

    try {
      if (editingLocation) {
        const res = await apiFetch(`/locations/${editingLocation.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload)
        });
        setLocations(prev => prev.map(l => l.id === editingLocation.id ? res.location : l));
        setModalStack(prev =>
          prev.map(item =>
            item.kind === 'LOCATION' && item.id === editingLocation.id
              ? { ...item, data: res.location }
              : item
          )
        );
        setEditingLocation(null);
      } else {
        const res = await apiFetch('/locations', {
          method: 'POST',
          body: JSON.stringify(payload)
        });
        setLocations(prev => [...prev, res.location]);
        setShowAddModal(false);
      }
      resetForm();
      fetchLocations(); // Refresh hierarchy
    } catch (err: any) {
      alert(err.message || 'Errore salvataggio luogo');
    }
  };

  const handleToggleVisibility = async (loc: Location) => {
    if (!isMaster) return;
    const nextVis = loc.visibility === 'PUBLIC_PLAYERS' ? 'PRIVATE_MASTER' : 'PUBLIC_PLAYERS';
    try {
      const res = await apiFetch(`/locations/${loc.id}`, {
        method: 'PUT',
        body: JSON.stringify({ visibility: nextVis })
      });
      setLocations(prev => prev.map(l => l.id === loc.id ? res.location : l));
      setModalStack(prev =>
        prev.map(item =>
          item.kind === 'LOCATION' && item.id === loc.id ? { ...item, data: res.location } : item
        )
      );
    } catch (err: any) {
      alert(err.message || 'Errore modifica visibilità');
    }
  };

  const handleDeleteLocationClick = (loc: Location) => {
    setDeleteConfirmLocation(loc);
  };

  const confirmDeleteLocation = async () => {
    if (!deleteConfirmLocation) return;
    try {
      const res = await apiFetch(`/locations/${deleteConfirmLocation.id}`, { method: 'DELETE' });
      if (res.unlinkedCount > 0) {
        alert(`Luogo eliminato. ${res.unlinkedCount} sotto-luoghi collegati sono stati svincolati e promossi al livello principale.`);
      }
      setLocations(prev => prev.filter(l => l.id !== deleteConfirmLocation.id));
      setModalStack(prev => prev.filter(item => !(item.kind === 'LOCATION' && item.id === deleteConfirmLocation.id)));
      setDeleteConfirmLocation(null);
      fetchLocations();
    } catch (err: any) {
      alert(err.message || 'Errore eliminazione');
    }
  };

  const filteredLocations = locations.filter(loc => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = loc.name.toLowerCase().includes(q);
      const matchDesc = loc.description?.toLowerCase().includes(q);
      const matchParent = loc.parent?.name?.toLowerCase().includes(q);
      const matchChildren = loc.children?.some(c => c.name.toLowerCase().includes(q));
      const matchCharacters = loc.characters?.some(n => n.name.toLowerCase().includes(q));
      const matchMonsters = loc.linkedMonsters?.some(m => m.name.toLowerCase().includes(q));
      const matchItems = loc.linkedItems?.some(i => i.name.toLowerCase().includes(q));
      const matchPoi = Array.isArray(loc.pointsOfInterest) && loc.pointsOfInterest.some(p => p.name.toLowerCase().includes(q));
      if (!matchName && !matchDesc && !matchParent && !matchChildren && !matchCharacters && !matchMonsters && !matchItems && !matchPoi) {
        return false;
      }
    }

    if (filterHierarchy === 'ROOT' && loc.parentId) return false;
    if (filterHierarchy === 'SUB' && !loc.parentId) return false;

    if (filterVisibility !== 'ALL' && loc.visibility !== filterVisibility) return false;

    return true;
  });

  const isLocFiltered = searchQuery.trim() !== '' || filterHierarchy !== 'ALL' || filterVisibility !== 'ALL';
  const resetLocFilters = () => {
    setSearchQuery('');
    setFilterHierarchy('ALL');
    setFilterVisibility('ALL');
  };

  if (!activeCampaign) return null;

  return (
    <div className="grimoire-container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h2 style={{ fontSize: '1.8rem', color: '#fff', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Map color="var(--accent-cyan)" /> Atlante del Mondo &amp; Mappe
          </h2>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '4px' }}>
            Regioni, città, dungeon, gerarchia navigabile ed entità collegate.
          </p>
        </div>

        {isMaster && (
          <button onClick={openCreateModal} className="grimoire-btn grimoire-btn-primary">
            <Plus size={16} /> Nuovo Luogo / Mappa
          </button>
        )}
      </div>

      {/* Wiki Search & Filter Toolbar */}
      <div className="glass-panel toolbar-responsive">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', flex: 1, width: '100%', minWidth: 0 }}>
          {/* Text Search */}
          <div style={{ position: 'relative', width: '100%', minWidth: 0 }}>
            <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input
              className="grimoire-input"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cerca luogo per nome, descrizione, POI, NPC, mostri, oggetti o sotto-aree..."
              style={{ paddingLeft: '36px', paddingRight: searchQuery ? '32px' : '12px', height: '38px', fontSize: '0.85rem' }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          {/* Hierarchy Filter */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Gerarchia:</span>
            <select
              className="grimoire-select"
              value={filterHierarchy}
              onChange={e => setFilterHierarchy(e.target.value as any)}
              style={{ height: '38px', fontSize: '0.82rem', minWidth: '130px' }}
            >
              <option value="ALL">Tutti i Luoghi</option>
              <option value="ROOT">Solo Macro-Aree / Regioni</option>
              <option value="SUB">Solo Sotto-Aree / Stanze</option>
            </select>
          </div>

          {/* Visibility Filter (Master Only) */}
          {isMaster && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>Visibilità:</span>
              <select
                className="grimoire-select"
                value={filterVisibility}
                onChange={e => setFilterVisibility(e.target.value)}
                style={{ height: '38px', fontSize: '0.82rem', minWidth: '120px' }}
              >
                <option value="ALL">Tutti</option>
                <option value="PUBLIC_PLAYERS">Pubblici (Player)</option>
                <option value="PRIVATE_MASTER">Privati (Solo DM)</option>
              </select>
            </div>
          )}
        </div>

        {/* Results Info & Reset */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            <strong>{filteredLocations.length}</strong> {filteredLocations.length === 1 ? 'luogo' : 'luoghi'}
          </span>
          {isLocFiltered && (
            <button
              onClick={resetLocFilters}
              className="grimoire-btn grimoire-btn-secondary"
              style={{ padding: '6px 12px', fontSize: '0.8rem', gap: '6px' }}
            >
              <RotateCcw size={13} /> Azzera Filtri
            </button>
          )}
        </div>
      </div>

      {filteredLocations.length === 0 ? (
        <div className="glass-panel" style={{ padding: '50px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          <MapPin size={40} style={{ margin: '0 auto 12px auto', opacity: 0.4 }} />
          <h3 style={{ color: '#fff', marginBottom: '8px' }}>Nessun luogo trovato</h3>
          <p style={{ fontSize: '0.9rem', marginBottom: '16px' }}>
            {isLocFiltered
              ? 'Nessun luogo corrisponde ai criteri di ricerca o ai filtri impostati.'
              : 'L\'atlante è attualmente vuoto.'}
          </p>
          {isLocFiltered ? (
            <button onClick={resetLocFilters} className="grimoire-btn grimoire-btn-secondary">
              <RotateCcw size={14} /> Mostra Tutti i Luoghi
            </button>
          ) : isMaster ? (
            <button onClick={openCreateModal} className="grimoire-btn grimoire-btn-primary">
              <Plus size={16} /> Crea Primo Luogo
            </button>
          ) : null}
        </div>
      ) : (
        <div className="responsive-grid-cards">
          {filteredLocations.map(loc => {
            const charCount = loc.characters?.length || 0;
            const monsterCount = loc.linkedMonsters?.length || 0;
            const itemCount = loc.linkedItems?.length || 0;
            const poiCount = Array.isArray(loc.pointsOfInterest) ? loc.pointsOfInterest.length : 0;

            return (
              <div
                key={loc.id}
                onClick={() => openLocationDetail(loc.id)}
                className="glass-panel glass-panel-hover"
                style={{ padding: '20px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', cursor: 'pointer' }}
                title="Clicca per aprire la scheda del luogo"
              >
                <div>
                  {loc.mapImageUrl && (
                    <div
                      style={{
                        height: '160px',
                        width: '100%',
                        borderRadius: 'var(--radius-sm)',
                        overflow: 'hidden',
                        marginBottom: '14px',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <img src={loc.mapImageUrl} alt={loc.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px', gap: '8px' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <h3
                          style={{
                            fontSize: '1.25rem',
                            color: '#fff',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px',
                          }}
                        >
                          <MapPin size={18} color="var(--accent-cyan)" /> {loc.name}
                        </h3>
                        {isMaster && (
                          <button
                            onClick={e => { e.stopPropagation(); handleToggleVisibility(loc); }}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                            title={loc.visibility === 'PRIVATE_MASTER' ? 'Privato DM (clicca per rendere visibile)' : 'Visibile ai giocatori'}
                          >
                            {loc.visibility === 'PRIVATE_MASTER' ? (
                              <span className="badge badge-rarity-legendary" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem' }}>
                                <EyeOff size={10} /> DM
                              </span>
                            ) : (
                              <span className="badge badge-rarity-uncommon" style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem' }}>
                                <Eye size={10} /> Pubblico
                              </span>
                            )}
                          </button>
                        )}
                      </div>

                      {/* Clickable Parent Location */}
                      {loc.parent && (
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <span>All'interno di:</span>
                          <button
                            type="button"
                            onClick={e => { e.stopPropagation(); openLocationDetail(loc.parent!.id); }}
                            style={{
                              background: 'rgba(56, 189, 248, 0.12)',
                              border: '1px solid rgba(56, 189, 248, 0.35)',
                              borderRadius: '6px',
                              color: 'var(--accent-cyan)',
                              padding: '1px 7px',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                            title={`Apri ${loc.parent.name}`}
                          >
                            {loc.parent.name} <ArrowUpRight size={11} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {loc.description && (
                    <p style={{
                      color: 'var(--text-main)',
                      fontSize: '0.9rem',
                      lineHeight: '1.4',
                      margin: '10px 0 12px 0',
                      display: '-webkit-box',
                      WebkitLineClamp: 3,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}>
                      {loc.description}
                    </p>
                  )}

                  {/* Clickable Sub-locations (children) */}
                  {loc.children && loc.children.length > 0 && (
                    <div style={{ marginBottom: '10px' }}>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                        Sotto-luoghi inclusi ({loc.children.length}):
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                        {loc.children.map(ch => (
                          <button
                            type="button"
                            key={ch.id}
                            onClick={e => { e.stopPropagation(); openLocationDetail(ch.id); }}
                            className="badge badge-rarity-uncommon"
                            style={{
                              fontSize: '0.75rem',
                              cursor: 'pointer',
                              border: '1px solid rgba(34, 197, 94, 0.35)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px'
                            }}
                            title={`Apri ${ch.name}`}
                          >
                            📍 {ch.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Quick Reference Summary Badges */}
                  {(charCount > 0 || monsterCount > 0 || itemCount > 0 || poiCount > 0) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                      {poiCount > 0 && (
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openLocationDetail(loc.id, 'details'); }}
                          className="badge"
                          style={{ background: 'rgba(56, 189, 248, 0.14)', color: '#7dd3fc', border: '1px solid rgba(56, 189, 248, 0.3)', cursor: 'pointer', fontSize: '0.74rem' }}
                        >
                          <List size={11} /> {poiCount} POI
                        </button>
                      )}
                      {charCount > 0 && (
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openLocationDetail(loc.id, 'characters'); }}
                          className="badge badge-master"
                          style={{ cursor: 'pointer', fontSize: '0.74rem', border: 'none' }}
                        >
                          <Users size={11} /> {charCount} PG/NPC
                        </button>
                      )}
                      {monsterCount > 0 && (
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openLocationDetail(loc.id, 'monsters'); }}
                          className="badge badge-rarity-legendary"
                          style={{ cursor: 'pointer', fontSize: '0.74rem', border: 'none' }}
                        >
                          <Shield size={11} /> {monsterCount} Mostri
                        </button>
                      )}
                      {itemCount > 0 && (
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); openLocationDetail(loc.id, 'items'); }}
                          className="badge badge-rarity-rare"
                          style={{ cursor: 'pointer', fontSize: '0.74rem', border: 'none' }}
                        >
                          <Briefcase size={11} /> {itemCount} Oggetti
                        </button>
                      )}
                    </div>
                  )}

                  {/* Custom Properties */}
                  <CustomPropertiesView properties={loc.customProperties} isMaster={isMaster} />
                </div>

                {isMaster && (
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '6px', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', marginTop: '10px' }}>
                    <button
                      onClick={e => { e.stopPropagation(); openEditModal(loc); }}
                      className="grimoire-btn grimoire-btn-secondary"
                      style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                      title="Modifica Luogo"
                    >
                      <Edit2 size={14} /> Modifica
                    </button>
                    <button
                      onClick={e => { e.stopPropagation(); handleDeleteLocationClick(loc); }}
                      className="grimoire-btn grimoire-btn-danger"
                      style={{ padding: '6px 10px' }}
                      title="Elimina Luogo"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* STACKED EXPANDED DETAIL CARD MODAL (Locations + Linked Entities with Back navigation) */}
      {currentEntry && (
        <div className="modal-responsive-backdrop" onClick={closeDetailModal}>
          <div
            className="glass-panel modal-responsive-content animate-fade-in"
            style={{ maxWidth: '780px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Shared Back Button Bar when inside a nested card */}
            {modalStack.length > 1 && (
              <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleGoBack}
                  className="grimoire-btn grimoire-btn-secondary"
                  style={{ padding: '5px 12px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                >
                  <ArrowLeft size={14} /> Indietro
                </button>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-dim)' }}>
                  Scheda {modalStack.length} di {modalStack.length}
                </span>
              </div>
            )}

            {/* === LOCATION DETAIL === */}
            {currentEntry.kind === 'LOCATION' && currentLocation && (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h2 style={{ color: '#fff', fontSize: '1.55rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <MapPin size={22} color="var(--accent-cyan)" /> {currentLocation.name}
                      </h2>
                      {isMaster && (
                        <button
                          onClick={() => handleToggleVisibility(currentLocation)}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
                        >
                          {currentLocation.visibility === 'PRIVATE_MASTER' ? (
                            <span className="badge badge-rarity-legendary" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <EyeOff size={12} /> Solo DM
                            </span>
                          ) : (
                            <span className="badge badge-rarity-uncommon" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <Eye size={12} /> Pubblico
                            </span>
                          )}
                        </button>
                      )}
                    </div>
                    {detailLoading && (
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-dim)' }}>Aggiornamento dettagli...</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    {isMaster && (
                      <>
                        <button
                          onClick={() => openEditModal(currentLocation)}
                          className="grimoire-btn grimoire-btn-secondary"
                          style={{ padding: '6px 10px', fontSize: '0.8rem' }}
                        >
                          <Edit2 size={14} /> Modifica
                        </button>
                        <button
                          onClick={() => handleDeleteLocationClick(currentLocation)}
                          className="grimoire-btn grimoire-btn-danger"
                          style={{ padding: '6px 10px' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    <button
                      onClick={closeDetailModal}
                      style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer', padding: '4px' }}
                    >
                      <X size={22} />
                    </button>
                  </div>
                </div>

                {/* Hierarchy Navigation Bar (Parent & Children push onto stack) */}
                {(currentLocation.parent || (currentLocation.children && currentLocation.children.length > 0)) && (
                  <div style={{
                    background: 'rgba(255, 255, 255, 0.03)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    padding: '10px 12px',
                    marginBottom: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px'
                  }}>
                    {currentLocation.parent && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Luogo superiore:</span>
                        <button
                          type="button"
                          onClick={() => openLocationDetail(currentLocation.parent!.id, 'details', true)}
                          className="grimoire-btn grimoire-btn-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.82rem', color: 'var(--accent-cyan)', borderColor: 'rgba(56, 189, 248, 0.35)' }}
                        >
                          <MapPin size={13} /> {currentLocation.parent.name} <ArrowUpRight size={13} />
                        </button>
                      </div>
                    )}
                    {currentLocation.children && currentLocation.children.length > 0 && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', fontSize: '0.85rem' }}>
                        <span style={{ color: 'var(--text-muted)' }}>Sotto-luoghi ({currentLocation.children.length}):</span>
                        {currentLocation.children.map(ch => (
                          <button
                            type="button"
                            key={ch.id}
                            onClick={() => openLocationDetail(ch.id, 'details', true)}
                            className="grimoire-btn grimoire-btn-secondary"
                            style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                          >
                            📍 {ch.name} <ChevronRight size={13} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Map Image */}
                {currentLocation.mapImageUrl && (
                  <div style={{
                    width: '100%',
                    maxHeight: '280px',
                    borderRadius: 'var(--radius-sm)',
                    overflow: 'hidden',
                    marginBottom: '16px',
                    border: '1px solid var(--border-subtle)',
                    background: '#070a10'
                  }}>
                    <img
                      src={currentLocation.mapImageUrl}
                      alt={currentLocation.name}
                      style={{ width: '100%', maxHeight: '280px', objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                )}

                {/* Internal Tabs */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px', marginBottom: '16px' }}>
                  {[
                    { id: 'details' as DetailTab, label: 'Dettagli', icon: List, count: Array.isArray(currentLocation.pointsOfInterest) ? currentLocation.pointsOfInterest.length : 0 },
                    { id: 'characters' as DetailTab, label: 'Personaggi', icon: Users, count: currentLocation.characters?.length || 0 },
                    { id: 'monsters' as DetailTab, label: 'Bestiario', icon: Shield, count: currentLocation.linkedMonsters?.length || 0 },
                    { id: 'items' as DetailTab, label: 'Oggetti', icon: Briefcase, count: currentLocation.linkedItems?.length || 0 },
                    { id: 'quests' as DetailTab, label: 'Quest', icon: Compass, count: currentLocation.quests?.length || 0 },
                  ].map(t => {
                    const Icon = t.icon;
                    const active = currentDetailTab === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setCurrentLocationTab(t.id)}
                        className={`grimoire-btn ${active ? 'grimoire-btn-primary' : 'grimoire-btn-secondary'}`}
                        style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                      >
                        <Icon size={14} /> {t.label}
                        {t.count > 0 && (
                          <span style={{ opacity: 0.85, fontWeight: 700 }}>({t.count})</span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Tab Content */}
                {currentDetailTab === 'details' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div>
                      <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>Descrizione</h4>
                      <p style={{ color: 'var(--text-main)', fontSize: '0.95rem', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                        {currentLocation.description || 'Nessuna descrizione inserita.'}
                      </p>
                    </div>

                    {Array.isArray(currentLocation.pointsOfInterest) && currentLocation.pointsOfInterest.length > 0 && (
                      <div>
                        <h4 style={{ fontSize: '0.85rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '8px' }}>
                          Punti d'Interesse ({currentLocation.pointsOfInterest.length})
                        </h4>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {currentLocation.pointsOfInterest.map((poi, idx) => (
                            <div
                              key={poi.id || idx}
                              style={{
                                background: 'rgba(255, 255, 255, 0.03)',
                                border: '1px solid var(--border-subtle)',
                                borderRadius: 'var(--radius-sm)',
                                padding: '10px 12px'
                              }}
                            >
                              <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.92rem' }}>📌 {poi.name}</div>
                              {poi.description && (
                                <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', marginTop: '4px', whiteSpace: 'pre-wrap' }}>
                                  {poi.description}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <CustomPropertiesView properties={currentLocation.customProperties} isMaster={isMaster} />

                    {isMaster && (
                      <p style={{ fontSize: '0.76rem', color: 'var(--text-dim)', fontStyle: 'italic', marginTop: '4px' }}>
                        Nota: le entità collegate a questo luogo sono riferimenti diretti e non vengono aggiunte automaticamente ai nodi dello Story Path.
                      </p>
                    )}
                  </div>
                )}

                {currentDetailTab === 'characters' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(!currentLocation.characters || currentLocation.characters.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Nessun personaggio o NPC collegato a questo luogo.</p>
                    ) : (
                      currentLocation.characters.map(c => (
                        <div
                          key={c.id}
                          onClick={() => openEntityDetail('CHARACTER', c.id, c)}
                          className="glass-panel-hover"
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '10px 14px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                            cursor: 'pointer'
                          }}
                          title="Clicca per aprire la scheda"
                        >
                          <div>
                            <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.95rem' }}>{c.name}</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {[c.race, c.class || c.role, c.faction ? `Fazione: ${c.faction}` : null, c.level ? `Liv. ${c.level}` : null]
                                .filter(Boolean)
                                .join(' • ') || (c.isNpc ? 'NPC' : 'Personaggio')}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span className={`badge ${c.isNpc ? 'badge-player' : 'badge-master'}`}>
                              {c.isNpc ? 'NPC' : 'PG'}
                            </span>
                            <ChevronRight size={15} color="var(--text-dim)" />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {currentDetailTab === 'monsters' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(!currentLocation.linkedMonsters || currentLocation.linkedMonsters.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Nessuna creatura del bestiario collegata a questo luogo.</p>
                    ) : (
                      currentLocation.linkedMonsters.map(m => (
                        <div
                          key={m.id}
                          onClick={() => openEntityDetail('MONSTER', m.id, m)}
                          className="glass-panel-hover"
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '10px 14px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                            cursor: 'pointer'
                          }}
                          title="Clicca per aprire la scheda"
                        >
                          <div>
                            <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.95rem' }}>{m.name}</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {m.type || 'Creatura'} • GS/CR: {m.cr || 'N/D'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                            <span className="badge badge-rarity-artifact">HP {m.hp ?? '?'}</span>
                            <span className="badge badge-rarity-rare">CA {m.ac ?? '?'}</span>
                            <ChevronRight size={15} color="var(--text-dim)" />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {currentDetailTab === 'items' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(!currentLocation.linkedItems || currentLocation.linkedItems.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Nessun oggetto collegato a questo luogo.</p>
                    ) : (
                      currentLocation.linkedItems.map(item => (
                        <div
                          key={item.id}
                          onClick={() => openEntityDetail('ITEM', item.id, item)}
                          className="glass-panel-hover"
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border-subtle)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '10px 14px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            flexWrap: 'wrap',
                            cursor: 'pointer'
                          }}
                          title="Clicca per aprire la scheda"
                        >
                          <div>
                            <div style={{ color: '#fff', fontWeight: 600, fontSize: '0.95rem' }}>{item.name}</div>
                            <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                              {[item.type, item.value].filter(Boolean).join(' • ') || 'Oggetto'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {item.rarity && (
                              <span className="badge badge-rarity-uncommon">{item.rarity}</span>
                            )}
                            <ChevronRight size={15} color="var(--text-dim)" />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {currentDetailTab === 'quests' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {(!currentLocation.quests || currentLocation.quests.length === 0) ? (
                      <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>Nessuna quest collegata a questo luogo.</p>
                    ) : (
                      currentLocation.quests.map(q => (
                        <div
                          key={q.id}
                          onClick={() => openEntityDetail('QUEST', q.id, q)}
                          className="glass-panel-hover"
                          style={{
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid var(--border-gold)',
                            borderRadius: 'var(--radius-sm)',
                            padding: '10px 14px',
                            cursor: 'pointer'
                          }}
                          title="Clicca per aprire la scheda"
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <strong style={{ color: 'var(--accent-gold)', fontSize: '0.95rem' }}>{q.title}</strong>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <span className="badge badge-rarity-rare">{QUEST_STATUS_LABELS[q.status] || q.status}</span>
                              <ChevronRight size={15} color="var(--text-dim)" />
                            </div>
                          </div>
                          <p style={{ color: 'var(--text-main)', fontSize: '0.85rem', marginTop: '4px' }}>{q.objective}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </>
            )}

            {/* === CHARACTER / NPC DETAIL === */}
            {currentEntry.kind === 'CHARACTER' && currentEntry.data && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <Users size={20} color="var(--primary)" />
                      <h2 style={{ color: '#fff', fontSize: '1.5rem' }}>{currentEntry.data.name}</h2>
                      <span className={`badge ${currentEntry.data.isNpc ? 'badge-player' : 'badge-master'}`}>
                        {currentEntry.data.isNpc ? 'NPC' : 'PG'}
                      </span>
                    </div>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
                      {[currentEntry.data.race, currentEntry.data.class || currentEntry.data.role, currentEntry.data.level ? `Livello ${currentEntry.data.level}` : null, currentEntry.data.faction ? `Fazione: ${currentEntry.data.faction}` : null, currentEntry.data.attitude ? `Attitudine: ${currentEntry.data.attitude}` : null]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  </div>
                  <button onClick={closeDetailModal} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                    <X size={22} />
                  </button>
                </div>

                {currentEntry.data.avatarUrl && (
                  <img
                    src={currentEntry.data.avatarUrl}
                    alt={currentEntry.data.name}
                    style={{ width: '100%', maxHeight: '240px', objectFit: 'contain', borderRadius: 'var(--radius-sm)', background: '#070a10', marginBottom: '14px' }}
                  />
                )}

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '14px' }}>
                  <span className="badge badge-rarity-artifact">HP {currentEntry.data.hpCurrent ?? '?'}/{currentEntry.data.hpMax ?? '?'}</span>
                  <span className="badge badge-rarity-rare">CA {currentEntry.data.ac ?? '?'}</span>
                  {currentEntry.data.location && (
                    <button
                      type="button"
                      onClick={() => openLocationDetail(currentEntry.data!.location!.id, 'details', true)}
                      className="badge badge-rarity-uncommon"
                      style={{ cursor: 'pointer', border: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <MapPin size={11} /> {currentEntry.data.location.name}
                    </button>
                  )}
                </div>

                {currentEntry.data.stats && typeof currentEntry.data.stats === 'object' && Object.keys(currentEntry.data.stats).length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(85px, 1fr))', gap: '8px', marginBottom: '14px' }}>
                    {Object.entries(currentEntry.data.stats)
                      .filter(([k, v]) => typeof v !== 'object' && k !== 'dmNotes')
                      .map(([k, v]) => (
                        <div key={k} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{k}</div>
                          <div style={{ fontSize: '1.05rem', color: '#fff', fontWeight: 700 }}>{String(v)}</div>
                        </div>
                      ))}
                  </div>
                )}

                {currentEntry.data.secrets && isMaster && (
                  <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: 'var(--radius-sm)', padding: '10px 12px', marginBottom: '12px' }}>
                    <div style={{ fontSize: '0.78rem', color: '#fca5a5', fontWeight: 700, marginBottom: '4px' }}>🔒 Segreti DM</div>
                    <p style={{ color: 'var(--text-main)', fontSize: '0.88rem', whiteSpace: 'pre-wrap' }}>{currentEntry.data.secrets}</p>
                  </div>
                )}

                {currentEntry.data.inventoryNotes && (
                  <div style={{ marginBottom: '12px' }}>
                    <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Note Inventario</h4>
                    <p style={{ color: 'var(--text-main)', fontSize: '0.9rem', whiteSpace: 'pre-wrap' }}>{currentEntry.data.inventoryNotes}</p>
                  </div>
                )}

                {Array.isArray(currentEntry.data.items) && currentEntry.data.items.length > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>Oggetti assegnati</h4>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {currentEntry.data.items.map(it => (
                        <button
                          key={it.id}
                          type="button"
                          onClick={() => openEntityDetail('ITEM', it.id, it)}
                          className="grimoire-btn grimoire-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                        >
                          <Briefcase size={12} /> {it.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {Array.isArray(currentEntry.data.quests) && currentEntry.data.quests.length > 0 && (
                  <div style={{ marginBottom: '12px' }}>
                    <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>Quest collegate</h4>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {currentEntry.data.quests.map(q => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => openEntityDetail('QUEST', q.id, q)}
                          className="grimoire-btn grimoire-btn-secondary"
                          style={{ padding: '4px 9px', fontSize: '0.78rem' }}
                        >
                          <Compass size={12} /> {q.title}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <CustomPropertiesView properties={currentEntry.data.customProperties} isMaster={isMaster} />
              </div>
            )}

            {/* === MONSTER DETAIL === */}
            {currentEntry.kind === 'MONSTER' && currentEntry.data && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h2 style={{ color: '#fff', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Shield size={20} color="#fca5a5" /> {currentEntry.data.name}
                    </h2>
                    <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginTop: '4px' }}>
                      {currentEntry.data.type || 'Creatura'} • GS/CR: {currentEntry.data.cr || 'N/D'}
                    </p>
                  </div>
                  <button onClick={closeDetailModal} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                    <X size={22} />
                  </button>
                </div>

                {currentEntry.data.imageUrl && (
                  <img
                    src={currentEntry.data.imageUrl}
                    alt={currentEntry.data.name}
                    style={{ width: '100%', maxHeight: '240px', objectFit: 'contain', borderRadius: 'var(--radius-sm)', background: '#070a10', marginBottom: '14px' }}
                  />
                )}

                <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                  <span className="badge badge-rarity-artifact">HP {currentEntry.data.hp ?? '?'}</span>
                  <span className="badge badge-rarity-rare">CA {currentEntry.data.ac ?? '?'}</span>
                </div>

                {currentEntry.data.description && (
                  <div style={{ marginBottom: '14px' }}>
                    <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Descrizione</h4>
                    <p style={{ color: 'var(--text-main)', fontSize: '0.92rem', lineHeight: '1.5', whiteSpace: 'pre-wrap' }}>
                      {currentEntry.data.description}
                    </p>
                  </div>
                )}

                {currentEntry.data.stats && typeof currentEntry.data.stats === 'object' && Object.keys(currentEntry.data.stats).length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(85px, 1fr))', gap: '8px', marginBottom: '14px' }}>
                    {Object.entries(currentEntry.data.stats)
                      .filter(([k, v]) => typeof v !== 'object' && k !== 'dmNotes')
                      .map(([k, v]) => (
                        <div key={k} style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border-subtle)', borderRadius: '8px', padding: '8px', textAlign: 'center' }}>
                          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>{k}</div>
                          <div style={{ fontSize: '1.05rem', color: '#fff', fontWeight: 700 }}>{String(v)}</div>
                        </div>
                      ))}
                  </div>
                )}

                {currentEntry.data.actions && (
                  <div style={{ marginBottom: '14px' }}>
                    <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '6px' }}>Azioni</h4>
                    <pre style={{
                      background: 'rgba(0,0,0,0.28)',
                      border: '1px solid var(--border-subtle)',
                      borderRadius: 'var(--radius-sm)',
                      padding: '10px 12px',
                      color: 'var(--text-main)',
                      fontSize: '0.84rem',
                      whiteSpace: 'pre-wrap',
                      margin: 0
                    }}>
                      {typeof currentEntry.data.actions === 'string'
                        ? currentEntry.data.actions
                        : JSON.stringify(currentEntry.data.actions, null, 2)}
                    </pre>
                  </div>
                )}

                <CustomPropertiesView properties={currentEntry.data.customProperties} isMaster={isMaster} />
              </div>
            )}

            {/* === ITEM DETAIL === */}
            {currentEntry.kind === 'ITEM' && currentEntry.data && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h2 style={{ color: '#fff', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Briefcase size={20} color="var(--accent-gold)" /> {currentEntry.data.name}
                    </h2>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '6px' }}>
                      {currentEntry.data.rarity && <span className="badge badge-rarity-uncommon">{currentEntry.data.rarity}</span>}
                      {currentEntry.data.type && <span className="badge badge-rarity-rare">{currentEntry.data.type}</span>}
                      {currentEntry.data.value && <span className="badge" style={{ background: 'rgba(245,158,11,0.18)', color: 'var(--accent-gold)' }}>{currentEntry.data.value}</span>}
                      {currentEntry.data.weight != null && <span className="badge" style={{ background: 'rgba(255,255,255,0.08)', color: '#e2e8f0' }}>{currentEntry.data.weight} lb</span>}
                    </div>
                  </div>
                  <button onClick={closeDetailModal} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                    <X size={22} />
                  </button>
                </div>

                {currentEntry.data.lootGroup && (
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
                    Gruppo / Forziere: <strong>{currentEntry.data.lootGroup}</strong>
                  </p>
                )}

                {currentEntry.data.assignedCharacter && (
                  <div style={{ marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.86rem' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Posseduto da:</span>
                    <button
                      type="button"
                      onClick={() => openEntityDetail('CHARACTER', currentEntry.data!.assignedCharacter!.id, currentEntry.data!.assignedCharacter)}
                      className="grimoire-btn grimoire-btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                    >
                      <Users size={12} /> {currentEntry.data.assignedCharacter.name}
                    </button>
                  </div>
                )}

                <div style={{ marginBottom: '14px' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Descrizione</h4>
                  <p style={{ color: 'var(--text-main)', fontSize: '0.94rem', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                    {currentEntry.data.description || 'Nessuna descrizione inserita.'}
                  </p>
                </div>

                <CustomPropertiesView properties={currentEntry.data.customProperties} isMaster={isMaster} />
              </div>
            )}

            {/* === QUEST DETAIL === */}
            {currentEntry.kind === 'QUEST' && currentEntry.data && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '16px' }}>
                  <div>
                    <h2 style={{ color: 'var(--accent-gold)', fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <Compass size={20} color="var(--accent-gold)" /> {currentEntry.data.title}
                    </h2>
                    <span className="badge badge-rarity-rare" style={{ marginTop: '6px', display: 'inline-block' }}>
                      {QUEST_STATUS_LABELS[currentEntry.data.status] || currentEntry.data.status}
                    </span>
                  </div>
                  <button onClick={closeDetailModal} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
                    <X size={22} />
                  </button>
                </div>

                <div style={{ marginBottom: '14px' }}>
                  <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Obiettivo</h4>
                  <p style={{ color: '#fff', fontSize: '0.96rem', lineHeight: '1.5' }}>{currentEntry.data.objective}</p>
                </div>

                {currentEntry.data.description && (
                  <div style={{ marginBottom: '14px' }}>
                    <h4 style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>Dettagli</h4>
                    <p style={{ color: 'var(--text-main)', fontSize: '0.92rem', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                      {currentEntry.data.description}
                    </p>
                  </div>
                )}

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }}>
                  {currentEntry.data.linkedNpc && (
                    <button
                      type="button"
                      onClick={() => openEntityDetail('CHARACTER', currentEntry.data!.linkedNpc!.id, currentEntry.data!.linkedNpc)}
                      className="grimoire-btn grimoire-btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                    >
                      <Users size={12} /> {currentEntry.data.linkedNpc.name}
                    </button>
                  )}
                  {currentEntry.data.linkedLocation && (
                    <button
                      type="button"
                      onClick={() => openLocationDetail(currentEntry.data!.linkedLocation!.id, 'details', true)}
                      className="grimoire-btn grimoire-btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                    >
                      <MapPin size={12} /> {currentEntry.data.linkedLocation.name}
                    </button>
                  )}
                </div>

                <CustomPropertiesView properties={currentEntry.data.customProperties} isMaster={isMaster} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create / Edit Location Modal */}
      {(showAddModal || editingLocation) && (
        <div className="modal-responsive-backdrop">
          <div className="glass-panel modal-responsive-content animate-fade-in" style={{ maxWidth: '620px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h3 style={{ color: '#fff', fontSize: '1.3rem' }}>
                {editingLocation ? 'Modifica Luogo' : 'Aggiungi Luogo all\'Atlante'}
              </h3>
              <button onClick={resetForm} style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}><X size={20} /></button>
            </div>

            {/* Form Tabs */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '16px', borderBottom: '1px solid var(--border-subtle)', paddingBottom: '10px' }}>
              {[
                { id: 'base' as FormTab, label: 'Base', icon: MapPin },
                { id: 'properties' as FormTab, label: 'POI & Proprietà', icon: List },
                { id: 'links' as FormTab, label: `Entità Collegate (${selectedCharIds.length + selectedMonsterIds.length + selectedItemIds.length})`, icon: Link2 },
              ].map(t => {
                const Icon = t.icon;
                const active = formTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setFormTab(t.id)}
                    className={`grimoire-btn ${active ? 'grimoire-btn-primary' : 'grimoire-btn-secondary'}`}
                    style={{ padding: '6px 12px', fontSize: '0.82rem' }}
                  >
                    <Icon size={14} /> {t.label}
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleSaveLocation} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {formTab === 'base' && (
                <>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Nome del Luogo</label>
                    <input className="grimoire-input" value={name} onChange={e => setName(e.target.value)} placeholder="es. Taverna del Cinghiale Ubriaco, Foresta Sussurrante" required />
                  </div>
                  <div className="responsive-form-row-2">
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Luogo Superiore (Padre)</label>
                      <select className="grimoire-select" value={parentId} onChange={e => setParentId(e.target.value)}>
                        <option value="">Nessuno (Territorio Principale)</option>
                        {locations.filter(l => editingLocation ? l.id !== editingLocation.id : true).map(l => (
                          <option key={l.id} value={l.id}>{l.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Visibilità</label>
                      <select
                        className="grimoire-select"
                        value={visibility}
                        onChange={e => setVisibility(e.target.value as any)}
                      >
                        <option value="PUBLIC_PLAYERS">🌐 Pubblico ai Giocatori</option>
                        <option value="PRIVATE_MASTER">🔒 DM Only</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>URL Mappa / Immagine (Opzionale)</label>
                    <input className="grimoire-input" value={mapImageUrl} onChange={e => setMapImageUrl(e.target.value)} placeholder="https://..." />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Descrizione</label>
                    <textarea className="grimoire-textarea" rows={4} value={description} onChange={e => setDescription(e.target.value)} placeholder="Atmosfera, pericoli, botteghe..." />
                  </div>
                </>
              )}

              {formTab === 'properties' && (
                <>
                  {/* Points of Interest Editor */}
                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', color: '#fff', fontWeight: 600, marginBottom: '8px' }}>
                      Punti d'Interesse (POI)
                    </label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '10px' }}>
                      {pointsOfInterest.map((poi, idx) => (
                        <div key={poi.id || idx} style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '8px',
                          background: 'rgba(0,0,0,0.25)',
                          padding: '6px 10px',
                          borderRadius: '6px'
                        }}>
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600 }}>{poi.name}</div>
                            {poi.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{poi.description}</div>}
                          </div>
                          <button type="button" onClick={() => handleRemovePoi(idx)} style={{ background: 'none', border: 'none', color: '#fca5a5', cursor: 'pointer' }}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <input
                        className="grimoire-input"
                        placeholder="Nome POI (es. Altare Segreto)"
                        value={newPoiName}
                        onChange={e => setNewPoiName(e.target.value)}
                      />
                      <div style={{ display: 'flex', gap: '6px' }}>
                        <input
                          className="grimoire-input"
                          placeholder="Nota breve (opzionale)"
                          value={newPoiDesc}
                          onChange={e => setNewPoiDesc(e.target.value)}
                        />
                        <button type="button" onClick={handleAddPoi} className="grimoire-btn grimoire-btn-secondary" style={{ whiteSpace: 'nowrap' }}>
                          <Plus size={14} /> Aggiungi
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Custom Properties Editor */}
                  <CustomPropertiesEditor
                    properties={customProperties}
                    onChange={setCustomProperties}
                    isMaster={isMaster}
                  />
                </>
              )}

              {formTab === 'links' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
                    Collega riferimenti diretti a questo luogo. Le entità collegate <strong>non</strong> vengono aggiunte automaticamente ai nodi dello Story Path.
                  </p>

                  {/* Characters / NPCs */}
                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Users size={15} color="var(--primary)" /> Personaggi &amp; NPC ({selectedCharIds.length})
                    </div>
                    {availableCharacters.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Nessun personaggio disponibile nella campagna.</span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                        {availableCharacters.map(c => {
                          const selected = selectedCharIds.includes(c.id);
                          return (
                            <button
                              type="button"
                              key={c.id}
                              onClick={() => toggleSelection(c.id, setSelectedCharIds)}
                              className={`badge ${selected ? 'badge-master' : ''}`}
                              style={{
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                padding: '5px 10px',
                                background: selected ? 'rgba(139, 92, 246, 0.35)' : 'rgba(255,255,255,0.05)',
                                border: selected ? '1px solid var(--border-glow)' : '1px solid var(--border-subtle)',
                                color: selected ? '#fff' : 'var(--text-muted)'
                              }}
                            >
                              {selected ? '✓ ' : ''}{c.name} ({c.isNpc ? 'NPC' : 'PG'})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Monsters */}
                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Shield size={15} color="#fca5a5" /> Bestiario ({selectedMonsterIds.length})
                    </div>
                    {availableMonsters.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Nessun mostro disponibile nella campagna.</span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                        {availableMonsters.map(m => {
                          const selected = selectedMonsterIds.includes(m.id);
                          return (
                            <button
                              type="button"
                              key={m.id}
                              onClick={() => toggleSelection(m.id, setSelectedMonsterIds)}
                              className="badge"
                              style={{
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                padding: '5px 10px',
                                background: selected ? 'rgba(239, 68, 68, 0.3)' : 'rgba(255,255,255,0.05)',
                                border: selected ? '1px solid rgba(239, 68, 68, 0.6)' : '1px solid var(--border-subtle)',
                                color: selected ? '#fff' : 'var(--text-muted)'
                              }}
                            >
                              {selected ? '✓ ' : ''}{m.name} {m.cr ? `(GS ${m.cr})` : ''}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Items */}
                  <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--border-subtle)' }}>
                    <div style={{ fontSize: '0.85rem', color: '#fff', fontWeight: 600, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Briefcase size={15} color="var(--accent-gold)" /> Oggetti &amp; Loot ({selectedItemIds.length})
                    </div>
                    {availableItems.length === 0 ? (
                      <span style={{ fontSize: '0.8rem', color: 'var(--text-dim)' }}>Nessun oggetto disponibile nella campagna.</span>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', maxHeight: '140px', overflowY: 'auto' }}>
                        {availableItems.map(item => {
                          const selected = selectedItemIds.includes(item.id);
                          return (
                            <button
                              type="button"
                              key={item.id}
                              onClick={() => toggleSelection(item.id, setSelectedItemIds)}
                              className="badge"
                              style={{
                                cursor: 'pointer',
                                fontSize: '0.78rem',
                                padding: '5px 10px',
                                background: selected ? 'rgba(245, 158, 11, 0.28)' : 'rgba(255,255,255,0.05)',
                                border: selected ? '1px solid var(--border-gold)' : '1px solid var(--border-subtle)',
                                color: selected ? '#fff' : 'var(--text-muted)'
                              }}
                            >
                              {selected ? '✓ ' : ''}{item.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '10px' }}>
                <button type="button" onClick={resetForm} className="grimoire-btn grimoire-btn-secondary">Annulla</button>
                <button type="submit" className="grimoire-btn grimoire-btn-primary">
                  {editingLocation ? 'Salva Modifiche' : 'Salva Luogo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Conferma Eliminazione con Gestione Figli */}
      {deleteConfirmLocation && (
        <div className="modal-responsive-backdrop">
          <div className="glass-panel modal-responsive-content animate-fade-in" style={{ maxWidth: '460px', border: '1px solid rgba(239, 68, 68, 0.4)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: '#fca5a5', marginBottom: '12px' }}>
              <AlertTriangle size={24} />
              <h3 style={{ fontSize: '1.25rem' }}>Eliminare "{deleteConfirmLocation.name}"?</h3>
            </div>

            {deleteConfirmLocation.children && deleteConfirmLocation.children.length > 0 ? (
              <div style={{ background: 'rgba(239, 68, 68, 0.1)', padding: '12px', borderRadius: 'var(--radius-sm)', marginBottom: '16px', border: '1px solid rgba(239, 68, 68, 0.2)' }}>
                <p style={{ fontSize: '0.85rem', color: '#fecaca', marginBottom: '6px', fontWeight: 600 }}>
                  ⚠️ Attenzione: Questo luogo contiene {deleteConfirmLocation.children.length} sotto-luoghi:
                </p>
                <ul style={{ fontSize: '0.8rem', color: 'var(--text-muted)', paddingLeft: '20px', margin: 0 }}>
                  {deleteConfirmLocation.children.map(ch => (
                    <li key={ch.id}>{ch.name}</li>
                  ))}
                </ul>
                <p style={{ fontSize: '0.8rem', color: '#fde047', marginTop: '8px' }}>
                  I sotto-luoghi NON verranno cancellati, ma verranno <strong>svincolati</strong> e promossi a luoghi principali indipendenti.
                </p>
              </div>
            ) : (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '16px' }}>
                Sei sicuro di voler rimuovere questo luogo dall'atlante della campagna?
              </p>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                onClick={() => setDeleteConfirmLocation(null)}
                className="grimoire-btn grimoire-btn-secondary"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={confirmDeleteLocation}
                className="grimoire-btn grimoire-btn-danger"
              >
                Elimina e Svincola Figli
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
