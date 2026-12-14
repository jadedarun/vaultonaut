import { useNavigate } from 'react-router-dom';
import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import MarkdownRenderer from './response/MarkdownRenderer';
import SourceList from './response/SourceList';
import MessageToolbar from './response/MessageToolbar';
import MessageMetadata from './response/MessageMetadata';
import { Sparkles, AlertTriangle, RefreshCw, Upload } from 'lucide-react';

export default function AssistantMessage({ message }) {
  const navigate = useNavigate();
  const { retryLastPrompt, regenerateMessage, submitMessageFeedback, sending } = useAIWorkspace();

  const citations = message.retrieval_metadata?.citations || [];
  const groundingStatus = message.retrieval_metadata?.grounding_status;
  const isGrounded = message.grounded !== false && message.retrieval_metadata?.grounded !== false;
  const isFailed = message.status === 'failed';
  const isDevMode =
    localStorage.getItem('vaultonaut_dev_mode') === 'true' &&
    !!sessionStorage.getItem('vaultonaut_dev_token');

  if (isFailed) {
    return (
      <div className="chat-msg system" style={{ alignSelf: 'flex-start', display: 'flex', gap: '0.8rem', width: '100%', maxWidth: '85%' }}>
        <div 
          className="avatar" 
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            color: '#f87171',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <AlertTriangle size={16} />
        </div>

        <div 
          className="msg-bubble"
          style={{
            background: 'rgba(239, 68, 68, 0.08)',
            border: '1px solid rgba(239, 68, 68, 0.3)',
            borderRadius: '0.2rem 1rem 1rem 1rem',
            padding: '1rem 1.2rem',
            color: '#fca5a5',
            fontSize: '0.9rem',
            flex: 1
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: '0.4rem', color: '#f87171', fontSize: '0.95rem' }}>
            Unable to generate response
          </div>
          <div style={{ fontSize: '0.85rem', marginBottom: '0.9rem', color: 'var(--text-secondary)' }}>
            {message.content || 'The AI service encountered a processing failure or network timeout.'}
          </div>

          <button 
            className="btn-white-solid"
            onClick={retryLastPrompt}
            disabled={sending}
            style={{ fontSize: '0.78rem', padding: '0.4rem 0.9rem', background: '#ef4444', color: '#fff', border: 'none' }}
          >
            <RefreshCw size={13} /> Retry Prompt
          </button>
        </div>
      </div>
    );
  }

  let renderedBody = message.content;
  if (groundingStatus === 'EMPTY_VAULT') {
    renderedBody =
      "You haven't added any documents yet. Upload your documents to start exploring your knowledge.";
  } else if (groundingStatus === 'PROCESSING') {
    renderedBody =
      'Your documents are still being prepared. Please wait a moment and try asking again.';
  } else if (
    groundingStatus === 'REFUSED' ||
    (!isGrounded &&
      citations.length === 0 &&
      typeof message.content === 'string' &&
      message.content.includes('do not contain sufficient relevant information'))
  ) {
    renderedBody =
      "I couldn't find enough information in your documents to answer that confidently. Try rephrasing your question or adding more relevant material.";
  }

  return (
    <div className="chat-msg system" style={{ alignSelf: 'flex-start', display: 'flex', gap: '0.85rem', width: '100%', maxWidth: '88%', minWidth: 0 }}>
      <div 
        className="avatar" 
        style={{
          width: '34px',
          height: '34px',
          borderRadius: '50%',
          background: 'rgba(0, 212, 255, 0.1)',
          border: '1px solid rgba(0, 212, 255, 0.3)',
          color: 'var(--color-arctic-1)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          boxShadow: '0 4px 12px rgba(0, 212, 255, 0.1)'
        }}
      >
        <Sparkles size={17} />
      </div>

      <div 
        className="msg-bubble assistant-card"
        style={{
          background: 'rgba(255, 255, 255, 0.025)',
          border: '1px solid rgba(255, 255, 255, 0.08)',
          borderRadius: '0.2rem 1.1rem 1.1rem 1.1rem',
          padding: '1.1rem 1.3rem',
          color: 'var(--color-arctic-1)',
          flex: 1,
          minWidth: 0,
          overflowWrap: 'anywhere',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.8rem',
          boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
        }}
      >
        {isDevMode && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', borderBottom: '1px solid var(--glass-border)', paddingBottom: '0.4rem' }}>
            <MessageMetadata metadata={message.retrieval_metadata} />
          </div>
        )}

        {/* Markdown Formatted Body */}
        {renderedBody ? (
          <MarkdownRenderer content={renderedBody} />
        ) : (
          <div style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>
            No response could be generated.
          </div>
        )}

        {groundingStatus === 'EMPTY_VAULT' && (
          <div>
            <button
              className="btn-white-outline"
              onClick={() => navigate('/upload-center')}
              style={{ fontSize: '0.8rem', padding: '0.45rem 0.9rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Upload size={14} /> Upload Documents
            </button>
          </div>
        )}

        {/* Source Citation Cards */}
        <SourceList citations={citations} />

        {/* Action Toolbar */}
        <MessageToolbar
          textContent={renderedBody}
          initialFeedback={message.feedback || null}
          onRegenerate={() => regenerateMessage(message.id)}
          onFeedback={(fb) => submitMessageFeedback(message.id, fb)}
        />
      </div>
    </div>
  );
}
