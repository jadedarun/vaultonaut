import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Search, 
  Plus, 
  FileText,
  Star,
  Bookmark,
  Layers,
  Folder,
  Download,
  Trash2,
  ExternalLink,
  Eye,
  CheckCircle,
  AlertCircle,
  RefreshCw,
  Cpu,
  Hash,
  Clock,
  Send,
  Upload,
  ChevronRight,
  X
} from 'lucide-react';
import { useKnowledge } from '../../context/KnowledgeContext';
import { useDocuments } from '../../context/DocumentContext';
import KnowledgeCard from '../knowledge/KnowledgeCard';
import KnowledgeEditorModal from '../knowledge/KnowledgeEditorModal';
import KnowledgeDeleteDialog from '../knowledge/KnowledgeDeleteDialog';
import PipelineVisualizationModal from '../upload/PipelineVisualizationModal';

function cleanTitle(title) {
  if (!title) return '';
  const uuidRegex = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
  if (title.startsWith('Flashcards -') && uuidRegex.test(title)) {
    return 'Flashcards';
  }
  if (title.startsWith('Quiz -') && uuidRegex.test(title)) {
    return 'Quiz';
  }
  return title;
}

function formatFileSize(bytes) {
  if (!bytes || bytes <= 0) return '0 KB';
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export default function KnowledgeVaultSection() {
  const navigate = useNavigate();
  const {
    items,
    total,
    page,
    totalPages,
    loading: knowledgeLoading,
    query: knowledgeQuery,
    setQuery: setKnowledgeQuery,
    category,
    setCategory,
    sort,
    setSort,
    order,
    setOrder,
    filterType,
    setFilterType,
    setPage,
    createItem,
    updateItem,
    deleteItem,
    toggleFav,
    togglePin
  } = useKnowledge();

  const {
    documents,
    loading: docsLoading,
    removeDocument,
    downloadFile
  } = useDocuments();

  // Navigation Structure: Collections | Documents | Favorites
  const [activeNav, setActiveNav] = useState('documents');
  const [docSearchQuery, setDocSearchQuery] = useState('');
  const [docFormatFilter, setDocFormatFilter] = useState('all'); // all | pdf | docx | txt | md

  // Modals state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingItem, setDeletingItem] = useState(null);

  // Document pipeline / preview modal
  const [selectedDocForPipeline, setSelectedDocForPipeline] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);

  const categories = ['All', 'General', 'AI Engineering', 'System Design', 'Machine Learning', 'College Notes', 'Personal Notes', 'Documents', 'Quizzes', 'Flashcards'];

  // Filtered documents for the Documents view
  const filteredDocuments = useMemo(() => {
    return (documents || []).filter(doc => {
      const nameMatch = !docSearchQuery || (doc.original_filename || '').toLowerCase().includes(docSearchQuery.toLowerCase());
      const formatMatch = docFormatFilter === 'all' || 
        (doc.file_extension || '').toLowerCase().replace('.', '') === docFormatFilter.toLowerCase();
      return nameMatch && formatMatch;
    });
  }, [documents, docSearchQuery, docFormatFilter]);

  // Compute collection counts
  const collectionCounts = useMemo(() => {
    const counts = {};
    (items || []).forEach(item => {
      const cat = item.category || 'General';
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return counts;
  }, [items]);

  const handleOpenCreate = () => {
    setEditingItem(null);
    setEditorOpen(true);
  };

  const handleOpenEdit = (item) => {
    setEditingItem(item);
    setEditorOpen(true);
  };

  const handleSaveDocument = async (payload) => {
    if (editingItem) {
      await updateItem(editingItem.id, payload);
    } else {
      await createItem(payload);
      setCategory('All');
      setFilterType('all');
    }
  };

  const handleOpenDelete = (item) => {
    setDeletingItem(item);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (deletingItem) {
      await deleteItem(deletingItem.id);
      setDeleteDialogOpen(false);
      setDeletingItem(null);
    }
  };

  const handleNavChange = (nav) => {
    setActiveNav(nav);
    if (nav === 'favorites') {
      setFilterType('favorite');
    } else if (nav === 'collections') {
      setFilterType('all');
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.8rem', textAlign: 'left' }}
    >
      {/* Header Bar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>Knowledge Vault</h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Central repository of ingested documents, structured notes, and knowledge collections.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
          <button className="btn-white-outline" onClick={() => navigate('/upload-center')} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Upload size={15} /> Upload Documents
          </button>
          <button className="btn-white-solid" onClick={handleOpenCreate} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <Plus size={15} /> Create Note
          </button>
        </div>
      </div>

      {/* Navigation Structure: Collections | Documents | Favorites */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: '0.5rem', 
        background: 'var(--input-bg)', 
        padding: '0.35rem', 
        borderRadius: '0.6rem', 
        border: '1px solid var(--glass-border)',
        width: 'fit-content'
      }}>
        {[
          { id: 'documents', label: 'Documents', icon: FileText, count: documents?.length || 0 },
          { id: 'collections', label: 'Collections', icon: Layers, count: Object.keys(collectionCounts).length },
          { id: 'favorites', label: 'Favorites', icon: Star, count: (items || []).filter(i => i.favorite).length }
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleNavChange(tab.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                padding: '0.5rem 1.1rem',
                borderRadius: '0.45rem',
                border: 'none',
                cursor: 'pointer',
                fontWeight: isActive ? 600 : 500,
                fontSize: '0.88rem',
                background: isActive ? 'var(--color-arctic-1)' : 'transparent',
                color: isActive ? 'var(--bg-dark)' : 'var(--text-secondary)',
                transition: 'all 0.15s ease'
              }}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
              <span style={{
                fontSize: '0.75rem',
                padding: '0.1rem 0.4rem',
                borderRadius: '1rem',
                background: isActive ? 'rgba(0,0,0,0.15)' : 'rgba(255,255,255,0.06)',
                color: isActive ? 'var(--bg-dark)' : 'var(--text-muted)'
              }}>
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ======================================================== */}
      {/* VIEW 1: DOCUMENTS (Ingested PDF, DOCX, TXT, MD with Metadata) */}
      {/* ======================================================== */}
      {activeNav === 'documents' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
          {/* Documents Toolbar */}
          <div className="glass-card" style={{ padding: '1.2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            {/* Search */}
            <div style={{ flex: '1 1 250px', position: 'relative' }}>
              <input
                type="text"
                placeholder="Search documents by name..."
                className="input-field"
                value={docSearchQuery}
                onChange={(e) => setDocSearchQuery(e.target.value)}
                style={{ width: '100%', paddingLeft: '2.5rem' }}
              />
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
            </div>

            {/* Format Filter Pills */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginRight: '0.3rem' }}>Format:</span>
              {[
                { id: 'all', label: 'All' },
                { id: 'pdf', label: 'PDF' },
                { id: 'docx', label: 'DOCX' },
                { id: 'txt', label: 'TXT' },
                { id: 'md', label: 'MD' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => setDocFormatFilter(f.id)}
                  style={{
                    padding: '0.3rem 0.7rem',
                    fontSize: '0.8rem',
                    borderRadius: '0.35rem',
                    border: '1px solid var(--glass-border)',
                    background: docFormatFilter === f.id ? 'var(--color-arctic-1)' : 'var(--input-bg)',
                    color: docFormatFilter === f.id ? 'var(--bg-dark)' : 'var(--text-secondary)',
                    cursor: 'pointer',
                    fontWeight: docFormatFilter === f.id ? 600 : 400
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Loading */}
          {docsLoading && (!documents || documents.length === 0) && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1.2rem' }}>
              {[1, 2, 3].map(i => (
                <div key={i} className="glass-card" style={{ padding: '1.5rem', height: '200px', opacity: 0.5, animation: 'pulse 1.5s infinite' }}>
                  <div style={{ width: '40%', height: '16px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', marginBottom: '1rem' }} />
                  <div style={{ width: '80%', height: '20px', background: 'rgba(255,255,255,0.1)', borderRadius: '4px', marginBottom: '0.6rem' }} />
                  <div style={{ width: '100%', height: '12px', background: 'rgba(255,255,255,0.05)', borderRadius: '4px' }} />
                </div>
              ))}
            </div>
          )}

          {/* Empty State */}
          {!docsLoading && filteredDocuments.length === 0 && (
            <div className="glass-card" style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <FileText size={48} color="var(--text-muted)" style={{ margin: '0 auto 1rem auto' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginBottom: '0.4rem' }}>
                No Documents Ingested
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: '420px', margin: '0 auto 1.5rem auto' }}>
                {docSearchQuery || docFormatFilter !== 'all'
                  ? 'No documents match your active search filter.'
                  : 'Your document vault is currently empty. Ingest PDF, Word, TXT, or Markdown files to populate your knowledge base.'}
              </p>
              <button className="btn-white-solid" style={{ margin: '0 auto' }} onClick={() => navigate('/upload-center')}>
                <Upload size={16} /> Go to Upload Center
              </button>
            </div>
          )}

          {/* Ingested Documents Grid with Complete Metadata */}
          {filteredDocuments.length > 0 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '1.2rem' }}>
              {filteredDocuments.map(doc => {
                const ext = (doc.file_extension || '').replace('.', '').toUpperCase();
                const isCompleted = doc.status === 'completed';
                const isFailed = doc.status === 'failed';
                const uploadDate = new Date(doc.uploaded_at || doc.created_at || Date.now()).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                });

                return (
                  <div 
                    key={doc.id}
                    className="glass-card"
                    style={{
                      padding: '1.3rem',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      gap: '1rem',
                      textAlign: 'left',
                      transition: 'border-color 0.2s ease'
                    }}
                  >
                    <div>
                      {/* Top Badges: File Type & Status */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.8rem' }}>
                        <span 
                          className="badge-tag" 
                          style={{ 
                            fontSize: '0.75rem', 
                            fontWeight: 700,
                            background: ext === 'PDF' ? 'rgba(239, 68, 68, 0.15)' : ext === 'DOCX' ? 'rgba(59, 130, 246, 0.15)' : 'rgba(255, 255, 255, 0.1)',
                            color: ext === 'PDF' ? '#f87171' : ext === 'DOCX' ? '#60a5fa' : 'var(--color-arctic-1)',
                            border: '1px solid rgba(255, 255, 255, 0.1)'
                          }}
                        >
                          {ext || 'FILE'}
                        </span>

                        <span 
                          style={{ 
                            fontSize: '0.72rem', 
                            padding: '0.2rem 0.55rem', 
                            borderRadius: '0.35rem',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            background: isCompleted ? 'rgba(16, 185, 129, 0.15)' : isFailed ? 'rgba(239, 68, 68, 0.15)' : 'rgba(59, 130, 246, 0.15)',
                            color: isCompleted ? '#34d399' : isFailed ? '#f87171' : '#60a5fa',
                            border: `1px solid ${isCompleted ? 'rgba(16, 185, 129, 0.3)' : isFailed ? 'rgba(239, 68, 68, 0.3)' : 'rgba(59, 130, 246, 0.3)'}`
                          }}
                        >
                          {isCompleted ? <CheckCircle size={11} /> : isFailed ? <AlertCircle size={11} /> : <RefreshCw size={11} className="spin-icon" />}
                          {isCompleted ? 'Ready for AI' : isFailed ? 'Failed' : 'Processing'}
                        </span>
                      </div>

                      {/* Document Name */}
                      <h3 
                        style={{ 
                          fontSize: '1.05rem', 
                          fontWeight: 600, 
                          color: 'var(--color-arctic-1)', 
                          margin: '0 0 0.4rem 0', 
                          lineHeight: '1.3',
                          wordBreak: 'break-word'
                        }}
                        title={doc.original_filename}
                      >
                        {doc.original_filename}
                      </h3>

                      {/* File Size & Upload Date */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.9rem' }}>
                        <span>{formatFileSize(doc.file_size)}</span>
                        <span>•</span>
                        <span>Uploaded {uploadDate}</span>
                      </div>

                      {/* Metadata Grid (Words, Tokens, Chunks) */}
                      <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(3, 1fr)', 
                        gap: '0.5rem', 
                        background: 'var(--input-bg)', 
                        padding: '0.65rem 0.8rem', 
                        borderRadius: '0.45rem', 
                        border: '1px solid var(--glass-border)',
                        textAlign: 'center'
                      }}>
                        <div>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>Words</span>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                            {(doc.word_count || 0).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>Tokens</span>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                            {(doc.token_count || 0).toLocaleString()}
                          </span>
                        </div>
                        <div>
                          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'block' }}>Chunks</span>
                          <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                            {doc.chunk_count || 0}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Action Footer */}
                    <div style={{ borderTop: '1px solid rgba(255, 255, 255, 0.05)', paddingTop: '0.8rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button 
                          className="btn-white-outline"
                          onClick={() => setSelectedDocForPipeline(doc)}
                          title="Inspect 9-stage processing pipeline"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <Cpu size={12} /> Pipeline
                        </button>
                        <button 
                          className="btn-white-outline"
                          onClick={() => setPreviewDoc(doc)}
                          title="Preview document metadata & details"
                          style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                        >
                          <Eye size={12} /> Inspect
                        </button>
                      </div>

                      <div style={{ display: 'flex', gap: '0.3rem' }}>
                        <button 
                          className="btn-icon-only" 
                          style={{ padding: '0.35rem', border: 'none', background: 'transparent' }}
                          onClick={() => downloadFile(doc.id, doc.original_filename)}
                          title="Download original file"
                        >
                          <Download size={14} color="var(--text-secondary)" />
                        </button>
                        <button 
                          className="btn-icon-only" 
                          style={{ padding: '0.35rem', border: 'none', background: 'transparent' }}
                          onClick={() => removeDocument(doc.id)}
                          title="Delete document"
                        >
                          <Trash2 size={14} color="#f87171" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 2: COLLECTIONS (Categorized Knowledge Vault Folders) */}
      {/* ======================================================== */}
      {activeNav === 'collections' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {/* Collection Folders Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '1rem' }}>
            {categories.filter(c => c !== 'All').map(cat => {
              const count = collectionCounts[cat] || 0;
              const isSelected = category === cat;

              return (
                <div 
                  key={cat}
                  onClick={() => setCategory(isSelected ? 'All' : cat)}
                  className="glass-card"
                  style={{
                    padding: '1.2rem',
                    cursor: 'pointer',
                    border: isSelected ? '1px solid var(--color-arctic-1)' : '1px solid var(--glass-border)',
                    background: isSelected ? 'rgba(255, 255, 255, 0.05)' : 'var(--glass-card)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
                    <div style={{
                      width: 36,
                      height: 36,
                      borderRadius: '0.45rem',
                      background: 'rgba(255, 255, 255, 0.05)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: isSelected ? 'var(--color-arctic-1)' : 'var(--text-secondary)'
                    }}>
                      <Folder size={18} />
                    </div>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>{cat}</h4>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{count} {count === 1 ? 'item' : 'items'}</span>
                    </div>
                  </div>

                  <ChevronRight size={14} color={isSelected ? 'var(--color-arctic-1)' : 'var(--text-muted)'} />
                </div>
              );
            })}
          </div>

          {/* Filter Bar for Active Collection */}
          <div className="glass-card" style={{ padding: '1.2rem', display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Viewing Collection:</span>
              <span className="badge-tag" style={{ fontSize: '0.85rem', padding: '0.3rem 0.7rem' }}>
                {category}
              </span>
              {category !== 'All' && (
                <button 
                  onClick={() => setCategory('All')} 
                  style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '0.8rem', textDecoration: 'underline' }}
                >
                  Clear filter
                </button>
              )}
            </div>

            <div style={{ flex: '1 1 200px', position: 'relative' }}>
              <input
                type="text"
                placeholder="Search collection items..."
                className="input-field"
                value={knowledgeQuery}
                onChange={(e) => { setKnowledgeQuery(e.target.value); setPage(1); }}
                style={{ width: '100%', paddingLeft: '2.5rem' }}
              />
              <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '0.8rem', top: '50%', transform: 'translateY(-50%)' }} />
            </div>
          </div>

          {/* Knowledge Cards */}
          {items.length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.2rem' }}>
              {items.map(item => (
                <KnowledgeCard
                  key={item.id}
                  item={item}
                  onEdit={handleOpenEdit}
                  onDelete={handleOpenDelete}
                  onToggleFav={toggleFav}
                  onTogglePin={togglePin}
                />
              ))}
            </div>
          ) : (
            <div className="glass-card" style={{ padding: '3.5rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <p style={{ margin: 0 }}>No items found in this collection.</p>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* VIEW 3: FAVORITES (Starred Documents & Knowledge Items) */}
      {/* ======================================================== */}
      {activeNav === 'favorites' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
          <div className="glass-card" style={{ padding: '1.2rem' }}>
            <span style={{ fontSize: '0.9rem', color: 'var(--color-arctic-1)', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Star size={16} color="#eab308" fill="#eab308" /> Favorite Knowledge Items
            </span>
          </div>

          {items.filter(i => i.favorite).length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '1.2rem' }}>
              {items.filter(i => i.favorite).map(item => (
                <KnowledgeCard
                  key={item.id}
                  item={item}
                  onEdit={handleOpenEdit}
                  onDelete={handleOpenDelete}
                  onToggleFav={toggleFav}
                  onTogglePin={togglePin}
                />
              ))}
            </div>
          ) : (
            <div className="glass-card" style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)' }}>
              <Star size={44} color="var(--text-muted)" style={{ margin: '0 auto 1rem auto' }} />
              <h3 style={{ fontSize: '1.2rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginBottom: '0.4rem' }}>
                No Favorites Marked
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', maxWidth: '380px', margin: '0 auto' }}>
                Star any document or note in your Knowledge Vault to quickly access it here.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Document Detailed Preview Modal */}
      {previewDoc && (
        <div 
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0, 0, 0, 0.75)',
            backdropFilter: 'blur(8px)',
            zIndex: 1000,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
          onClick={() => setPreviewDoc(null)}
        >
          <div 
            className="glass-card"
            style={{
              width: '100%',
              maxWidth: '600px',
              maxHeight: '85vh',
              overflowY: 'auto',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '1.2rem',
              position: 'relative'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <span className="badge-tag" style={{ marginBottom: '0.4rem', display: 'inline-block' }}>
                  {previewDoc.file_extension}
                </span>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-arctic-1)' }}>
                  {previewDoc.original_filename}
                </h3>
              </div>
              <button 
                onClick={() => setPreviewDoc(null)}
                style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            {/* Document Details Grid */}
            <div style={{ 
              display: 'grid', 
              gridTemplateColumns: 'repeat(2, 1fr)', 
              gap: '0.8rem', 
              background: 'var(--input-bg)', 
              padding: '1rem', 
              borderRadius: '0.5rem', 
              border: '1px solid var(--glass-border)' 
            }}>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>File Size</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                  {formatFileSize(previewDoc.file_size)}
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Upload Date</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                  {new Date(previewDoc.uploaded_at || previewDoc.created_at).toLocaleString()}
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Word Count</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                  {(previewDoc.word_count || 0).toLocaleString()} words
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Token Count</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                  {(previewDoc.token_count || 0).toLocaleString()} tokens (tiktoken)
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Chunks Indexed</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                  {previewDoc.chunk_count || 0} chunks in ChromaDB
                </div>
              </div>
              <div>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Status</span>
                <div style={{ fontSize: '0.95rem', fontWeight: 600, color: '#34d399' }}>
                  {previewDoc.status === 'completed' ? 'AI Ready & Indexed' : previewDoc.status}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <button 
                className="btn-white-outline"
                onClick={() => {
                  setSelectedDocForPipeline(previewDoc);
                  setPreviewDoc(null);
                }}
              >
                <Cpu size={15} /> View 9-Stage Pipeline
              </button>
              <button 
                className="btn-white-solid"
                onClick={() => {
                  setPreviewDoc(null);
                  navigate('/ai-workspace');
                }}
              >
                <Send size={15} /> Ask in AI Workspace
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 9-Stage Processing Pipeline Modal */}
      <PipelineVisualizationModal
        isOpen={Boolean(selectedDocForPipeline)}
        onClose={() => setSelectedDocForPipeline(null)}
        document={selectedDocForPipeline}
      />

      {/* Editor Modal */}
      <KnowledgeEditorModal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveDocument}
        initialData={editingItem}
      />

      {/* Delete Confirmation Dialog */}
      <KnowledgeDeleteDialog
        isOpen={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        onConfirm={handleConfirmDelete}
        itemTitle={cleanTitle(deletingItem?.title || '')}
      />
    </motion.div>
  );
}
