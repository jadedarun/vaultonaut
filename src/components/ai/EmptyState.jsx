import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import { useDocuments } from '../../context/DocumentContext';
import { Plus, BookOpen, Upload, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function EmptyState() {
  const navigate = useNavigate();
  const { createNewChat, sendPrompt, showToast, hasDocuments } = useAIWorkspace();
  const { documents } = useDocuments();

  const userHasDocs = hasDocuments || (documents && documents.length > 0);

  const suggestedQuestions = [
    "What key concepts are covered in my uploaded documents?",
    "Explain the core technical principles described in my knowledge vault.",
    "Summarize the main findings and formulas from my documents.",
    "What citations and sections directly support these insights?"
  ];

  const handleStarterClick = (q) => {
    if (!userHasDocs) {
      showToast("Please upload a document to the Knowledge Vault first.", "warning");
      return;
    }
    sendPrompt(q);
  };

  return (
    <div 
      style={{ 
        flex: 1, 
        display: 'flex', 
        flexDirection: 'column', 
        alignItems: 'center', 
        justifyContent: 'center', 
        padding: '2rem 1.5rem', 
        textAlign: 'center',
        color: 'var(--text-muted)',
        overflowY: 'auto',
        maxHeight: '100%',
        width: '100%',
        boxSizing: 'border-box'
      }}
    >
      <div 
        style={{
          width: '68px',
          height: '68px',
          borderRadius: '50%',
          background: 'rgba(0, 212, 255, 0.08)',
          border: '1px solid rgba(0, 212, 255, 0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '1.2rem',
          flexShrink: 0
        }}
      >
        {userHasDocs ? (
          <BookOpen size={30} color="var(--color-arctic-1)" />
        ) : (
          <Upload size={30} color="var(--color-arctic-1)" />
        )}
      </div>

      <h3 style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--color-arctic-1)', margin: '0 0 0.4rem 0' }}>
        {userHasDocs ? 'Start your grounded AI conversation' : 'No knowledge documents yet'}
      </h3>

      <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '480px', margin: '0 0 1.5rem 0', lineHeight: '1.5' }}>
        {userHasDocs 
          ? 'Ask questions about your uploaded documents. Answers are strictly grounded in retrieved knowledge chunks with page citations.'
          : 'To begin document-grounded conversations, upload your PDF, Word, or Markdown files in the Upload Center so the AI can extract, tokenize, and index them.'
        }
      </p>

      {userHasDocs ? (
        <button 
          className="btn-white-solid" 
          onClick={createNewChat} 
          style={{ padding: '0.65rem 1.4rem', fontWeight: 600, marginBottom: '2rem', flexShrink: 0 }}
        >
          <Plus size={16} /> New Conversation
        </button>
      ) : (
        <button 
          className="btn-white-solid" 
          onClick={() => navigate('/upload-center')} 
          style={{ padding: '0.65rem 1.4rem', fontWeight: 600, marginBottom: '2rem', flexShrink: 0 }}
        >
          <Upload size={16} /> Upload Knowledge Documents
        </button>
      )}

      {/* Suggested Prompt Starters (when documents exist) */}
      {userHasDocs && (
        <div style={{ width: '100%', maxWidth: '600px', flexShrink: 0 }}>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            Suggested Starters
          </p>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            {suggestedQuestions.map((q, idx) => (
              <button
                key={idx}
                className="btn-white-outline"
                onClick={() => handleStarterClick(q)}
                style={{ fontSize: '0.8rem', padding: '0.45rem 0.85rem', borderRadius: '1rem' }}
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
