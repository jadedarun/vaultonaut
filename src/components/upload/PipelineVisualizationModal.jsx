import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle, 
  RefreshCw, 
  AlertCircle, 
  Circle, 
  X, 
  Cpu, 
  Database, 
  Layers, 
  FileText, 
  ShieldCheck, 
  Sparkles,
  Clock,
  Hash,
  Binary
} from 'lucide-react';

const STAGE_ICONS = {
  upload: FileText,
  validation: ShieldCheck,
  extraction: FileText,
  cleaning: Sparkles,
  tokenization: Binary,
  chunking: Layers,
  embedding: Cpu,
  vector_indexing: Database,
  completion: CheckCircle
};

export default function PipelineVisualizationModal({ isOpen, onClose, document: doc }) {
  if (!isOpen || !doc) return null;

  const stages = doc.pipeline_stages || [
    { id: 'upload', label: 'File Upload', status: 'completed', details: `Uploaded ${doc.original_filename || doc.name}` },
    { id: 'validation', label: 'File Validation', status: 'completed', details: 'Format and SHA-256 integrity verified' },
    { id: 'extraction', label: 'Text Extraction', status: doc.status === 'completed' ? 'completed' : 'processing', details: `Extracted ${doc.character_count || (doc.word_count ? doc.word_count * 5 : 'content')} characters across ${doc.page_count || 1} page(s)` },
    { id: 'cleaning', label: 'Text Cleaning & Normalization', status: doc.status === 'completed' ? 'completed' : 'pending', details: 'NFC Unicode normalization, whitespace normalization' },
    { id: 'tokenization', label: 'Tokenization & Token Counting', status: doc.status === 'completed' ? 'completed' : 'pending', details: `${doc.token_count || 0} tokens (cl100k_base model tokenizer)` },
    { id: 'chunking', label: 'Text Chunking', status: doc.status === 'completed' ? 'completed' : 'pending', details: `${doc.chunk_count || 0} chunks (strategy: fixed_overlap 800/150)` },
    { id: 'embedding', label: 'Embedding Generation', status: doc.status === 'completed' ? 'completed' : 'pending', details: '384-dim dense vectors (all-MiniLM-L6-v2) with SQLite cache' },
    { id: 'vector_indexing', label: 'Vector Database Indexing', status: doc.status === 'completed' ? 'completed' : 'pending', details: 'ChromaDB HNSW cosine index' },
    { id: 'completion', label: 'Processing Completion', status: doc.status === 'completed' ? 'completed' : 'pending', details: 'Knowledge Vault linked • Ready for AI Workspace' }
  ];

  const getStatusBadge = (status) => {
    switch (status) {
      case 'completed':
        return { bg: 'rgba(16, 185, 129, 0.15)', text: '#34d399', border: 'rgba(16, 185, 129, 0.3)', icon: CheckCircle, label: 'Completed' };
      case 'processing':
        return { bg: 'rgba(59, 130, 246, 0.15)', text: '#60a5fa', border: 'rgba(59, 130, 246, 0.3)', icon: RefreshCw, label: 'Processing' };
      case 'failed':
        return { bg: 'rgba(239, 68, 68, 0.15)', text: '#f87171', border: 'rgba(239, 68, 68, 0.3)', icon: AlertCircle, label: 'Failed' };
      default:
        return { bg: 'rgba(255, 255, 255, 0.05)', text: '#94a3b8', border: 'rgba(255, 255, 255, 0.1)', icon: Circle, label: 'Pending' };
    }
  };

  return (
    <AnimatePresence>
      <div 
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 9999,
          background: 'rgba(0, 0, 0, 0.75)',
          backdropFilter: 'blur(8px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1.5rem',
          boxSizing: 'border-box'
        }}
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          transition={{ duration: 0.2 }}
          className="glass-card"
          style={{
            maxWidth: '680px',
            width: '100%',
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            gap: '1.2rem',
            padding: '1.8rem',
            background: 'rgba(15, 18, 25, 0.95)',
            border: '1px solid var(--glass-border)',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.6)',
            boxSizing: 'border-box',
            overflow: 'hidden'
          }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Modal Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--glass-border)', paddingBottom: '1rem' }}>
            <div>
              <span className="badge-tag" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                <Cpu size={12} /> AI Document Ingestion Pipeline
              </span>
              <h2 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                {doc.original_filename || doc.name}
              </h2>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '0.4rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                <span>Format: {(doc.file_extension || doc.extension || '').replace('.', '').toUpperCase()}</span>
                {doc.processing_duration_ms && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Clock size={12} /> {(doc.processing_duration_ms / 1000).toFixed(2)}s duration
                  </span>
                )}
                {doc.token_count && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Binary size={12} /> {doc.token_count.toLocaleString()} tokens
                  </span>
                )}
                {doc.chunk_count && (
                  <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Layers size={12} /> {doc.chunk_count} chunks
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={onClose}
              style={{
                background: 'rgba(255, 255, 255, 0.05)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                color: 'var(--text-muted)',
                borderRadius: '0.4rem',
                padding: '0.4rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Close"
            >
              <X size={18} />
            </button>
          </div>

          {/* 9 Stages Pipeline Flow */}
          <div style={{ overflowY: 'auto', paddingRight: '0.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {stages.map((stage, idx) => {
              const badge = getStatusBadge(stage.status);
              const Icon = STAGE_ICONS[stage.id] || Cpu;
              const isSpinning = stage.status === 'processing';

              return (
                <div
                  key={stage.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1rem',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.6rem',
                    background: stage.status === 'completed' 
                      ? 'rgba(16, 185, 129, 0.03)' 
                      : stage.status === 'processing' 
                      ? 'rgba(59, 130, 246, 0.05)' 
                      : 'rgba(255, 255, 255, 0.02)',
                    border: `1px solid ${stage.status === 'completed' ? 'rgba(16, 185, 129, 0.15)' : stage.status === 'processing' ? 'rgba(59, 130, 246, 0.25)' : 'rgba(255, 255, 255, 0.05)'}`,
                    transition: 'all 0.2s ease'
                  }}
                >
                  {/* Step Number & Icon */}
                  <div 
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: badge.bg,
                      border: `1px solid ${badge.border}`,
                      color: badge.text,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}
                  >
                    <Icon size={15} style={isSpinning ? { animation: 'spin 1.5s linear infinite' } : {}} />
                  </div>

                  {/* Stage Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.15rem' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        STAGE {idx + 1}
                      </span>
                      <span style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                        {stage.label}
                      </span>
                    </div>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      {stage.details}
                    </p>
                  </div>

                  {/* Status Pill */}
                  <div 
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.3rem',
                      padding: '0.2rem 0.55rem',
                      borderRadius: '1rem',
                      background: badge.bg,
                      border: `1px solid ${badge.border}`,
                      color: badge.text,
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      flexShrink: 0
                    }}
                  >
                    {badge.label}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Modal Footer */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.8rem', borderTop: '1px solid var(--glass-border)' }}>
            <button className="btn-white-solid" onClick={onClose} style={{ fontSize: '0.85rem', padding: '0.5rem 1.2rem' }}>
              Done
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
