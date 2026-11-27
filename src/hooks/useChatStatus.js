import { useState, useEffect, useCallback } from 'react';
import * as chatApi from '../services/chatApi';

export function useChatStatus() {
  const [isOnline, setIsOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [checking, setChecking] = useState(true);
  const [connectionStatus, setConnectionStatus] = useState('Verifying...');
  const [backendConnected, setBackendConnected] = useState(false);
  const [aiProviderConnected, setAiProviderConnected] = useState(false);
  const [vectorStoreConnected, setVectorStoreConnected] = useState(false);
  const [hasDocuments, setHasDocuments] = useState(false);
  const [connectionDetails, setConnectionDetails] = useState(null);
  const [connectionError, setConnectionError] = useState(null);

  const checkConnection = useCallback(async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setConnectionStatus('Offline');
      setBackendConnected(false);
      setAiProviderConnected(false);
      setConnectionError('Your browser is offline.');
      setChecking(false);
      return;
    }

    setChecking(true);
    setConnectionError(null);

    try {
      const data = await chatApi.fetchChatStatus();
      setConnectionDetails(data);

      const isBackendOk = data?.backend?.status === 'connected';
      const isAiOk = data?.ai_provider?.status === 'connected';
      const isVectorOk = data?.ai_provider?.vector_store === 'connected';
      const hasDocs = Boolean(data?.vault?.has_documents);

      setBackendConnected(isBackendOk);
      setAiProviderConnected(isAiOk);
      setVectorStoreConnected(isVectorOk);
      setHasDocuments(hasDocs);

      if (isBackendOk && isAiOk) {
        setConnectionStatus('Connected');
      } else if (!isBackendOk) {
        setConnectionStatus('Backend Error');
        setConnectionError('FastAPI backend service is unreachable or database is disconnected.');
      } else if (!isAiOk) {
        setConnectionStatus('AI Provider Offline');
        setConnectionError('Google Gemini AI provider is unconfigured or not responding.');
      }
    } catch (err) {
      console.warn('Real AI connection check failed:', err);
      setBackendConnected(false);
      setAiProviderConnected(false);
      const msg = err.response?.data?.message || err.response?.data?.detail || err.message || 'Unable to connect to Vaultonaut services';
      setConnectionError(msg);
      setConnectionStatus('Connection Failed');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      checkConnection();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setConnectionStatus('Offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    checkConnection();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [checkConnection]);

  return {
    isOnline,
    checking,
    connectionStatus,
    setConnectionStatus,
    backendConnected,
    aiProviderConnected,
    vectorStoreConnected,
    hasDocuments,
    connectionDetails,
    connectionError,
    checkConnection
  };
}
