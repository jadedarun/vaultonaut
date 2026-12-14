import { useState, useRef, useEffect, useCallback } from 'react';
import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import { Send, Square, WifiOff } from 'lucide-react';

export default function PromptInput() {
  const { sendPrompt, sending, isOnline, activeConversationId, getDraft, saveDraft, stopStreaming, promptInputRef } = useAIWorkspace();
  const [text, setText] = useState('');
  const textareaRef = useRef(null);
  const draftKey = activeConversationId || '__new__';

  const setRefs = useCallback((el) => {
    textareaRef.current = el;
    if (promptInputRef) {
      promptInputRef.current = el;
    }
  }, [promptInputRef]);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(Math.max(el.scrollHeight, 42), 160);
    el.style.height = `${nextHeight}px`;
  }, []);

  // Restore draft when active conversation changes
  useEffect(() => {
    const savedDraft = getDraft(draftKey) || '';
    setText(savedDraft);
  }, [draftKey, getDraft]);

  useEffect(() => {
    adjustHeight();
  }, [text, adjustHeight]);

  // Save draft as user types
  const handleTextChange = (e) => {
    const val = e.target.value;
    setText(val);
    saveDraft(draftKey, val);
  };

  // Global Ctrl+/ keyboard shortcut to focus input
  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        textareaRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Auto-focus input on mount and when sending finishes
  useEffect(() => {
    if (!sending && isOnline) {
      textareaRef.current?.focus();
    }
  }, [sending, isOnline]);

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (!text.trim() || sending || !isOnline) return;
    const promptToSend = text;
    setText('');
    saveDraft(draftKey, '');
    if (textareaRef.current) {
      textareaRef.current.style.height = '42px';
    }
    sendPrompt(promptToSend);
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent?.isComposing) return;
    if ((e.key === 'Enter' && !e.shiftKey) || ((e.ctrlKey || e.metaKey) && e.key === 'Enter')) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <form 
      onSubmit={handleSubmit} 
      className="chat-input-bar"
      style={{
        padding: '0.8rem 1rem',
        borderTop: '1px solid var(--glass-border)',
        display: 'flex',
        alignItems: 'flex-end',
        gap: '0.6rem',
        background: 'rgba(255,255,255,0.015)',
        flexShrink: 0
      }}
    >
      {/* Auto-growing Textarea */}
      <textarea
        ref={setRefs}
        rows={1}
        value={text}
        onChange={handleTextChange}
        onKeyDown={handleKeyDown}
        aria-label="Ask a question about your knowledge"
        placeholder={
          !isOnline 
            ? 'Offline - reconnect to continue...' 
            : 'Ask anything about your knowledge...'
        }
        disabled={sending || !isOnline}
        className="ai-prompt-textarea"
        style={{
          flex: 1,
          minHeight: '42px',
          maxHeight: '160px',
          overflowY: 'auto',
          background: !isOnline ? 'rgba(239,68,68,0.05)' : 'rgba(255, 255, 255, 0.03)',
          border: !isOnline ? '1px solid rgba(239,68,68,0.2)' : '1px solid rgba(255, 255, 255, 0.1)',
          borderRadius: '0.6rem',
          color: 'var(--color-arctic-1)',
          padding: '0.65rem 0.9rem',
          fontSize: '0.9rem',
          fontFamily: 'inherit',
          lineHeight: '1.45',
          resize: 'none',
          boxSizing: 'border-box'
        }}
      />

      {/* Send or Stop Generation Button */}
      {sending ? (
        <button 
          type="button" 
          onClick={stopStreaming}
          className="btn-white-solid" 
          style={{ height: '42px', padding: '0 1.1rem', background: '#ef4444', color: '#fff', border: 'none', display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', flexShrink: 0 }}
          title="Stop generating"
        >
          <Square size={13} fill="#fff" /> Stop
        </button>
      ) : (
        <button 
          type="submit" 
          className="btn-action" 
          aria-label="Send message"
          disabled={!isOnline || !text.trim()} 
          style={{ height: '42px', padding: '0 1.2rem', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
        >
          {!isOnline ? <WifiOff size={16} /> : <Send size={16} />}
        </button>
      )}
    </form>
  );
}
