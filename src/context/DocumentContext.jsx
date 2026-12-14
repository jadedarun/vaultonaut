import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as documentAPI from '../api/documents';
import { useKnowledge } from './KnowledgeContext';
import { useGoogleAuth } from './GoogleAuthContext';

const DocumentContext = createContext(null);

function sanitizeUploadError(rawMessage) {
  const msg = (rawMessage || '').trim();
  if (!msg) return 'Could not process this file. Please try again.';
  // Keep clean validation messages, mask internal stack/DB/infrastructure strings
  const lower = msg.toLowerCase();
  if (
    lower.includes('traceback') ||
    lower.includes('sqlalchemy') ||
    lower.includes('psycopg') ||
    lower.includes('chromadb') ||
    lower.includes('pipeline failed')
  ) {
    return 'Unable to process this document right now. Please try again.';
  }
  return msg;
}

export const DocumentProvider = ({ children }) => {
  const { isAuthenticated } = useGoogleAuth();
  const { fetchKnowledge } = useKnowledge();
  const [documents, setDocuments] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState({
    total_documents: 0,
    completed_count: 0,
    failed_count: 0,
    processing_count: 0,
    total_storage_bytes: 0,
    total_storage_mb: 0,
    file_types: {}
  });

  const [uploadQueue, setUploadQueue] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [extensionFilter, setExtensionFilter] = useState('');
  const [query, setQuery] = useState('');

  const fetchStats = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const data = await documentAPI.getDocumentStatistics();
      if (data) setStats(data);
    } catch (err) {
      console.warn('Failed to fetch document stats:', err);
    }
  }, [isAuthenticated]);

  const fetchDocuments = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const params = { page, page_size: pageSize };
      if (statusFilter) params.status = statusFilter;
      if (extensionFilter) params.extension = extensionFilter;
      if (query.trim()) params.query = query.trim();

      const data = await documentAPI.getDocumentsList(params);
      if (data && Array.isArray(data.items)) {
        setDocuments(data.items);
        setTotal(data.total || data.items.length);
        setTotalPages(data.total_pages || 1);
      }
    } catch (err) {
      console.warn('Failed to fetch documents list:', err);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, page, pageSize, statusFilter, extensionFilter, query]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchDocuments();
      fetchStats();
    } else {
      setDocuments([]);
      setTotal(0);
    }
  }, [isAuthenticated, fetchDocuments, fetchStats]);

  const uploadFile = async (file) => {
    const taskId = `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`;
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    const newTask = {
      id: taskId,
      file,
      name: file.name,
      extension: ext,
      size: file.size < 1024 * 1024
        ? Math.max(1, Math.round(file.size / 1024)) + ' KB'
        : (file.size / (1024 * 1024)).toFixed(2) + ' MB',
      uploadedAt: new Date().toISOString(),
      progress: 5,
      stage: 'Uploading',
      status: 'uploading',
      error: null,
      docId: null,
      knowledgeId: null,
      doc: null
    };

    setUploadQueue(prev => [newTask, ...prev]);

    try {
      const doc = await documentAPI.uploadDocument(file, (uploadPct) => {
        if (uploadPct < 100) {
          const scaled = Math.max(5, Math.min(45, Math.round(uploadPct * 0.45)));
          setUploadQueue(prev => prev.map(t => t.id === taskId && t.status !== 'completed' && t.status !== 'failed' ? {
            ...t,
            progress: scaled,
            stage: 'Uploading',
            status: 'uploading'
          } : t));
        } else {
          setUploadQueue(prev => prev.map(t => t.id === taskId && t.status !== 'completed' && t.status !== 'failed' ? {
            ...t,
            progress: 70,
            stage: 'Processing',
            status: 'processing'
          } : t));
        }
      });

      const isReady = doc?.status === 'completed';
      setUploadQueue(prev => prev.map(t => t.id === taskId ? {
        ...t,
        progress: 100,
        stage: isReady ? 'Ready' : 'Processing',
        status: isReady ? 'completed' : 'processing',
        docId: doc.id,
        knowledgeId: doc.knowledge_id,
        doc
      } : t));

      setDocuments(prev => [doc, ...prev]);
      setTotal(prev => prev + 1);
      fetchStats();
      fetchKnowledge();
      return doc;
    } catch (err) {
      const rawMsg = err.response?.data?.detail || err.response?.data?.message || err.message;
      const errMsg = sanitizeUploadError(rawMsg);
      setUploadQueue(prev => prev.map(t => t.id === taskId ? {
        ...t,
        progress: 100,
        stage: 'Failed',
        status: 'failed',
        error: errMsg
      } : t));
      throw new Error(errMsg);
    }
  };

  const retryTask = async (taskId) => {
    const task = uploadQueue.find(t => t.id === taskId);
    if (!task || !task.file) return;

    setUploadQueue(prev => prev.filter(t => t.id !== taskId));
    return uploadFile(task.file);
  };

  const uploadBatch = async (filesList) => {
    const filesArray = Array.from(filesList);
    const results = [];
    const errors = [];

    for (const file of filesArray) {
      try {
        const res = await uploadFile(file);
        results.push(res);
      } catch (err) {
        errors.push(`${file.name}: ${err.message}`);
      }
    }
    return { results, errors };
  };

  const removeDocument = async (id) => {
    try {
      await documentAPI.deleteDocument(id);
      setDocuments(prev => prev.filter(d => d.id !== id));
      setTotal(prev => Math.max(0, prev - 1));
      fetchStats();
      fetchKnowledge();
    } catch (err) {
      console.warn('Failed to delete document:', err);
    }
  };

  const downloadFile = async (id, filename) => {
    try {
      await documentAPI.downloadDocument(id, filename);
    } catch (err) {
      console.warn('Failed to download document:', err);
    }
  };

  const cancelTask = (taskId) => {
    setUploadQueue(prev => prev.filter(t => t.id !== taskId));
  };

  return (
    <DocumentContext.Provider value={{
      documents,
      total,
      page,
      pageSize,
      totalPages,
      loading,
      error,
      stats,
      uploadQueue,
      statusFilter,
      setStatusFilter,
      extensionFilter,
      setExtensionFilter,
      query,
      setQuery,
      setPage,
      fetchDocuments,
      fetchStats,
      uploadFile,
      uploadBatch,
      retryTask,
      removeDocument,
      downloadFile,
      cancelTask
    }}>
      {children}
    </DocumentContext.Provider>
  );
};

export const useDocuments = () => {
  const ctx = useContext(DocumentContext);
  if (!ctx) {
    throw new Error('useDocuments must be used within a DocumentProvider');
  }
  return ctx;
};
