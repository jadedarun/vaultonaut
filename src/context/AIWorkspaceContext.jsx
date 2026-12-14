import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useChatStatus } from '../hooks/useChatStatus';
import { useConversation } from '../hooks/useConversation';
import { useMessages } from '../hooks/useMessages';
import { useToast } from '../hooks/useToast';
import { useDrafts } from '../hooks/useDrafts';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
import { useStreaming } from '../hooks/useStreaming';
import * as chatApi from '../services/chatApi';
import ToastContainer from '../components/ai/ToastContainer';

export const AIWorkspaceContext = createContext(null);

export const useAIWorkspace = () => {
  const context = useContext(AIWorkspaceContext);
  if (!context) {
    throw new Error('useAIWorkspace must be used within an AIWorkspaceProvider');
  }
  return context;
};

export const AIWorkspaceProvider = ({ children }) => {
  const { 
    isOnline, 
    checking: checkingConnection,
    connectionStatus, 
    setConnectionStatus,
    backendConnected,
    aiProviderConnected,
    vectorStoreConnected,
    hasDocuments,
    connectionDetails,
    connectionError,
    checkConnection
  } = useChatStatus();
  const { toasts, showToast, removeToast } = useToast();
  const { saveDraft, getDraft, clearDraft } = useDrafts();
  const { isStreaming, startStreaming, stopStreaming } = useStreaming();

  const searchInputRef = useRef(null);
  const promptInputRef = useRef(null);

  const {
    conversations,
    filteredConversations,
    activeConversationId,
    activeConversation,
    loadingConversations,
    searchFilter,
    setSearchFilter,
    error: conversationError,
    setActiveConversationId,
    fetchConversations,
    createNewThread,
    renameThread,
    deleteThread
  } = useConversation();

  const {
    messages,
    loadingMessages,
    fetchThreadMessages,
    updateThreadMessages
  } = useMessages();

  const [sending, setSending] = useState(false);
  const [lastUserPrompt, setLastUserPrompt] = useState('');
  const [selectedCitation, setSelectedCitation] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [userSentSeq, setUserSentSeq] = useState(0);

  // Sync messages when active thread changes
  useEffect(() => {
    if (activeConversationId) {
      fetchThreadMessages(activeConversationId);
    } else {
      updateThreadMessages(null, []);
    }
  }, [activeConversationId, fetchThreadMessages, updateThreadMessages]);

  const sendPrompt = useCallback(async (text) => {
    if (!text || !text.trim() || sending) return;

    const userQuery = text.trim();
    setLastUserPrompt(userQuery);
    setUserSentSeq((prev) => prev + 1);
    setSending(true);
    setConnectionStatus('Thinking');

    // Register AbortController signal
    const signal = startStreaming();

    // Clear draft for current thread
    clearDraft(activeConversationId || '__new__');

    const tempUserMsg = {
      id: 'temp-user-' + Date.now(),
      role: 'user',
      content: userQuery,
      status: 'sent',
      created_at: new Date().toISOString()
    };

    const currentMsgs = [...messages, tempUserMsg];
    updateThreadMessages(activeConversationId, currentMsgs);

    try {
      const topK = parseInt(localStorage.getItem('vaultonaut_top_k')) || 5;
      const threshold = parseFloat(localStorage.getItem('vaultonaut_similarity_threshold')) || 0.45;
      const responseStyle = localStorage.getItem('vaultonaut_response_style') || 'detailed';

      const response = await chatApi.sendMessage({
        query: userQuery,
        conversation_id: activeConversationId,
        top_k: topK,
        similarity_threshold: threshold,
        response_style: responseStyle
      }, { signal });

      if (response) {
        const resolvedConvId = response.conversation_id || activeConversationId;

        const assistantMsg = {
          id: response.message_id,
          role: 'assistant',
          content: response.content,
          status: 'completed',
          grounded: response.grounded,
          retrieval_metadata: {
            citations: response.citations,
            retrieved_count: response.retrieved_count,
            grounding_status: response.grounding_status,
            model_name: response.model_name,
            total_latency_ms: response.latency_ms?.total_latency_ms || 0
          },
          created_at: new Date().toISOString()
        };

        updateThreadMessages(resolvedConvId, [...currentMsgs, assistantMsg]);
        
        if (resolvedConvId !== activeConversationId) {
          setActiveConversationId(resolvedConvId);
        }

        setConnectionStatus('AI Ready');
        fetchConversations();
      }
    } catch (err) {
      if (err.name === 'CanceledError' || err.name === 'AbortError') {
        showToast('Response generation stopped.', 'info');
        setConnectionStatus('AI Ready');
      } else {
        console.error('Chat request failed:', err);
        const detail = err.response?.data?.message || err.response?.data?.detail;
        const friendlyErr =
          typeof detail === 'string' && detail.length < 180
            ? detail
            : 'Unable to generate a response right now. Please try again.';
        showToast(friendlyErr, 'error');

        const failedAssistantMsg = {
          id: 'err-' + Date.now(),
          role: 'assistant',
          content: friendlyErr,
          status: 'failed',
          grounded: false,
          retrieval_metadata: { grounding_status: 'ERROR' },
          created_at: new Date().toISOString()
        };

        updateThreadMessages(activeConversationId, [...currentMsgs, failedAssistantMsg]);
        setConnectionStatus('Error');
      }
    } finally {
      setSending(false);
      stopStreaming();
    }
  }, [activeConversationId, messages, sending, setConnectionStatus, updateThreadMessages, setActiveConversationId, fetchConversations, startStreaming, stopStreaming, clearDraft, showToast]);

  const retryLastPrompt = useCallback(() => {
    if (lastUserPrompt) {
      const cleanedMsgs = messages.filter(m => m.status !== 'failed');
      updateThreadMessages(activeConversationId, cleanedMsgs);
      sendPrompt(lastUserPrompt);
      showToast('Regenerating response...', 'info');
    }
  }, [lastUserPrompt, messages, activeConversationId, updateThreadMessages, sendPrompt, showToast]);

  const regenerateMessage = useCallback((assistantMessageId) => {
    if (sending) return;
    const idx = messages.findIndex((m) => m.id === assistantMessageId);
    let targetPrompt = lastUserPrompt;
    if (idx > 0) {
      for (let i = idx - 1; i >= 0; i--) {
        if (messages[i]?.role === 'user' && messages[i]?.content) {
          targetPrompt = messages[i].content;
          break;
        }
      }
    }
    if (targetPrompt) {
      const cleanedMsgs = messages.filter((m) => m.status !== 'failed');
      updateThreadMessages(activeConversationId, cleanedMsgs);
      sendPrompt(targetPrompt);
      showToast('Regenerating response...', 'info');
    } else {
      showToast('No prompt available to regenerate.', 'info');
    }
  }, [sending, messages, lastUserPrompt, activeConversationId, updateThreadMessages, sendPrompt, showToast]);

  const submitMessageFeedback = useCallback(async (messageId, feedback) => {
    if (!messageId || String(messageId).startsWith('err-') || String(messageId).startsWith('temp-')) {
      showToast('Feedback recorded locally.', 'info');
      return;
    }
    try {
      await chatApi.sendMessageFeedback(messageId, feedback);
      const updated = messages.map((m) =>
        m.id === messageId ? { ...m, feedback } : m
      );
      updateThreadMessages(activeConversationId, updated);
      showToast(feedback === 'up' ? 'Thanks for the feedback.' : 'Feedback noted.', 'success');
    } catch {
      showToast('Could not save feedback right now.', 'error');
    }
  }, [messages, activeConversationId, updateThreadMessages, showToast]);

  const handleRenameThread = useCallback(async (convId, newTitle) => {
    await renameThread(convId, newTitle);
    showToast('Conversation renamed.', 'success');
  }, [renameThread, showToast]);

  const handleDeleteThread = useCallback(async (convId) => {
    await deleteThread(convId);
    showToast('Conversation deleted.', 'info');
  }, [deleteThread, showToast]);

  // Keyboard Shortcuts Hook
  useKeyboardShortcuts({
    onFocusSearch: () => searchInputRef.current?.focus(),
    onFocusPrompt: () => promptInputRef.current?.focus(),
    onForceSend: () => sendPrompt(lastUserPrompt),
    onEscape: () => {
      if (sending) stopStreaming();
    }
  });

  const selectConversation = useCallback((convId) => {
    setActiveConversationId(convId);
    setSelectedCitation(null);
    setSidebarOpen(false);
  }, [setActiveConversationId]);

  const createNewChat = useCallback(async () => {
    setSelectedCitation(null);
    const newConv = await createNewThread();
    updateThreadMessages(newConv.id, []);
    setConnectionStatus('AI Ready');
    showToast('New conversation started.', 'info');
  }, [createNewThread, updateThreadMessages, setConnectionStatus, showToast]);

  const handleRetryAll = useCallback(() => {
    checkConnection();
    fetchConversations();
  }, [checkConnection, fetchConversations]);

  return (
    <AIWorkspaceContext.Provider
      value={{
        isOnline,
        checkingConnection,
        connectionStatus,
        backendConnected,
        aiProviderConnected,
        vectorStoreConnected,
        hasDocuments,
        connectionDetails,
        connectionError: connectionError || conversationError,
        conversations,
        filteredConversations,
        activeConversationId,
        activeConversation,
        messages,
        loading: loadingConversations || loadingMessages || checkingConnection,
        sending,
        userSentSeq,
        searchFilter,
        setSearchFilter,
        error: connectionError || conversationError,
        selectedCitation,
        sidebarOpen,
        toasts,
        searchInputRef,
        promptInputRef,
        showToast,
        removeToast,
        saveDraft,
        getDraft,
        stopStreaming,
        selectConversation,
        createNewChat,
        sendPrompt,
        retryLastPrompt,
        regenerateMessage,
        submitMessageFeedback,
        renameChat: handleRenameThread,
        deleteChat: handleDeleteThread,
        setSelectedCitation,
        setSidebarOpen,
        checkConnection,
        retryLoad: handleRetryAll
      }}
    >
      {children}
      <ToastContainer />
    </AIWorkspaceContext.Provider>
  );
};
