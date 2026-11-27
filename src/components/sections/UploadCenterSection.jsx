import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  Upload, 
  FileText, 
  CheckCircle, 
  RefreshCw, 
  X, 
  Trash2, 
  Download, 
  AlertTriangle,
  HardDrive,
  FileCheck,
  Cpu,
  Layers,
  Sparkles,
  Database,
  Zap,
  Check,
  Eye,
  RotateCcw,
  Clock,
  Binary,
  MessageSquare,
  BookOpen
} from 'lucide-react';
import { useDocuments } from '../../context/DocumentContext';
import { useKnowledge } from '../../context/KnowledgeContext';
import PipelineVisualizationModal from '../upload/PipelineVisualizationModal';

export default function UploadCenterSection() {
  const navigate = useNavigate();
  const { 
    documents, 
    stats, 
    uploadQueue, 
    uploadBatch, 
    retryTask,
    removeDocument, 
    downloadFile,
    cancelTask 
  } = useDocuments();

  const { fetchKnowledge } = useKnowledge();

  const [isDragging, setIsDragging] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);
  const [toastType, setToastType] = useState('info');
  const [selectedDocForPipeline, setSelectedDocForPipeline] = useState(null);
  const fileInputRef = useRef(null);

  const showToast = (msg, type = 'info') => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  const handleFilesSelect = async (files) => {
    if (!files || files.length === 0) return;
    
    const allowedExts = ['.pdf', '.docx', '.txt', '.md'];
    const invalidFiles = [];
    const validFiles = [];

    // Check existing filenames to detect client-side duplicates upfront
    const existingFilenames = new Set([
      ...documents.map(d => d.original_filename?.toLowerCase()),
      ...uploadQueue.map(q => q.name?.toLowerCase())
    ]);

    Array.from(files).forEach(f => {
      const ext = '.' + f.name.split('.').pop().toLowerCase();
      if (!allowedExts.includes(ext)) {
        invalidFiles.push(f.name);
      } else if (f.size > 50 * 1024 * 1024) {
        showToast(`'${f.name}' exceeds the 50MB maximum size limit`, 'error');
      } else if (f.size === 0) {
        showToast(`'${f.name}' is empty (0 bytes) and cannot be processed`, 'error');
      } else if (existingFilenames.has(f.name.toLowerCase())) {
        showToast(`'${f.name}' is already in your vault or processing queue.`, 'warning');
      } else {
        validFiles.push(f);
      }
    });

    if (invalidFiles.length > 0) {
      showToast(`Unsupported format for: ${invalidFiles.join(', ')}. Supported: PDF, DOCX, TXT, MD.`, 'error');
    }

    if (validFiles.length > 0) {
      try {
        const { results, errors } = await uploadBatch(validFiles);
        if (results.length > 0) {
          showToast(`Successfully ingested and indexed ${results.length} document(s)!`, 'success');
          fetchKnowledge();
        }
        if (errors.length > 0) {
          showToast(`Upload note: ${errors.join('; ')}`, 'warning');
        }
      } catch (err) {
        showToast(err.message || 'Document upload failed', 'error');
      }
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFilesSelect(e.dataTransfer.files);
    }
  };

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  const formatRelativeTime = (isoString) => {
    if (!isoString) return 'Just now';
    try {
      const date = new Date(isoString);
      const now = new Date();
      const diffSecs = Math.floor((now - date) / 1000);
      if (diffSecs < 60) return 'Just now';
      const diffMins = Math.floor(diffSecs / 60);
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      return date.toLocaleDateString();
    } catch {
      return 'Recently';
    }
  };

  const getFormatBadgeColor = (ext) => {
    switch (ext?.toLowerCase()) {
      case '.pdf': return { bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: 'rgba(239, 68, 68, 0.3)' };
      case '.docx': return { bg: 'rgba(59, 130, 246, 0.15)', text: '#60a5fa', border: 'rgba(59, 130, 246, 0.3)' };
      case '.md': return { bg: 'rgba(168, 85, 247, 0.15)', text: '#c084fc', border: 'rgba(168, 85, 247, 0.3)' };
      case '.txt': return { bg: 'rgba(34, 197, 94, 0.15)', text: '#4ade80', border: 'rgba(34, 197, 94, 0.3)' };
      default: return { bg: 'rgba(148, 163, 184, 0.15)', text: '#94a3b8', border: 'rgba(148, 163, 184, 0.3)' };
    }
  };

  const PIPELINE_STAGES_SUMMARY = [
    { title: 'Upload', desc: 'File payload & SHA-256' },
    { title: 'Validation', desc: 'MIME & integrity check' },
    { title: 'Extraction', desc: 'PyMuPDF page parser' },
    { title: 'Cleaning', desc: 'NFC Unicode sanitize' },
    { title: 'Tokenization', desc: 'cl100k_base count' },
    { title: 'Chunking', desc: '800/150 contextual' },
    { title: 'Embedding', desc: '384d all-MiniLM' },
    { title: 'Vector DB', desc: 'ChromaDB HNSW' },
    { title: 'Ready for AI', desc: 'Grounded retrieval' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}
    >
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            style={{
              padding: '0.9rem 1.2rem',
              borderRadius: '0.75rem',
              background: toastType === 'error' ? 'rgba(239, 68, 68, 0.2)' : toastType === 'success' ? 'rgba(16, 185, 129, 0.2)' : toastType === 'warning' ? 'rgba(245, 158, 11, 0.2)' : 'rgba(59, 130, 246, 0.2)',
              border: `1px solid ${toastType === 'error' ? 'rgba(239, 68, 68, 0.4)' : toastType === 'success' ? 'rgba(16, 185, 129, 0.4)' : toastType === 'warning' ? 'rgba(245, 158, 11, 0.4)' : 'rgba(59, 130, 246, 0.4)'}`,
              color: toastType === 'error' ? '#fca5a5' : toastType === 'success' ? '#6ee7b7' : toastType === 'warning' ? '#fde68a' : '#93c5fd',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.8rem',
              backdropFilter: 'blur(10px)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.3)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              {toastType === 'error' ? <AlertTriangle size={18} /> : toastType === 'success' ? <CheckCircle size={18} /> : <Sparkles size={18} />}
              <span style={{ fontSize: '0.9rem', fontWeight: 500 }}>{toastMessage}</span>
            </div>
            <button 
              onClick={() => setToastMessage(null)} 
              style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer', padding: 0 }}
            >
              <X size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Intake Card & Quick Vault Overview */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '1.5rem' }}>
        {/* Dropzone Card */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', textAlign: 'left', position: 'relative' }}>
          <div className="card-header-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', margin: 0, fontSize: '1.25rem', fontWeight: 600 }}>
              <Upload size={22} className="logo-icon" /> Document Intake Center
            </h2>
            <div style={{ display: 'flex', gap: '0.4rem' }}>
              {['PDF', 'DOCX', 'TXT', 'MD'].map(ext => (
                <span key={ext} style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem', borderRadius: '0.3rem', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--glass-border)', color: 'var(--text-secondary)' }}>
                  {ext}
                </span>
              ))}
            </div>
          </div>

          <p className="card-desc" style={{ color: 'var(--text-muted)', fontSize: '0.88rem', margin: 0 }}>
            Ingest, tokenize, chunk, and embed knowledge documents with guaranteed vector indexing into ChromaDB.
          </p>

          <div
            className={`file-dropzone ${isDragging ? 'dragging' : ''}`}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            style={{
              border: `2px dashed ${isDragging ? 'var(--color-arctic-1)' : 'rgba(255,255,255,0.15)'}`,
              borderRadius: '0.85rem',
              padding: '2.5rem 1.5rem',
              textAlign: 'center',
              background: isDragging ? 'rgba(0, 212, 255, 0.05)' : 'rgba(255,255,255,0.01)',
              transition: 'all 0.25s ease',
              cursor: 'pointer'
            }}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={44} className="dropzone-icon" style={{ color: 'var(--color-arctic-1)', marginBottom: '0.8rem' }} />
            <p style={{ fontWeight: '600', marginBottom: '0.3rem', color: 'var(--color-arctic-1)', fontSize: '1rem' }}>
              Drag & drop documents to execute AI pipeline
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '1.2rem' }}>
              Supports multiple files up to 50MB each (.pdf, .docx, .txt, .md)
            </p>

            <input
              type="file"
              ref={fileInputRef}
              multiple
              accept=".pdf,.docx,.txt,.md"
              style={{ display: 'none' }}
              onChange={(e) => handleFilesSelect(e.target.files)}
            />

            <button 
              className="btn-white-solid" 
              onClick={(e) => { e.stopPropagation(); fileInputRef.current?.click(); }}
              style={{ padding: '0.65rem 1.4rem', fontWeight: 600, fontSize: '0.88rem', borderRadius: '0.5rem' }}
            >
              Browse Files
            </button>
          </div>

          {/* 9-Stage Process Flow Ribbon */}
          <div style={{ marginTop: '0.5rem' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Authoritative 9-Stage Ingestion Workflow
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(75px, 1fr))', gap: '0.4rem', marginTop: '0.5rem' }}>
              {PIPELINE_STAGES_SUMMARY.map((stg, i) => (
                <div key={i} style={{ padding: '0.4rem 0.3rem', borderRadius: '0.4rem', background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.06)', textAlign: 'center' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--color-arctic-1)' }}>{i + 1}. {stg.title}</div>
                  <div style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginTop: '0.1rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stg.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Study Library Statistics */}
        <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', textAlign: 'left' }}>
          <h3 style={{ fontSize: '1.05rem', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileCheck size={18} color="var(--color-arctic-1)" /> Knowledge Index
          </h3>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1rem', background: 'var(--input-bg)', borderRadius: '0.65rem', border: '1px solid rgba(255,255,255,0.05)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Documents:</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-arctic-1)', fontFamily: 'var(--font-mono)' }}>
                {stats.total_documents || documents.length}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Indexed Chunks:</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-arctic-1)', fontFamily: 'var(--font-mono)' }}>
                {stats.chunks_created || 0}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Dense Vectors:</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-arctic-1)', fontFamily: 'var(--font-mono)' }}>
                {stats.vectors_stored || stats.chunks_created || 0}
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Storage Used:</span>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-arctic-1)', fontFamily: 'var(--font-mono)' }}>
                {stats.total_storage_mb || 0} MB
              </span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>AI Status:</span>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: '#10b981', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <CheckCircle size={13} /> {stats.ai_ready_count || documents.filter(d => d.status === 'completed').length} Ready
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem' }}>
            <button 
              className="btn-white-outline" 
              onClick={() => navigate('/ai-workspace')}
              style={{ flex: 1, justifyContent: 'center', fontSize: '0.8rem', padding: '0.5rem' }}
            >
              <MessageSquare size={14} /> AI Chat
            </button>
            <button 
              className="btn-white-outline" 
              onClick={() => navigate('/learning-studio')}
              style={{ flex: 1, justifyContent: 'center', fontSize: '0.8rem', padding: '0.5rem' }}
            >
              <BookOpen size={14} /> Study
            </button>
          </div>
        </div>
      </div>

      {/* Dedicated Processing Queue */}
      {uploadQueue.length > 0 && (
        <div className="glass-card" style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <RefreshCw size={18} className="logo-icon" style={{ animation: uploadQueue.some(q => q.status === 'uploading') ? 'spin 2s linear infinite' : 'none' }} /> 
              Dedicated Processing Queue ({uploadQueue.length})
            </h3>
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              Live ingestion pipeline status
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {uploadQueue.map(task => {
              const badge = getFormatBadgeColor(task.extension);
              const isFailed = task.status === 'failed';
              const isDone = task.status === 'completed';

              return (
                <div 
                  key={task.id} 
                  style={{ 
                    padding: '1.1rem', 
                    background: 'var(--input-bg)', 
                    borderRadius: '0.65rem', 
                    border: isFailed ? '1px solid rgba(239, 68, 68, 0.4)' : isDone ? '1px solid rgba(16, 185, 129, 0.25)' : '1px solid rgba(255,255,255,0.06)' 
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <span 
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '0.3rem',
                          background: badge.bg,
                          color: badge.text,
                          border: `1px solid ${badge.border}`
                        }}
                      >
                        {task.extension?.replace('.', '').toUpperCase() || 'FILE'}
                      </span>
                      <span style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-arctic-1)' }}>{task.name}</span>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>({task.size})</span>
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                        <Clock size={11} /> {formatRelativeTime(task.uploadedAt)}
                      </span>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      {task.chunk_count !== null && (
                        <span style={{ fontSize: '0.75rem', padding: '0.15rem 0.5rem', borderRadius: '0.3rem', background: 'rgba(255,255,255,0.05)', color: 'var(--color-arctic-1)' }}>
                          {task.chunk_count} chunks
                        </span>
                      )}

                      <span 
                        style={{ 
                          fontSize: '0.8rem', 
                          color: isDone ? '#10b981' : isFailed ? '#f87171' : 'var(--color-arctic-1)', 
                          fontWeight: 600 
                        }}
                      >
                        {task.stage}
                      </span>

                      {/* View Pipeline Action */}
                      <button 
                        className="btn-white-outline" 
                        onClick={() => setSelectedDocForPipeline(task.doc || task)}
                        style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                        title="View Full Pipeline Stages"
                      >
                        <Eye size={12} /> Pipeline
                      </button>

                      {/* Retry Action */}
                      {isFailed && (
                        <button 
                          className="btn-white-solid" 
                          onClick={() => retryTask(task.id)}
                          style={{ padding: '0.3rem 0.6rem', fontSize: '0.75rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                          title="Retry failed upload"
                        >
                          <RotateCcw size={12} /> Retry
                        </button>
                      )}

                      {/* Remove Action */}
                      <button 
                        onClick={() => cancelTask(task.id)}
                        style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: '0.2rem' }}
                        title="Remove from queue"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ flex: 1, height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                      <div 
                        style={{ 
                          width: `${task.progress}%`, 
                          height: '100%', 
                          background: isFailed ? '#ef4444' : isDone ? '#10b981' : 'var(--color-arctic-1)',
                          transition: 'width 0.4s ease' 
                        }} 
                      />
                    </div>
                    <span style={{ fontSize: '0.8rem', fontFamily: 'var(--font-mono)', color: isDone ? '#10b981' : isFailed ? '#f87171' : 'var(--text-muted)' }}>
                      {task.progress}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Indexed Library Documents Grid */}
      <div className="glass-card" style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: '1.2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 600, margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <FileCheck size={20} color="var(--color-arctic-1)" /> Verified Knowledge Documents ({documents.length})
            </h3>
            <p style={{ margin: '0.2rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              Only documents that successfully completed text extraction, tokenization, and vector indexing are listed.
            </p>
          </div>
        </div>

        {documents.length === 0 ? (
          <div style={{ padding: '3.5rem 1rem', textAlign: 'center', color: 'var(--text-muted)' }}>
            <FileText size={44} style={{ opacity: 0.3, marginBottom: '0.8rem' }} />
            <p style={{ margin: 0, fontWeight: 600, fontSize: '1rem', color: 'var(--color-arctic-1)' }}>No knowledge documents yet</p>
            <p style={{ margin: '0.4rem 0 0 0', fontSize: '0.85rem' }}>Upload your first PDF or Word document above to begin building your personal AI knowledge base.</p>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '1rem' }}>
            {documents.map(doc => {
              const badgeStyle = getFormatBadgeColor(doc.file_extension);
              const isReady = doc.status === 'completed';

              return (
                <div 
                  key={doc.id}
                  style={{
                    padding: '1.2rem',
                    borderRadius: '0.75rem',
                    background: 'var(--input-bg)',
                    border: '1px solid rgba(255,255,255,0.06)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    gap: '1rem',
                    transition: 'border-color 0.2s ease'
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.6rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span 
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.35rem',
                            background: badgeStyle.bg,
                            color: badgeStyle.text,
                            border: `1px solid ${badgeStyle.border}`
                          }}
                        >
                          {doc.file_extension?.replace('.', '').toUpperCase() || 'FILE'}
                        </span>
                        {isReady ? (
                          <span 
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '0.35rem',
                              background: 'rgba(16, 185, 129, 0.15)',
                              color: '#34d399',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}
                          >
                            <Check size={11} /> Ready for AI
                          </span>
                        ) : (
                          <span 
                            style={{
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              padding: '0.2rem 0.5rem',
                              borderRadius: '0.35rem',
                              background: 'rgba(239, 68, 68, 0.15)',
                              color: '#f87171',
                              border: '1px solid rgba(239, 68, 68, 0.3)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.25rem'
                            }}
                          >
                            <AlertTriangle size={11} /> {doc.status}
                          </span>
                        )}
                      </div>

                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {formatRelativeTime(doc.uploaded_at)}
                      </span>
                    </div>

                    <h4 
                      style={{ 
                        margin: '0 0 0.5rem 0', 
                        fontSize: '0.98rem', 
                        fontWeight: 600, 
                        color: 'var(--color-arctic-1)', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis', 
                        whiteSpace: 'nowrap' 
                      }} 
                      title={doc.original_filename}
                    >
                      {doc.original_filename}
                    </h4>

                    {/* Rich Document Processing Metadata */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      <span>Size: {formatFileSize(doc.file_size)}</span>
                      {doc.page_count && <span>Pages: {doc.page_count}</span>}
                      {doc.word_count && <span>Words: {doc.word_count.toLocaleString()}</span>}
                      {doc.token_count && (
                        <span style={{ color: 'var(--color-arctic-1)', fontWeight: 600 }}>
                          Tokens: {doc.token_count.toLocaleString()}
                        </span>
                      )}
                      {doc.chunk_count && (
                        <span>Chunks: {doc.chunk_count}</span>
                      )}
                      {doc.processing_duration_ms && (
                        <span>Duration: {(doc.processing_duration_ms / 1000).toFixed(2)}s</span>
                      )}
                    </div>
                  </div>

                  {/* Actions Footer */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.8rem', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        className="btn-action"
                        onClick={() => setSelectedDocForPipeline(doc)}
                        title="View 9-Stage AI Ingestion Pipeline"
                        style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <Eye size={13} /> Pipeline
                      </button>

                      <button
                        className="btn-action"
                        onClick={() => downloadFile(doc.id, doc.original_filename)}
                        title="Download Document"
                        style={{ padding: '0.4rem 0.7rem', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                      >
                        <Download size={13} />
                      </button>
                    </div>

                    <button
                      onClick={() => removeDocument(doc.id)}
                      title="Delete Document"
                      style={{
                        background: 'rgba(239, 68, 68, 0.1)',
                        border: '1px solid rgba(239, 68, 68, 0.2)',
                        color: '#f87171',
                        borderRadius: '0.4rem',
                        padding: '0.4rem 0.6rem',
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 9-Stage Pipeline Visualization Modal */}
      <PipelineVisualizationModal
        isOpen={Boolean(selectedDocForPipeline)}
        onClose={() => setSelectedDocForPipeline(null)}
        document={selectedDocForPipeline}
      />
    </motion.div>
  );
}
