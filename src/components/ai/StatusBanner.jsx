import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import { Cpu, CheckCircle, AlertTriangle, RefreshCw, WifiOff, Database, Server, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function StatusBanner() {
  const navigate = useNavigate();
  const { 
    connectionStatus, 
    sending, 
    isOnline, 
    backendConnected, 
    aiProviderConnected, 
    vectorStoreConnected,
    hasDocuments,
    connectionError,
    retryLoad 
  } = useAIWorkspace();

  if (!isOnline) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', padding: '0.45rem 1rem', background: 'rgba(239, 68, 68, 0.2)', borderBottom: '1px solid rgba(239, 68, 68, 0.4)', color: '#fca5a5', fontSize: '0.8rem', fontWeight: 600 }}>
        <WifiOff size={14} />
        <span>You are currently offline. Prompts will be enabled when internet connection is restored.</span>
      </div>
    );
  }

  const isFullyConnected = backendConnected && aiProviderConnected;

  return (
    <div 
      style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between', 
        padding: '0.45rem 1rem', 
        background: 'rgba(255, 255, 255, 0.015)', 
        borderBottom: '1px solid rgba(255, 255, 255, 0.05)', 
        fontSize: '0.78rem',
        flexWrap: 'wrap',
        gap: '0.5rem'
      }}
    >
      {/* Left: Verified Connection Status Badges */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        {/* Backend Badge */}
        <span 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '0.3rem', 
            padding: '0.15rem 0.55rem', 
            borderRadius: '1rem', 
            background: backendConnected ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)', 
            color: backendConnected ? '#34d399' : '#f87171', 
            border: `1px solid ${backendConnected ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            fontWeight: 600
          }}
          title={backendConnected ? "FastAPI backend & PostgreSQL are active" : "FastAPI backend unreachable"}
        >
          <Server size={11} />
          {backendConnected ? 'Backend Connected' : 'Backend Offline'}
        </span>

        {/* AI Provider Badge */}
        <span 
          style={{ 
            display: 'inline-flex', 
            alignItems: 'center', 
            gap: '0.3rem', 
            padding: '0.15rem 0.55rem', 
            borderRadius: '1rem', 
            background: aiProviderConnected ? 'rgba(59, 130, 246, 0.15)' : 'rgba(239, 68, 68, 0.15)', 
            color: aiProviderConnected ? '#60a5fa' : '#f87171', 
            border: `1px solid ${aiProviderConnected ? 'rgba(59, 130, 246, 0.3)' : 'rgba(239, 68, 68, 0.3)'}`,
            fontWeight: 600
          }}
          title={aiProviderConnected ? "Google Gemini LLM provider verified" : "Gemini API key unconfigured or invalid"}
        >
          <Cpu size={11} />
          {aiProviderConnected ? 'Gemini 3.5 Ready' : 'AI Offline'}
        </span>

        {/* Vector Store Badge */}
        {vectorStoreConnected && (
          <span 
            style={{ 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.3rem', 
              padding: '0.15rem 0.55rem', 
              borderRadius: '1rem', 
              background: 'rgba(255, 255, 255, 0.05)', 
              color: 'var(--text-muted)', 
              border: '1px solid rgba(255, 255, 255, 0.1)',
              fontWeight: 500
            }}
          >
            <Database size={11} /> ChromaDB
          </span>
        )}

        {sending && (
          <span style={{ color: '#60a5fa', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <RefreshCw size={11} style={{ animation: 'spin 1.5s linear infinite' }} /> Thinking...
          </span>
        )}
      </div>

      {/* Right: Knowledge Readiness / Empty Explanation */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        {!isFullyConnected ? (
          <button 
            className="btn-white-solid" 
            onClick={retryLoad}
            style={{ fontSize: '0.72rem', padding: '0.2rem 0.6rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
          >
            <RefreshCw size={11} /> Retry Connection
          </button>
        ) : hasDocuments ? (
          <span style={{ color: '#10b981', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
            <CheckCircle size={12} /> Grounded with Vault Knowledge
          </span>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#f59e0b', fontWeight: 500 }}>
            <AlertTriangle size={12} />
            <span>No documents in vault &bull;</span>
            <button 
              onClick={() => navigate('/upload-center')}
              style={{ background: 'none', border: 'none', color: 'var(--color-arctic-1)', textDecoration: 'underline', cursor: 'pointer', padding: 0, fontSize: '0.78rem', fontWeight: 600 }}
            >
              Upload knowledge
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
