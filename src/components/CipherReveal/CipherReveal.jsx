import { useEffect, useMemo, useState } from 'react';
import './CipherReveal.css';

const DEFAULT_SCRAMBLE_CHARS =
  'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

function buildRevealOrder(text, direction) {
  const indices = [];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] !== ' ') {
      indices.push(i);
    }
  }

  if (direction === 'end') {
    return [...indices].reverse();
  }

  if (direction === 'center') {
    const mid = Math.floor(indices.length / 2);
    const ordered = [];
    for (let offset = 0; offset < indices.length; offset += 1) {
      const right = mid + offset;
      const left = mid - offset - 1;
      if (right < indices.length) ordered.push(indices[right]);
      if (left >= 0) ordered.push(indices[left]);
    }
    return ordered;
  }

  return indices;
}

function getPrefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function createScrambledChars(text, revealedSet, charset) {
  const pool = charset || DEFAULT_SCRAMBLE_CHARS;
  const result = new Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === ' ' || ch === '\n' || revealedSet.has(i)) {
      result[i] = ch;
    } else {
      result[i] = pool[Math.floor(Math.random() * pool.length)];
    }
  }
  return result;
}

/**
 * Reusable text decoding animation that progressively resolves scrambled characters
 * into readable copy while preventing layout shifts and respecting reduced motion.
 */
export default function CipherReveal({
  text = '',
  duration = 1650,
  speed = 42,
  delay = 150,
  className = '',
  revealDirection = 'start',
  characters = DEFAULT_SCRAMBLE_CHARS,
  as: Component = 'span'
}) {
  const reduceMotion = getPrefersReducedMotion();
  const revealOrder = useMemo(
    () => buildRevealOrder(text, revealDirection),
    [text, revealDirection]
  );

  const [displayState, setDisplayState] = useState(() => {
    if (reduceMotion || !text) {
      return {
        chars: text.split(''),
        revealedCount: revealOrder.length,
        isComplete: true
      };
    }
    return {
      chars: createScrambledChars(text, new Set(), characters),
      revealedCount: 0,
      isComplete: false
    };
  });

  useEffect(() => {
    if (!text) {
      setDisplayState({ chars: [], revealedCount: 0, isComplete: true });
      return undefined;
    }

    if (getPrefersReducedMotion()) {
      setDisplayState({
        chars: text.split(''),
        revealedCount: revealOrder.length,
        isComplete: true
      });
      return undefined;
    }

    let rafId = null;
    let delayTimerId = null;
    let cancelled = false;
    const totalChars = revealOrder.length;
    const effectiveDuration = Math.max(duration, 200);
    const effectiveSpeed = Math.max(speed, 16);

    // Initialize clean scrambled frame
    setDisplayState({
      chars: createScrambledChars(text, new Set(), characters),
      revealedCount: 0,
      isComplete: false
    });

    const startAnimation = () => {
      if (cancelled) return;
      const startTime = performance.now();
      let lastScrambleTick = 0;

      const tick = (now) => {
        if (cancelled) return;
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / effectiveDuration);
        const nextRevealedCount = Math.floor(progress * totalChars);

        if (progress >= 1 || nextRevealedCount >= totalChars) {
          setDisplayState({
            chars: text.split(''),
            revealedCount: totalChars,
            isComplete: true
          });
          return;
        }

        if (now - lastScrambleTick >= effectiveSpeed || lastScrambleTick === 0) {
          lastScrambleTick = now;
          const revealedSet = new Set(revealOrder.slice(0, nextRevealedCount));
          setDisplayState({
            chars: createScrambledChars(text, revealedSet, characters),
            revealedCount: nextRevealedCount,
            isComplete: false
          });
        }

        rafId = window.requestAnimationFrame(tick);
      };

      rafId = window.requestAnimationFrame(tick);
    };

    if (delay > 0) {
      // Keep gentle scrambling during initial delay before progressive left-to-right lock-in
      const delayIntervalId = window.setInterval(() => {
        if (cancelled) return;
        setDisplayState((prev) =>
          prev.isComplete
            ? prev
            : {
                ...prev,
                chars: createScrambledChars(text, new Set(), characters)
              }
        );
      }, effectiveSpeed);

      delayTimerId = window.setTimeout(() => {
        window.clearInterval(delayIntervalId);
        startAnimation();
      }, delay);

      return () => {
        cancelled = true;
        window.clearTimeout(delayTimerId);
        window.clearInterval(delayIntervalId);
        if (rafId !== null) window.cancelAnimationFrame(rafId);
      };
    }

    startAnimation();

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [text, duration, speed, delay, characters, revealOrder]);

  const revealedIndexSet = useMemo(() => {
    if (displayState.isComplete) return null;
    return new Set(revealOrder.slice(0, displayState.revealedCount));
  }, [displayState.isComplete, displayState.revealedCount, revealOrder]);

  return (
    <Component
      className={`cipher-reveal ${className}`.trim()}
      aria-label={text}
    >
      <span className="cipher-reveal__sizer" aria-hidden="true">
        {text}
      </span>

      <span className="cipher-reveal__visual" aria-hidden="true">
        {displayState.isComplete
          ? text
          : displayState.chars.map((char, idx) => {
              if (char === ' ' || char === '\n') {
                return char;
              }
              const isDecoded = revealedIndexSet?.has(idx);
              return (
                <span
                  key={idx}
                  className={
                    isDecoded
                      ? 'cipher-reveal__char--decoded'
                      : 'cipher-reveal__char--scrambling'
                  }
                >
                  {char}
                </span>
              );
            })}
      </span>
    </Component>
  );
}
