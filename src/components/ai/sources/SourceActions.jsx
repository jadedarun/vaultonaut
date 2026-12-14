import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAIWorkspace } from '../../../context/AIWorkspaceContext';
import { Copy, Check, ExternalLink } from 'lucide-react';

export default function SourceActions({ textToCopy = '' }) {
  const navigate = useNavigate();
  const { showToast, setSelectedCitation } = useAIWorkspace();
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!textToCopy) return;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    showToast('Excerpt copied to clipboard.', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenVault = () => {
    setSelectedCitation(null);
    navigate('/knowledge-vault');
  };

  return (
    <div style={{ display: 'flex', gap: '0.6rem', marginTop: '0.4rem' }}>
      <button
        type="button"
        onClick={handleCopy}
        className="btn-white-solid"
        style={{ flex: 1, fontSize: '0.78rem', padding: '0.45rem 0.8rem', justifyContent: 'center' }}
      >
        {copied ? <Check size={13} /> : <Copy size={13} />}
        <span>{copied ? 'Copied' : 'Copy Excerpt'}</span>
      </button>

      <button
        type="button"
        className="btn-white-outline"
        onClick={handleOpenVault}
        style={{ fontSize: '0.78rem', padding: '0.45rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
        title="Open in Knowledge Vault"
      >
        <span>Open Vault</span>
        <ExternalLink size={13} />
      </button>
    </div>
  );
}
