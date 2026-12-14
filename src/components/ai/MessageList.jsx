import { useRef, useEffect, useState, useCallback } from 'react';
import { useAIWorkspace } from '../../context/AIWorkspaceContext';
import UserMessage from './UserMessage';
import AssistantMessage from './AssistantMessage';
import SystemMessage from './SystemMessage';
import TypingIndicator from './TypingIndicator';
import JumpToBottom from './JumpToBottom';
import MessageDivider from './MessageDivider';

export default function MessageList() {
  const { messages, sending, activeConversationId, userSentSeq } = useAIWorkspace();
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const bottomSentinelRef = useRef(null);
  const shouldAutoScrollRef = useRef(true);
  const lastConvIdRef = useRef(activeConversationId);
  const [showJumpToBottom, setShowJumpToBottom] = useState(false);

  const getScrollBehavior = useCallback((preferSmooth = true) => {
    if (!preferSmooth) return 'auto';
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      return 'auto';
    }
    return 'smooth';
  }, []);

  const scrollToBottom = useCallback((smooth = true, forceResume = false) => {
    const el = containerRef.current;
    if (!el) return;
    if (forceResume) {
      shouldAutoScrollRef.current = true;
      setShowJumpToBottom(false);
    }
    const behavior = getScrollBehavior(smooth);
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, [getScrollBehavior]);

  // Reset scroll tracking when switching conversations
  useEffect(() => {
    if (lastConvIdRef.current !== activeConversationId) {
      lastConvIdRef.current = activeConversationId;
      shouldAutoScrollRef.current = true;
      setShowJumpToBottom(false);
      requestAnimationFrame(() => scrollToBottom(false, true));
    }
  }, [activeConversationId, scrollToBottom]);

  // Force scroll to latest whenever the user sends a prompt
  useEffect(() => {
    if (userSentSeq > 0) {
      shouldAutoScrollRef.current = true;
      setShowJumpToBottom(false);
      requestAnimationFrame(() => scrollToBottom(true, true));
    }
  }, [userSentSeq, scrollToBottom]);

  // IntersectionObserver on bottom sentinel tracks whether latest messages are in view
  useEffect(() => {
    const root = containerRef.current;
    const sentinel = bottomSentinelRef.current;
    if (!root || !sentinel || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const isScrollable = root.scrollHeight > root.clientHeight + 24;
        if (entry.isIntersecting) {
          shouldAutoScrollRef.current = true;
          setShowJumpToBottom(false);
        } else if (isScrollable) {
          const distanceFromBottom = root.scrollHeight - root.scrollTop - root.clientHeight;
          const awayFromBottom = distanceFromBottom > 64;
          if (awayFromBottom) {
            shouldAutoScrollRef.current = false;
            setShowJumpToBottom(true);
          }
        }
      },
      { root, threshold: 0.1, rootMargin: '0px 0px 36px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeConversationId]);

  // Detect explicit upward user scroll so we never fight the user's reading position
  const handleUserScrollIntent = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom > 64) {
      shouldAutoScrollRef.current = false;
      setShowJumpToBottom(true);
    } else if (distanceFromBottom <= 24) {
      shouldAutoScrollRef.current = true;
      setShowJumpToBottom(false);
    }
  }, []);

  // Follow new messages / typing indicator only when user is already following the bottom
  useEffect(() => {
    if (shouldAutoScrollRef.current) {
      requestAnimationFrame(() => scrollToBottom(true));
    }
  }, [messages.length, sending, scrollToBottom]);

  // Prevent sudden jumps or clipping as markdown/code blocks expand when pinned near bottom
  useEffect(() => {
    const el = contentRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;

    const resizeObserver = new ResizeObserver(() => {
      if (shouldAutoScrollRef.current && containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
      } else if (containerRef.current) {
        const root = containerRef.current;
        const distanceFromBottom = root.scrollHeight - root.scrollTop - root.clientHeight;
        setShowJumpToBottom(root.scrollHeight > root.clientHeight + 24 && distanceFromBottom > 64);
      }
    });

    resizeObserver.observe(el);
    return () => resizeObserver.disconnect();
  }, []);

  // Group messages chronologically for date dividers
  const renderMessagesWithDividers = () => {
    if (messages.length === 0) return null;

    const items = [];
    let currentGroup = null;

    messages.forEach((msg, idx) => {
      const msgDate = new Date(msg.created_at || Date.now());
      const today = new Date();
      const yesterday = new Date();
      yesterday.setDate(today.getDate() - 1);

      let groupLabel = 'Earlier';
      if (msgDate.toDateString() === today.toDateString()) {
        groupLabel = 'Today';
      } else if (msgDate.toDateString() === yesterday.toDateString()) {
        groupLabel = 'Yesterday';
      }

      if (groupLabel !== currentGroup) {
        currentGroup = groupLabel;
        items.push(<MessageDivider key={`divider-${groupLabel}-${idx}`} label={groupLabel} />);
      }

      if (msg.role === 'user') {
        items.push(<UserMessage key={msg.id || idx} message={msg} />);
      } else if (msg.role === 'assistant') {
        items.push(<AssistantMessage key={msg.id || idx} message={msg} />);
      } else {
        items.push(<SystemMessage key={msg.id || idx} message={msg} />);
      }
    });

    return items;
  };

  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      <div
        ref={containerRef}
        onScroll={handleUserScrollIntent}
        onWheel={(e) => {
          if (e.deltaY < 0) {
            shouldAutoScrollRef.current = false;
          }
        }}
        onTouchMove={() => handleUserScrollIntent()}
        className="chat-history"
        aria-live="polite"
        aria-label="Conversation messages"
        style={{
          flex: 1,
          minHeight: 0,
          padding: '1.25rem',
          overflowY: 'auto',
          overflowX: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        <div
          ref={contentRef}
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '1.2rem',
            width: '100%'
          }}
        >
          {renderMessagesWithDividers()}

          {sending && <TypingIndicator />}

          <div ref={bottomSentinelRef} aria-hidden="true" style={{ height: '1px', width: '100%', flexShrink: 0 }} />
        </div>
      </div>

      <JumpToBottom visible={showJumpToBottom} onClick={() => scrollToBottom(true, true)} />
    </div>
  );
}
