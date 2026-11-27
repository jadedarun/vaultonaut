import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import * as documentAPI from '../api/documents';
import { useKnowledge } from './KnowledgeContext';

const DocumentContext = createContext(null);

export const DocumentProvider = ({ children }) => {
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
    try {
      const data = await documentAPI.getDocumentStatistics();
      if (data) setStats(data);
    } catch (err) {
      console.warn('Failed to fetch document stats:', err);
    }
  }, []);

  const fetchDocuments = useCallback(async () => {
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
  }, [page, pageSize, statusFilter, extensionFilter, query]);

  useEffect(() => {
    fetchDocuments();
    fetchStats();
  }, [fetchDocuments, fetchStats]);

  const uploadFile = async (file) => {
    const taskId = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    const newTask = {
      id: taskId,
      file: file,
      name: file.name,
      extension: ext,
      size: (file.size / (1024 * 1024)).toFixed(2) + ' MB',
      uploadedAt: new Date().toISOString(),
      progress: 15,
      stage: 'Uploading file...',
      stageIndex: 0,
      status: 'uploading',
      error: null,
      chunk_count: null,
      token_count: null,
      character_count: null,
      processing_duration_ms: null,
      pipeline_stages: null
    };

    setUploadQueue(prev => [newTask, ...prev]);

    // Progressive stage simulation while upload and extraction is running on the backend
    const stageTimer1 = setTimeout(() => {
      setUploadQueue(prev => prev.map(t => t.id === taskId && t.status === 'uploading' ? {
        ...t,
        progress: 35,
        stage: 'Validating format & SHA-256...',
        stageIndex: 1
      } : t));
    }, 400);

    const stageTimer2 = setTimeout(() => {
      setUploadQueue(prev => prev.map(t => t.id === taskId && t.status === 'uploading' ? {
        ...t,
        progress: 60,
        stage: 'Extracting text & page layout...',
        stageIndex: 2
      } : t));
    }, 1200);

    const stageTimer3 = setTimeout(() => {
      setUploadQueue(prev => prev.map(t => t.id === taskId && t.status === 'uploading' ? {
        ...t,
        progress: 80,
        stage: 'Chunking & vector indexing in ChromaDB...',
        stageIndex: 5
      } : t));
    }, 2400);

    try {
      const doc = await documentAPI.uploadDocument(file);

      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      clearTimeout(stageTimer3);

      setUploadQueue(prev => prev.map(t => t.id === taskId ? {
        ...t,
        progress: 100,
        stage: 'Ready for AI Workspace',
        stageIndex: 8,
        status: 'completed',
        docId: doc.id,
        knowledgeId: doc.knowledge_id,
        chunk_count: doc.chunk_count,
        token_count: doc.token_count,
        character_count: doc.character_count,
        processing_duration_ms: doc.processing_duration_ms,
        pipeline_stages: doc.pipeline_stages,
        doc: doc
      } : t));

      setDocuments(prev => [doc, ...prev]);
      setTotal(prev => prev + 1);
      fetchStats();
      // Sync Knowledge Vault state automatically
      fetchKnowledge();
      return doc;
    } catch (err) {
      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      clearTimeout(stageTimer3);

      const errMsg = err.response?.data?.detail || err.response?.data?.message || err.message || 'Upload failed';
      setUploadQueue(prev => prev.map(t => t.id === taskId ? {
        ...t,
        progress: 100,
        stage: `Failed: ${errMsg}`,
        status: 'failed',
        error: errMsg
      } : t));
      throw new Error(errMsg);
    }
  };

  const retryTask = async (taskId) => {
    const task = uploadQueue.find(t => t.id === taskId);
    if (!task || !task.file) return;

    // Remove old failed task
    setUploadQueue(prev => prev.filter(t => t.id !== taskId));
    // Trigger fresh upload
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
