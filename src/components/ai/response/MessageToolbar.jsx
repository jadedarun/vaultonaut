import { useState, useEffect } from 'react';
import { Copy, Check, RefreshCw, ThumbsUp, ThumbsDown } from 'lucide-react';

export default function MessageToolbar({
  textContent = '',
  onRegenerate,
  onFeedback,
  initialFeedback = null
}) {
  const [copied, setCopied] = useState(false);
  const [liked, setLiked] = useState(initialFeedback); // 'up' | 'down' | null

  useEffect(() => {
    setLiked(initialFeedback);
  }, [initialFeedback]);

  const handleCopy = () => {
    if (!textContent) return;
    navigator.clipboard.writeText(textContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFeedback = (value) => {
    const next = liked === value ? null : value;
    setLiked(next);
    if (next && onFeedback) {
      onFeedback(next);
    }
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.4rem', paddingTop: '0.45rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
      {/* Copy Response Button */}
      <button
        type="button"
        onClick={handleCopy}
        style={{
          background: copied ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
          border: 'none',
          color: copied ? '#34d399' : 'var(--text-muted)',
          fontSize: '0.75rem',
          padding: '0.25rem 0.5rem',
          borderRadius: '0.35rem',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          gap: '0.3rem',
          transition: 'all 0.15s ease'
        }}
        title="Copy response"
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        <span>{copied ? 'Copied' : 'Copy'}</span>
      </button>

      {/* Regenerate Response */}
      {onRegenerate && (
        <button
          type="button"
          onClick={onRegenerate}
          style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.75rem', padding: '0.25rem 0.4rem', cursor: 'pointer', opacity: 0.8 }}
          title="Regenerate response"
          aria-label="Regenerate response"
        >
          <RefreshCw size={13} />
        </button>
      )}

      {/* Helpful */}
      <button
        type="button"
        onClick={() => handleFeedback('up')}
        style={{ background: 'none', border: 'none', color: liked === 'up' ? '#34d399' : 'var(--text-muted)', fontSize: '0.75rem', padding: '0.25rem 0.4rem', cursor: 'pointer', opacity: liked === 'up' ? 1 : 0.8 }}
        title="Helpful response"
        aria-label="Mark response helpful"
      >
        <ThumbsUp size={13} />
      </button>

      {/* Not helpful */}
      <button
        type="button"
        onClick={() => handleFeedback('down')}
        style={{ background: 'none', border: 'none', color: liked === 'down' ? '#f87171' : 'var(--text-muted)', fontSize: '0.75rem', padding: '0.25rem 0.4rem', cursor: 'pointer', opacity: liked === 'down' ? 1 : 0.8 }}
        title="Not helpful"
        aria-label="Mark response not helpful"
      >
        <ThumbsDown size={13} />
      </button>
    </div>
  );
}
