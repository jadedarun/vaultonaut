import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import ConversationSidebar from './ConversationSidebar';
import ChatWindow from './ChatWindow';
import SourcePanel from './sources/SourcePanel';

export default function AIWorkspace() {
  const { selectedCitation } = useAIWorkspace();

  return (
    <div 
      className="ai-workspace-container"
      style={{
        display: 'flex',
        flex: 1,
        height: '100%',
        minHeight: 0,
        width: '100%',
        gap: '1rem',
        padding: '1rem',
        boxSizing: 'border-box',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      <ConversationSidebar />
      <div style={{ flex: 1, height: '100%', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <ChatWindow />
      </div>
      {selectedCitation && <SourcePanel />}
    </div>
  );
}
