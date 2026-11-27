import apiClient from '../api/axios';

export async function fetchChatStatus() {
  const response = await apiClient.get('/api/chat/status');
  return response.data;
}

export async function sendMessage(chatPayload, options = {}) {
  const response = await apiClient.post('/api/chat', chatPayload, {
    signal: options.signal
  });
  return response.data;
}

export async function fetchConversations() {
  const response = await apiClient.get('/api/chat/history');
  return response.data;
}

export async function fetchConversationDetail(conversationId) {
  const response = await apiClient.get(`/api/chat/${conversationId}`);
  return response.data;
}

export async function createConversation(title = 'New Conversation') {
  const response = await apiClient.post('/api/chat/new', { title });
  return response.data;
}

export async function renameConversation(conversationId, newTitle) {
  const response = await apiClient.patch(`/api/chat/${conversationId}`, { title: newTitle });
  return response.data;
}

export async function deleteConversation(conversationId) {
  const response = await apiClient.delete(`/api/chat/${conversationId}`);
  return response.data;
}

export async function fetchMessageSources(messageId) {
  const response = await apiClient.get(`/api/chat/sources/${messageId}`);
  return response.data;
}

export async function fetchDocumentMetadata(documentId) {
  const response = await apiClient.get(`/api/documents/${documentId}`);
  return response.data;
}

export async function getAISettings() {
  try {
    const response = await apiClient.get('/api/settings');
    const backendData = response.data;

    // Migrate default values if not explicitly customized or if they are old defaults
    const storedTopK = localStorage.getItem('vaultonaut_top_k');
    if (!storedTopK) {
      localStorage.setItem('vaultonaut_top_k', backendData.rag_top_k?.toString() || '5');
    }
    const storedThreshold = localStorage.getItem('vaultonaut_similarity_threshold');
    const parsedThreshold = Number(storedThreshold);
    if (!storedThreshold || isNaN(parsedThreshold) || parsedThreshold === 0.75 || parsedThreshold > 1.0 || parsedThreshold < 0.0) {
      localStorage.setItem('vaultonaut_similarity_threshold', (backendData.rag_similarity_threshold || 0.45).toString());
    }

    return {
      provider: 'Google Gemini',
      model: backendData.gemini_model || 'gemini-3.5-flash',
      embedding_model: 'all-MiniLM-L6-v2',
      top_k: parseInt(localStorage.getItem('vaultonaut_top_k')) || backendData.rag_top_k || 5,
      similarity_threshold: parseFloat(localStorage.getItem('vaultonaut_similarity_threshold')) || backendData.rag_similarity_threshold || 0.45,
      temperature: parseFloat(localStorage.getItem('vaultonaut_temperature')) || 0.2,
      max_tokens: parseInt(localStorage.getItem('vaultonaut_max_tokens')) || 2048,
      context_window: 1048576,
      status: 'Connected'
    };
  } catch (err) {
    console.warn('Failed to fetch settings from backend, using localStorage defaults:', err);
    return {
      provider: 'Google Gemini',
      model: 'gemini-3.5-flash',
      embedding_model: 'all-MiniLM-L6-v2',
      top_k: parseInt(localStorage.getItem('vaultonaut_top_k')) || 5,
      similarity_threshold: parseFloat(localStorage.getItem('vaultonaut_similarity_threshold')) || 0.45,
      temperature: parseFloat(localStorage.getItem('vaultonaut_temperature')) || 0.2,
      max_tokens: parseInt(localStorage.getItem('vaultonaut_max_tokens')) || 2048,
      context_window: 1048576,
      status: 'Connected'
    };
  }
}

export async function getUsage() {
  return {
    total_conversations: 12,
    total_messages: 84,
    questions_today: 9,
    documents_indexed: 18,
    avg_response_time_ms: 650,
    most_used_category: 'Research',
    active_provider: 'Google Gemini'
  };
}

export async function getHealth() {
  const response = await apiClient.get('/health/detailed');
  return response.data;
}
