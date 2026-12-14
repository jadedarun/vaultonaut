import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

export default function StatusBanner() {
  const {
    checkingConnection,
    isOnline,
    backendConnected,
    aiProviderConnected,
    connectionError,
    retryLoad
  } = useAIWorkspace();

  if (!isOnline) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.45rem 1rem', background: 'rgba(239, 68, 68, 0.2)', borderBottom: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5', fontSize: '0.8rem', fontWeight: 600 }}>
        <WifiOff size={14} />
        <span>You are currently offline. Messaging will resume when your internet connection is restored.</span>
      </div>
    );
  }

  const isFullyConnected = backendConnected && aiProviderConnected;

  // Phase 4.1: Hide status indicator strip during normal operation; only display contextual error banner on real failure.
  if (checkingConnection || isFullyConnected) {
    return null;
  }

  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0.5rem 1rem',
        background: 'rgba(239, 68, 68, 0.1)',
        borderBottom: '1px solid rgba(239, 68, 68, 0.25)',
        fontSize: '0.8rem',
        flexWrap: 'wrap',
        gap: '0.6rem',
        color: '#fca5a5'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <AlertTriangle size={14} color="#f87171" />
        <span>
          {connectionError || 'Assistant service is temporarily unavailable. Please try again.'}
        </span>
      </div>

      <button
        className="btn-white-outline"
        onClick={retryLoad}
        style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem', display: 'flex', alignItems: 'center', gap: '0.35rem' }}
      >
        <RefreshCw size={12} /> Try Again
      </button>
    </div>
  );
}
