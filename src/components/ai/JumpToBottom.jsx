import { ArrowDown } from 'lucide-react';

export default function JumpToBottom({ visible, onClick }) {
  if (!visible) return null;

  return (
    <div
      style={{
        position: 'absolute',
        bottom: '16px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 50,
        pointerEvents: 'none',
        display: 'flex',
        justifyContent: 'center',
        width: 'max-content',
        maxWidth: 'calc(100% - 2rem)'
      }}
    >
      <button
        type="button"
        onClick={onClick}
        aria-label="Jump to latest messages"
        style={{
          pointerEvents: 'auto',
          background: 'rgba(13, 18, 30, 0.92)',
          border: '1px solid rgba(128, 198, 232, 0.4)',
          color: 'var(--color-arctic-1)',
          borderRadius: '9999px',
          padding: '0.45rem 0.95rem',
          fontSize: '0.78rem',
          fontWeight: 600,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '0.4rem',
          cursor: 'pointer',
          backdropFilter: 'blur(12px)',
          boxShadow: '0 6px 20px rgba(0,0,0,0.45)',
          transition: 'background 0.2s ease, border-color 0.2s ease'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(0, 212, 255, 0.22)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(13, 18, 30, 0.92)')}
      >
        <span>Jump to latest</span>
        <ArrowDown size={13} />
      </button>
    </div>
  );
}
