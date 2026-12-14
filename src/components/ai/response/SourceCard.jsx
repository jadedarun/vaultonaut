import { useAIWorkspace } from '../../../context/AIWorkspaceContext';
import { FileText, ExternalLink } from 'lucide-react';

export default function SourceCard({ citation }) {
  const { setSelectedCitation } = useAIWorkspace();
  const pageNum = citation.page_number || citation.page_num;
  const pageLabel = pageNum ? `Page ${pageNum}` : `Passage ${(citation.chunk_index ?? 0) + 1}`;

  return (
    <div
      onClick={() => setSelectedCitation(citation)}
      style={{
        padding: '0.6rem 0.85rem',
        borderRadius: '0.5rem',
        background: 'rgba(255, 255, 255, 0.03)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.4rem',
        transition: 'all 0.2s ease',
        position: 'relative'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'rgba(0, 212, 255, 0.4)';
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.06)';
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.08)';
        e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)';
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
          <FileText size={14} color="var(--color-arctic-1)" />
          <span 
            style={{ 
              fontWeight: 600, 
              fontSize: '0.82rem', 
              color: 'var(--color-arctic-1)', 
              overflow: 'hidden', 
              textOverflow: 'ellipsis', 
              whiteSpace: 'nowrap' 
            }}
            title={citation.document_title || citation.filename}
          >
            {citation.document_title || citation.filename}
          </span>
        </div>

        <span
          style={{
            fontSize: '0.7rem',
            padding: '0.15rem 0.45rem',
            borderRadius: '0.3rem',
            background: 'rgba(59, 130, 246, 0.15)',
            color: '#60a5fa',
            border: '1px solid rgba(59, 130, 246, 0.3)',
            fontWeight: 600,
            whiteSpace: 'nowrap'
          }}
        >
          {pageLabel}
        </span>
      </div>

      {citation.snippet && (
        <div 
          style={{
            fontSize: '0.74rem',
            color: 'var(--text-secondary)',
            lineHeight: '1.4',
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            background: 'rgba(255, 255, 255, 0.02)',
            padding: '0.35rem 0.5rem',
            borderRadius: '0.3rem',
            borderLeft: '2px solid var(--color-arctic-1)',
            fontStyle: 'italic'
          }}
          title={citation.snippet}
        >
          "{citation.snippet.trim()}"
        </div>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.73rem', color: 'var(--text-muted)', gap: '0.5rem' }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {citation.section_title || 'View source'}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: '0.2rem', color: 'var(--color-arctic-1)', flexShrink: 0 }}>
          Inspect <ExternalLink size={10} />
        </span>
      </div>
    </div>
  );
}
