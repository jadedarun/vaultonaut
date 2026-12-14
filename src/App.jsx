import { useState, useEffect } from 'react';
import {
  HardDrive,
  Sparkles,
  Zap,
  X,
  LogOut
} from 'lucide-react';
import { useGoogleAuth } from './context/GoogleAuthContext';
import GradientText from './components/GradientText';
import LineSidebar from './components/LineSidebar';
import GradientBlinds from './components/GradientBlinds';
import UserAvatar from './components/UserAvatar';
import { AnimatePresence } from 'framer-motion';
import OnboardingFlow from './components/OnboardingFlow';
import DashboardSection from './components/sections/DashboardSection';
import KnowledgeVaultSection from './components/sections/KnowledgeVaultSection';
import UploadCenterSection from './components/sections/UploadCenterSection';
import AIWorkspaceSection from './components/sections/AIWorkspaceSection';
import LearningStudioSection from './components/sections/LearningStudioSection';
import AnalyticsSection from './components/sections/AnalyticsSection';
import SettingsSection from './components/sections/SettingsSection';
import { useLocation, useNavigate } from 'react-router-dom';
import './App.css';

export default function App() {
  const { user, logout } = useGoogleAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [theme, setTheme] = useState(() => localStorage.getItem('vaultonaut_theme') || 'dark');

  useEffect(() => {
    const currentThreshold = localStorage.getItem('vaultonaut_similarity_threshold');
    const parsed = Number(currentThreshold);
    if (!currentThreshold || isNaN(parsed) || parsed === 0.75 || parsed > 1.0 || parsed < 0.0) {
      localStorage.setItem('vaultonaut_similarity_threshold', '0.45');
    }
    const currentTopK = localStorage.getItem('vaultonaut_top_k');
    if (!currentTopK) {
      localStorage.setItem('vaultonaut_top_k', '5');
    }

    const savedTheme = localStorage.getItem('vaultonaut_theme') || 'dark';
    if (savedTheme === 'light') {
      document.documentElement.classList.add('light-theme');
    } else {
      document.documentElement.classList.remove('light-theme');
    }

    const handleThemeChange = () => {
      setTheme(localStorage.getItem('vaultonaut_theme') || 'dark');
    };
    window.addEventListener('vaultonaut-theme-change', handleThemeChange);
    return () => {
      window.removeEventListener('vaultonaut-theme-change', handleThemeChange);
    };
  }, []);

  const [activeTab, setActiveTab] = useState(0);
  const [turboMode, setTurboMode] = useState(false);
  const [featuresOpen, setFeaturesOpen] = useState(false);

  useEffect(() => {
    const path = location.pathname;
    if (path === '/') {
      navigate('/dashboard', { replace: true });
    } else if (path.startsWith('/dashboard')) {
      setActiveTab(0);
    } else if (path.startsWith('/knowledge-vault')) {
      setActiveTab(1);
    } else if (path.startsWith('/upload-center')) {
      setActiveTab(2);
    } else if (path.startsWith('/ai-workspace')) {
      setActiveTab(3);
    } else if (path.startsWith('/learning-studio')) {
      setActiveTab(4);
    } else if (path.startsWith('/analytics')) {
      setActiveTab(5);
    } else if (path.startsWith('/settings')) {
      setActiveTab(6);
    }
  }, [location.pathname, navigate]);

  const tabs = [
    'Dashboard',
    'Knowledge Vault',
    'Upload Center',
    'AI Workspace',
    'Learning Studio',
    'Analytics',
    'Settings'
  ];

  const handleTabChange = (index) => {
    const paths = [
      '/dashboard',
      '/knowledge-vault',
      '/upload-center',
      '/ai-workspace',
      '/learning-studio',
      '/analytics',
      '/settings'
    ];
    navigate(paths[index]);
  };

  return (
    <OnboardingFlow>
      <div className="app-container">
        {/* Background Animated Gradient Blinds */}
        <div className="bg-canvas-container">
          {!turboMode ? (
            <GradientBlinds
              gradientColors={['#000000', '#0a0a0a', '#18181b', '#27272a', '#000000']}
              angle={45}
              noise={0.02}
              blindCount={6}
              blindMinWidth={60}
              mouseDampening={0.1}
              spotlightRadius={0.5}
              spotlightSoftness={1}
              spotlightOpacity={0.5}
              distortAmount={0.3}
              dpr={1}
              mixBlendMode="normal"
            />
          ) : (
            <div style={{ width: '100%', height: '100%', background: '#000000' }} />
          )}
        </div>

        {/* Sidebar Panel */}
        <aside className="sidebar-container">
          <div>
            <div className="logo-section">
              <HardDrive size={28} className="logo-icon" style={{ color: 'var(--color-arctic-1)' }} />
              <span className="logo-text">
                <GradientText
                  colors={theme === 'light' ? ['#111827', '#374151', '#4b5563', '#111827'] : ['#ffffff', '#e4e4e7', '#a1a1aa', '#ffffff']}
                  animationSpeed={5}
                  showBorder={false}
                >
                  Vaultonaut
                </GradientText>
              </span>
            </div>

            <div className="sidebar-nav">
              <LineSidebar
                items={tabs}
                accentColor="var(--sidebar-active-text)"
                textColor="var(--sidebar-text)"
                markerColor="var(--text-muted)"
                showIndex={true}
                showMarker={true}
                proximityRadius={90}
                maxShift={20}
                falloff="smooth"
                itemGap={13}
                fontSize={1.0}
                smoothing={120}
                defaultActive={activeTab}
                onItemClick={(index) => handleTabChange(index)}
              />
            </div>
          </div>
        </aside>

        {/* Main Content Pane */}
        <main className="main-content">
          {/* Top Navbar */}
          <header className="navbar">
            <div className="page-title">{tabs[activeTab]}</div>
            <div className="nav-actions">
              <button
                className={`btn-turbo-mode${turboMode ? ' active' : ''}`}
                onClick={() => setTurboMode(!turboMode)}
                title="Toggle Turbo Mode (Reduces background visual effects for maximum responsiveness)"
              >
                <Zap size={16} />
                <span>{turboMode ? 'Turbo On' : 'Turbo Mode'}</span>
              </button>
              <button className="btn-white-solid" onClick={() => setFeaturesOpen(true)}>
                <Sparkles size={16} />
                Features
              </button>
              {user && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.35rem 0.8rem 0.35rem 0.45rem',
                    background: 'rgba(255, 255, 255, 0.04)',
                    borderRadius: '2rem',
                    border: '1px solid var(--glass-border)'
                  }}
                >
                  <UserAvatar user={user} size={26} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-arctic-1)' }}>
                    {user.firstName}
                  </span>
                </div>
              )}
              <button className="btn-white-outline" onClick={logout} title="Sign Out" style={{ padding: '0.5rem 0.85rem' }}>
                <LogOut size={16} />
                <span>Logout</span>
              </button>
            </div>
          </header>

          {/* Dashboard Workspace Views */}
          <div className={`dashboard-view ${activeTab === 3 ? 'ai-workspace-tab-view' : ''}`}>
            <AnimatePresence mode="wait">
              {activeTab === 0 && (
                <DashboardSection key="dashboard" user={user} onNavigate={handleTabChange} />
              )}
              {activeTab === 1 && (
                <KnowledgeVaultSection key="vault" />
              )}
              {activeTab === 2 && (
                <UploadCenterSection key="upload" />
              )}
              {activeTab === 3 && (
                <AIWorkspaceSection key="ai" />
              )}
              {activeTab === 4 && (
                <LearningStudioSection key="learning" />
              )}
              {activeTab === 5 && (
                <AnalyticsSection key="analytics" />
              )}
              {activeTab === 6 && (
                <SettingsSection key="settings" user={user} logout={logout} />
              )}
            </AnimatePresence>
          </div>
        </main>

        {/* FEATURES MODAL */}
        {featuresOpen && (
          <div className="modal-overlay" onClick={() => setFeaturesOpen(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <button className="modal-close-btn" onClick={() => setFeaturesOpen(false)} aria-label="Close features">
                <X size={24} />
              </button>
              <h2 style={{ fontSize: '1.7rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Sparkles size={22} className="logo-icon" /> What You Can Do in Vaultonaut
              </h2>
              <div className="modal-body">
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.55 }}>
                  Organize your reading material, ask questions across your library, and turn documents into active study resources.
                </p>

                <div className="modal-section-title">Knowledge Library</div>
                <div className="features-list-modal">
                  <div className="feature-box">
                    <div className="feature-box-title">Document Uploads</div>
                    <div className="feature-box-desc">Upload PDF, Word, Markdown, and plain text files to build your personal library.</div>
                  </div>
                  <div className="feature-box">
                    <div className="feature-box-title">Personal Knowledge Management</div>
                    <div className="feature-box-desc">Create structured notes, organize collections, and bookmark favorites or pinned items.</div>
                  </div>
                  <div className="feature-box">
                    <div className="feature-box-title">Knowledge Discovery</div>
                    <div className="feature-box-desc">Search and filter across your documents, collections, and notes in seconds.</div>
                  </div>
                  <div className="feature-box">
                    <div className="feature-box-title">Personal Knowledge Insights</div>
                    <div className="feature-box-desc">Monitor library growth, reading volume, and study engagement in Analytics.</div>
                  </div>
                </div>

                <div className="modal-section-title">Conversations & Study</div>
                <div className="features-list-modal">
                  <div className="feature-box">
                    <div className="feature-box-title">Intelligent Document Conversations</div>
                    <div className="feature-box-desc">Ask natural questions and receive clear answers backed by references to your uploaded files.</div>
                  </div>
                  <div className="feature-box">
                    <div className="feature-box-title">Follow-Up Context</div>
                    <div className="feature-box-desc">Continue multi-turn conversations seamlessly with saved conversation history and export options.</div>
                  </div>
                  <div className="feature-box">
                    <div className="feature-box-title">Flashcards & Quiz Generation</div>
                    <div className="feature-box-desc">Turn uploaded documents into interactive flashcards and practice quizzes automatically.</div>
                  </div>
                  <div className="feature-box">
                    <div className="feature-box-title">Summaries & Study Notes</div>
                    <div className="feature-box-desc">Review key takeaways, important terms, and study guidance in Learning Studio.</div>
                  </div>
                </div>

                <button
                  className="btn-white-solid"
                  style={{ width: '100%', marginTop: '0.8rem', justifyContent: 'center' }}
                  onClick={() => setFeaturesOpen(false)}
                >
                  Continue Exploring
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </OnboardingFlow>
  );
}
