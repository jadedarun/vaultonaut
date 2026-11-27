import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart2, 
  BookOpen, 
  Layers, 
  GraduationCap, 
  MessageSquare, 
  Clock, 
  FileText, 
  Calendar, 
  RefreshCw, 
  CheckCircle, 
  ChevronRight, 
  TrendingUp, 
  Sparkles, 
  Send, 
  Upload, 
  HardDrive, 
  Award,
  AlertCircle,
  ExternalLink,
  Cpu,
  Hash,
  Database,
  PieChart,
  Activity,
  FileCheck,
  AlertTriangle
} from 'lucide-react';
import { getAnalyticsOverview } from '../../api/analytics';

export default function AnalyticsSection() {
  const navigate = useNavigate();
  const [timeRange, setTimeRange] = useState('30d'); // '7d' | '30d' | 'all'
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchAnalytics = async (range = timeRange, isManualRefresh = false) => {
    if (isManualRefresh) setIsRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const data = await getAnalyticsOverview(range);
      setAnalytics(data);
    } catch (err) {
      console.error('Failed to load user knowledge analytics:', err);
      setError('Could not load your analytics. Please verify your connection.');
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnalytics(timeRange);
  }, [timeRange]);

  const handleTimeRangeChange = (range) => {
    setTimeRange(range);
  };

  const handleRefresh = () => {
    fetchAnalytics(timeRange, true);
  };

  const formatRelativeTime = (dateStr) => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      const now = new Date();
      const diffMs = now - date;
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMins / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays === 1) return 'Yesterday';
      if (diffDays < 30) return `${diffDays}d ago`;
      return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  const navigateToConversation = (convId) => {
    if (convId) {
      localStorage.setItem('active_conversation_id', convId);
    }
    navigate('/ai-workspace');
  };

  if (loading && !analytics) {
    return (
      <div className="glass-card" style={{ padding: '4rem 2rem', textAlign: 'center' }}>
        <RefreshCw 
          size={32} 
          style={{ 
            animation: 'spin 1.5s linear infinite', 
            color: 'var(--color-arctic-1)', 
            margin: '0 auto 1.2rem auto' 
          }} 
        />
        <h3 style={{ margin: 0, color: 'var(--color-arctic-1)' }}>Loading Knowledge Analytics</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.5rem' }}>
          Aggregating your vault documents, extracted tokens, chunk vectors, and study activity...
        </p>
      </div>
    );
  }

  if (error && !analytics) {
    return (
      <div className="glass-card" style={{ padding: '3rem 2rem', textAlign: 'center' }}>
        <AlertCircle size={40} color="#f87171" style={{ margin: '0 auto 1rem auto' }} />
        <h3 style={{ color: 'var(--color-arctic-1)', margin: 0 }}>Analytics Unavailable</h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginTop: '0.5rem' }}>{error}</p>
        <button 
          className="btn-white-solid" 
          onClick={() => fetchAnalytics(timeRange)} 
          style={{ marginTop: '1.5rem', marginInline: 'auto' }}
        >
          <RefreshCw size={16} /> Try Again
        </button>
      </div>
    );
  }

  const {
    has_data,
    overview,
    document_analytics,
    knowledge_analytics,
    ai_usage_analytics,
    knowledge_library,
    study_activity,
    most_studied,
    learning_progress,
    recent_activity,
    insights
  } = analytics || {};

  // Exact Empty State as requested when user has not uploaded any documents
  if (!has_data || overview?.total_documents === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        style={{ display: 'flex', flexDirection: 'column', gap: '2rem', textAlign: 'left' }}
      >
        {/* Header */}
        <div className="glass-card" style={{ padding: '2rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div>
              <span className="badge-tag" style={{ marginBottom: '0.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                <TrendingUp size={12} /> Personal Knowledge & AI Analytics
              </span>
              <h1 style={{ fontSize: '1.8rem', fontWeight: 700, margin: '0.3rem 0', color: 'var(--color-arctic-1)' }}>
                Analytics
              </h1>
              <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.95rem' }}>
                Authentic insights based exclusively on your uploaded documents and real application activity.
              </p>
            </div>
            <button 
              className="btn-white-outline" 
              onClick={handleRefresh} 
              disabled={isRefreshing}
              style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <RefreshCw size={15} className={isRefreshing ? 'spin-icon' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Empty State Banner */}
        <div className="glass-card" style={{ padding: '4rem 2rem', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.5rem' }}>
          <div style={{ 
            width: 68, 
            height: 68, 
            borderRadius: '50%', 
            background: 'rgba(255, 255, 255, 0.05)', 
            border: '1px solid var(--glass-border)', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: 'var(--color-arctic-1)'
          }}>
            <BarChart2 size={34} />
          </div>

          <div style={{ maxWidth: 540 }}>
            <h2 style={{ fontSize: '1.45rem', fontWeight: 600, color: 'var(--color-arctic-1)', margin: '0 0 0.6rem 0' }}>
              No knowledge data yet
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.6, margin: 0 }}>
              Upload your first document to start building your knowledge analytics.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '0.5rem' }}>
            <button className="btn-white-solid" onClick={() => navigate('/upload-center')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Upload size={16} /> Upload Document
            </button>
            <button className="btn-white-outline" onClick={() => navigate('/knowledge-vault')} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <BookOpen size={16} /> Open Knowledge Vault
            </button>
          </div>
        </div>
      </motion.div>
    );
  }

  // Calculate max daily activity for scaling SVG trend
  const dailyPoints = document_analytics?.documents_uploaded_over_time || study_activity?.daily_activity || [];
  const maxDailyQuestions = Math.max(...dailyPoints.map(p => p.questions), 1);
  const maxDailyDocs = Math.max(...dailyPoints.map(p => p.documents), 1);
  const maxActivityValue = Math.max(maxDailyQuestions, maxDailyDocs, 5);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ duration: 0.25 }}
      style={{ display: 'flex', flexDirection: 'column', gap: '2rem', textAlign: 'left' }}
    >
      {/* 1. Page Header & Time Range Filter */}
      <div className="glass-card" style={{ padding: '1.8rem 2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.2rem' }}>
          <div>
            <span className="badge-tag" style={{ marginBottom: '0.4rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <TrendingUp size={12} /> Real Knowledge & Activity Analytics
            </span>
            <h1 style={{ fontSize: '1.8rem', fontWeight: 700, margin: '0.3rem 0', color: 'var(--color-arctic-1)' }}>
              Analytics Dashboard
            </h1>
            <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.95rem' }}>
              Grounded exclusively in your uploaded vault documents and real application interactions.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
            {/* Time Filter Pill Buttons */}
            <div style={{ 
              display: 'flex', 
              background: 'var(--input-bg)', 
              borderRadius: '0.5rem', 
              padding: '0.25rem', 
              border: '1px solid var(--glass-border)' 
            }}>
              {[
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: 'all', label: 'All Time' }
              ].map(f => (
                <button
                  key={f.id}
                  onClick={() => handleTimeRangeChange(f.id)}
                  style={{
                    padding: '0.4rem 0.9rem',
                    fontSize: '0.85rem',
                    fontWeight: timeRange === f.id ? 600 : 500,
                    borderRadius: '0.35rem',
                    border: 'none',
                    cursor: 'pointer',
                    background: timeRange === f.id ? 'var(--color-arctic-1)' : 'transparent',
                    color: timeRange === f.id ? 'var(--bg-dark)' : 'var(--text-secondary)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <button 
              className="btn-white-outline" 
              onClick={handleRefresh} 
              disabled={isRefreshing}
              title="Refresh Analytics"
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', padding: '0.45rem 0.8rem' }}
            >
              <RefreshCw size={15} className={isRefreshing ? 'spin-icon' : ''} />
              <span style={{ fontSize: '0.85rem' }}>Refresh</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. The 8 Overview Cards (Exclusively Real Data from Database) */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.9rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-arctic-1)', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Activity size={18} className="logo-icon" /> Core Knowledge Metrics
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            8 verified application metrics
          </span>
        </div>

        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', 
          gap: '1.1rem' 
        }}>
          {/* Card 1: Total Documents */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Documents</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><FileText size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {overview?.total_documents || 0}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              {overview?.ai_ready_documents || 0} indexed & AI ready
            </p>
          </div>

          {/* Card 2: Total Collections */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Collections</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><Layers size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {overview?.total_collections || 0}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              Categories in Knowledge Vault
            </p>
          </div>

          {/* Card 3: Total Words Extracted */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Words Extracted</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><FileCheck size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {(overview?.total_words_extracted || 0).toLocaleString()}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              Normalized text words in vault
            </p>
          </div>

          {/* Card 4: Total Tokens Processed */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Tokens Processed</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><Cpu size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {(overview?.total_tokens_processed || 0).toLocaleString()}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              tiktoken cl100k_base count
            </p>
          </div>

          {/* Card 5: Total Chunks Generated */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Chunks Generated</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><Hash size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {(overview?.total_chunks_generated || 0).toLocaleString()}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              Sliding semantic chunks
            </p>
          </div>

          {/* Card 6: Total Embeddings Created */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Embeddings Created</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><Database size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {(overview?.total_embeddings_created || 0).toLocaleString()}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              384-dim dense vectors in ChromaDB
            </p>
          </div>

          {/* Card 7: Total AI Conversations */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total AI Conversations</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><MessageSquare size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {overview?.total_conversations || 0}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              Saved study chat sessions
            </p>
          </div>

          {/* Card 8: Total Questions Asked */}
          <div className="glass-card" style={{ padding: '1.3rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.6rem' }}>
              <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>Total Questions Asked</span>
              <div style={{ color: 'var(--color-arctic-1)' }}><Send size={18} /></div>
            </div>
            <div style={{ fontSize: '1.9rem', fontWeight: 700, color: 'var(--color-arctic-1)', lineHeight: 1.1 }}>
              {overview?.total_questions_asked || 0}
            </div>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0.4rem 0 0 0' }}>
              Inquiries submitted to Gemini
            </p>
          </div>
        </div>
      </div>

      {/* 3. Section B: Document Analytics */}
      <div className="glass-card" style={{ padding: '1.8rem 2rem' }}>
        <div className="card-header-row" style={{ marginBottom: '1.2rem' }}>
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
              <FileText size={18} className="logo-icon" /> Document Analytics
            </h2>
            <p className="card-desc" style={{ marginTop: '0.3rem' }}>
              Ingestion throughput, format distribution, success rates, and pipeline performance.
            </p>
          </div>
          <button 
            className="btn-white-outline" 
            onClick={() => navigate('/upload-center')}
            style={{ padding: '0.4rem 0.8rem', fontSize: '0.8rem' }}
          >
            Upload Center <ChevronRight size={14} />
          </button>
        </div>

        {/* Quick Document KPI Row */}
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
          gap: '1rem', 
          marginBottom: '1.5rem' 
        }}>
          <div style={{ background: 'var(--input-bg)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--glass-border)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Processing Success Rate</span>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: '#10b981', marginTop: '0.2rem' }}>
              {document_analytics?.processing_success_rate ?? 100}%
            </div>
          </div>
          <div style={{ background: 'var(--input-bg)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--glass-border)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Failed Documents</span>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: (document_analytics?.failed_documents_count || 0) > 0 ? '#f87171' : 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
              {document_analytics?.failed_documents_count || 0}
            </div>
          </div>
          <div style={{ background: 'var(--input-bg)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--glass-border)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Avg Pipeline Duration</span>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
              {document_analytics?.average_processing_duration_sec ?? 0}s
            </div>
          </div>
          <div style={{ background: 'var(--input-bg)', padding: '1rem', borderRadius: '0.5rem', border: '1px solid var(--glass-border)' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Total Indexed Documents</span>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
              {document_analytics?.total_indexed_documents || 0}
            </div>
          </div>
        </div>

        {/* Format Distribution (PDF vs DOCX vs TXT vs MD) */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.6rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
              PDF vs DOCX vs Text Formats
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {overview?.total_documents || 0} total files
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap', marginBottom: '0.8rem' }}>
            {[
              { label: 'PDF', count: document_analytics?.pdf_count || 0, color: '#f87171' },
              { label: 'DOCX', count: document_analytics?.docx_count || 0, color: '#60a5fa' },
              { label: 'TXT', count: document_analytics?.txt_count || 0, color: '#34d399' },
              { label: 'MD', count: document_analytics?.md_count || 0, color: '#fbbf24' }
            ].map(f => {
              const pct = overview?.total_documents > 0 ? Math.round((f.count / overview.total_documents) * 100) : 0;
              return (
                <div 
                  key={f.label} 
                  style={{ 
                    flex: '1 1 120px', 
                    background: 'var(--input-bg)', 
                    padding: '0.7rem 0.9rem', 
                    borderRadius: '0.4rem', 
                    border: '1px solid var(--glass-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: f.color }}></span>
                    <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>{f.label}</span>
                  </div>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                    {f.count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Documents Uploaded Over Time Chart */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
              Documents Uploaded Over Time
            </span>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Daily upload volume
            </span>
          </div>

          {dailyPoints.length > 0 ? (
            <div style={{ 
              background: 'var(--input-bg)', 
              padding: '1.2rem 1rem 0.8rem 1rem', 
              borderRadius: '0.6rem', 
              border: '1px solid var(--glass-border)' 
            }}>
              <div style={{ 
                display: 'flex', 
                alignItems: 'flex-end', 
                gap: timeRange === '7d' ? '12px' : '4px', 
                height: 110, 
                paddingBottom: '0.4rem', 
                borderBottom: '1px solid var(--glass-border)' 
              }}>
                {dailyPoints.map(p => {
                  const dHeight = Math.max(Math.round((p.documents / maxActivityValue) * 100), p.documents > 0 ? 12 : 2);
                  return (
                    <div 
                      key={p.date} 
                      style={{ 
                        flex: 1, 
                        display: 'flex', 
                        flexDirection: 'column', 
                        alignItems: 'center', 
                        height: '100%', 
                        justifyContent: 'flex-end' 
                      }}
                      title={`${p.label}: ${p.documents} documents uploaded`}
                    >
                      <div 
                        style={{ 
                          width: timeRange === '7d' ? 20 : 6, 
                          height: `${dHeight}%`, 
                          background: p.documents > 0 ? 'var(--color-arctic-1)' : 'rgba(255,255,255,0.04)', 
                          borderRadius: '2px 2px 0 0' 
                        }} 
                      />
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                <span>{dailyPoints[0]?.label}</span>
                {dailyPoints.length > 2 && <span>{dailyPoints[Math.floor(dailyPoints.length / 2)]?.label}</span>}
                <span>{dailyPoints[dailyPoints.length - 1]?.label}</span>
              </div>
            </div>
          ) : (
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>No upload activity recorded in this period.</p>
          )}
        </div>
      </div>

      {/* 4. Section C & D: Knowledge Analytics & AI Usage Analytics (Two Columns) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '1.5rem' }}>
        {/* Knowledge Analytics */}
        <div className="glass-card" style={{ padding: '1.8rem', display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
          <div className="card-header-row">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
              <BookOpen size={18} className="logo-icon" /> Knowledge Analytics
            </h2>
            <button 
              className="btn-white-outline" 
              onClick={() => navigate('/knowledge-vault')}
              style={{ padding: '0.35rem 0.7rem', fontSize: '0.8rem' }}
            >
              Open Vault <ChevronRight size={14} />
            </button>
          </div>

          {/* Quick Metrics */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(3, 1fr)', 
            gap: '0.8rem', 
            background: 'var(--input-bg)', 
            padding: '1rem', 
            borderRadius: '0.6rem', 
            border: '1px solid var(--glass-border)' 
          }}>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Storage</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
                {knowledge_library?.total_storage_mb || 0} MB
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Est. Reading</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
                {knowledge_library?.total_reading_time_mins || 0} mins
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Word Count</span>
              <div style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
                {(knowledge_library?.total_words || 0).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Collection Distribution */}
          <div>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)', display: 'block', marginBottom: '0.6rem' }}>
              Collection Distribution
            </span>
            {knowledge_analytics?.collection_distribution && knowledge_analytics.collection_distribution.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {knowledge_analytics.collection_distribution.map(item => (
                    <div 
                      key={item.extension}
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '0.4rem', 
                        fontSize: '0.8rem', 
                        padding: '0.25rem 0.6rem',
                        background: 'var(--input-bg)',
                        borderRadius: '0.35rem',
                        border: '1px solid var(--glass-border)'
                      }}
                    >
                      <span style={{ fontWeight: 600, color: 'var(--color-arctic-1)' }}>{item.extension}</span>
                      <span style={{ color: 'var(--text-secondary)' }}>{item.count} items</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>No collection categories recorded.</p>
            )}
          </div>

          {/* Most Recently Uploaded Documents */}
          <div>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)', display: 'block', marginBottom: '0.6rem' }}>
              Recently Uploaded Documents
            </span>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {knowledge_analytics?.recent_documents && knowledge_analytics.recent_documents.length > 0 ? (
                knowledge_analytics.recent_documents.map(doc => (
                  <div 
                    key={doc.id}
                    onClick={() => navigate('/knowledge-vault')}
                    style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'space-between',
                      padding: '0.6rem 0.8rem', 
                      background: 'var(--input-bg)', 
                      borderRadius: '0.45rem',
                      border: '1px solid var(--glass-border)',
                      cursor: 'pointer'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', minWidth: 0 }}>
                      <span className="badge-tag" style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem' }}>
                        {doc.file_extension}
                      </span>
                      <span style={{ fontSize: '0.85rem', color: 'var(--color-arctic-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {doc.title}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      <span>{doc.file_size_formatted}</span>
                      <span>•</span>
                      <span>{formatRelativeTime(doc.uploaded_at)}</span>
                    </div>
                  </div>
                ))
              ) : (
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>No documents uploaded yet.</p>
              )}
            </div>
          </div>
        </div>

        {/* AI Usage Analytics */}
        <div className="glass-card" style={{ padding: '1.8rem', display: 'flex', flexDirection: 'column', gap: '1.4rem' }}>
          <div className="card-header-row">
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.1rem' }}>
              <MessageSquare size={18} className="logo-icon" /> AI Usage Analytics
            </h2>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              Period: {timeRange === '7d' ? '7 Days' : timeRange === '30d' ? '30 Days' : 'All Time'}
            </span>
          </div>

          {/* AI Usage KPI Row */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(2, 1fr)', 
            gap: '0.8rem', 
            background: 'var(--input-bg)', 
            padding: '1rem', 
            borderRadius: '0.6rem', 
            border: '1px solid var(--glass-border)' 
          }}>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>AI Conversations</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
                {ai_usage_analytics?.total_conversations || overview?.total_conversations || 0}
              </div>
            </div>
            <div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Questions Asked</span>
              <div style={{ fontSize: '1.3rem', fontWeight: 600, color: 'var(--color-arctic-1)', marginTop: '0.2rem' }}>
                {ai_usage_analytics?.total_questions_asked || overview?.total_questions_asked || 0}
              </div>
            </div>
          </div>

          {/* Most Active Knowledge Collections */}
          <div>
            <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)', display: 'block', marginBottom: '0.6rem' }}>
              Most Active Knowledge Collections
            </span>
            {ai_usage_analytics?.most_active_collections && ai_usage_analytics.most_active_collections.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                {ai_usage_analytics.most_active_collections.map(c => (
                  <span 
                    key={c}
                    className="badge-tag"
                    style={{ fontSize: '0.8rem', padding: '0.3rem 0.7rem' }}
                  >
                    {c}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>All knowledge collections active.</p>
            )}
          </div>

          {/* AI Usage Over Time (Questions Trend) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                Questions Asked Over Time
              </span>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                AI activity trend
              </span>
            </div>

            {dailyPoints.length > 0 ? (
              <div style={{ 
                background: 'var(--input-bg)', 
                padding: '1.2rem 1rem 0.8rem 1rem', 
                borderRadius: '0.6rem', 
                border: '1px solid var(--glass-border)' 
              }}>
                <div style={{ 
                  display: 'flex', 
                  alignItems: 'flex-end', 
                  gap: timeRange === '7d' ? '12px' : '4px', 
                  height: 110, 
                  paddingBottom: '0.4rem', 
                  borderBottom: '1px solid var(--glass-border)' 
                }}>
                  {dailyPoints.map(p => {
                    const qHeight = Math.max(Math.round((p.questions / maxActivityValue) * 100), p.questions > 0 ? 12 : 2);
                    return (
                      <div 
                        key={p.date} 
                        style={{ 
                          flex: 1, 
                          display: 'flex', 
                          flexDirection: 'column', 
                          alignItems: 'center', 
                          height: '100%', 
                          justifyContent: 'flex-end' 
                        }}
                        title={`${p.label}: ${p.questions} questions submitted`}
                      >
                        <div 
                          style={{ 
                            width: timeRange === '7d' ? 20 : 6, 
                            height: `${qHeight}%`, 
                            background: p.questions > 0 ? 'var(--color-arctic-1)' : 'rgba(255,255,255,0.04)', 
                            borderRadius: '2px 2px 0 0' 
                          }} 
                        />
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  <span>{dailyPoints[0]?.label}</span>
                  {dailyPoints.length > 2 && <span>{dailyPoints[Math.floor(dailyPoints.length / 2)]?.label}</span>}
                  <span>{dailyPoints[dailyPoints.length - 1]?.label}</span>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', margin: 0 }}>No questions recorded in this period.</p>
            )}
          </div>

          <div style={{ marginTop: 'auto', paddingTop: '0.5rem' }}>
            <button 
              className="btn-white-solid" 
              onClick={() => navigate('/ai-workspace')}
              style={{ width: '100%', justifyContent: 'center' }}
            >
              <Send size={16} /> Open AI Workspace
            </button>
          </div>
        </div>
      </div>

      {/* 5. Most Frequently Accessed Documents */}
      <div className="glass-card" style={{ padding: '1.8rem 2rem' }}>
        <div className="card-header-row" style={{ marginBottom: '1rem' }}>
          <div>
            <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
              <Award size={18} className="logo-icon" /> Most Frequently Accessed Documents
            </h2>
            <p className="card-desc" style={{ marginTop: '0.3rem' }}>
              Documents and knowledge references most frequently retrieved to ground AI answers.
            </p>
          </div>
        </div>

        {knowledge_analytics?.most_frequently_accessed && knowledge_analytics.most_frequently_accessed.length > 0 ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1rem' }}>
            {knowledge_analytics.most_frequently_accessed.map(item => (
              <div 
                key={item.title}
                style={{ 
                  background: 'var(--input-bg)', 
                  padding: '1.2rem', 
                  borderRadius: '0.6rem', 
                  border: '1px solid var(--glass-border)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.8rem'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <span className="badge-tag" style={{ fontSize: '0.7rem' }}>
                    {item.file_extension}
                  </span>
                  <span style={{ 
                    fontSize: '0.8rem', 
                    fontWeight: 600, 
                    color: item.query_citations_count > 0 ? 'var(--color-arctic-1)' : 'var(--text-muted)',
                    background: item.query_citations_count > 0 ? 'rgba(255,255,255,0.08)' : 'transparent',
                    padding: '0.2rem 0.5rem',
                    borderRadius: '0.3rem'
                  }}>
                    {item.query_citations_count} {item.query_citations_count === 1 ? 'citation' : 'citations'}
                  </span>
                </div>

                <div>
                  <h4 style={{ 
                    margin: 0, 
                    fontSize: '0.95rem', 
                    fontWeight: 600, 
                    color: 'var(--color-arctic-1)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap'
                  }}>
                    {item.title}
                  </h4>
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '0.3rem 0 0 0' }}>
                    {item.query_citations_count > 0 
                      ? `Last retrieved: ${formatRelativeTime(item.last_studied_at)}`
                      : 'Not yet retrieved in conversations'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: 0 }}>
            No document queries recorded yet. Ask questions in the AI Workspace to track your most accessed documents.
          </p>
        )}
      </div>

      {/* 6. Recent Application Activity Audit */}
      <div className="glass-card" style={{ padding: '1.8rem 2rem' }}>
        <div className="card-header-row" style={{ marginBottom: '1.2rem' }}>
          <h2 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '1.15rem' }}>
            <Clock size={18} className="logo-icon" /> Recent Activity Audit
          </h2>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Real chronological log of vault uploads, processing events, and conversations
          </span>
        </div>

        {recent_activity && recent_activity.length > 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            {recent_activity.map(evt => {
              const isClickable = evt.target_type === 'conversation' || evt.target_type === 'document' || evt.target_type === 'knowledge';

              const handleClick = () => {
                if (evt.target_type === 'conversation') {
                  navigateToConversation(evt.target_id);
                } else if (evt.target_type === 'document') {
                  navigate('/knowledge-vault');
                } else if (evt.target_type === 'knowledge') {
                  navigate('/learning-studio');
                }
              };

              return (
                <div 
                  key={evt.id}
                  onClick={isClickable ? handleClick : undefined}
                  style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    justifyContent: 'space-between',
                    padding: '0.8rem 1rem', 
                    background: 'var(--input-bg)', 
                    borderRadius: '0.5rem', 
                    border: '1px solid var(--glass-border)',
                    cursor: isClickable ? 'pointer' : 'default',
                    transition: 'border-color 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem', minWidth: 0 }}>
                    <div style={{ 
                      width: 32, 
                      height: 32, 
                      borderRadius: '50%', 
                      background: 'rgba(255, 255, 255, 0.05)', 
                      border: '1px solid var(--glass-border)', 
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      color: 'var(--color-arctic-1)',
                      flexShrink: 0
                    }}>
                      {evt.event_type === 'document_upload' && <Upload size={15} />}
                      {evt.event_type === 'document_processed' && <CheckCircle size={15} color="#10b981" />}
                      {evt.event_type === 'conversation_start' && <MessageSquare size={15} />}
                      {evt.event_type === 'question_asked' && <Send size={15} />}
                      {evt.event_type === 'study_material' && <GraduationCap size={15} />}
                    </div>

                    <div style={{ minWidth: 0 }}>
                      <div style={{ 
                        fontSize: '0.9rem', 
                        fontWeight: 500, 
                        color: 'var(--color-arctic-1)',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                      }}>
                        {evt.title}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                        {evt.details}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexShrink: 0 }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      {formatRelativeTime(evt.timestamp)}
                    </span>
                    {isClickable && <ChevronRight size={14} color="var(--text-muted)" />}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', margin: 0 }}>
            No recorded activities yet.
          </p>
        )}
      </div>
    </motion.div>
  );
}
