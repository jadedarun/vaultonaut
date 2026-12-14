import { useState, useEffect } from 'react';

function getInitials(user) {
  if (!user) return 'U';
  const first = (user.firstName || '').trim();
  const last = (user.lastName || '').trim();
  if (first && last) return `${first[0]}${last[0]}`.toUpperCase();
  const full = (user.displayName || '').trim();
  if (full) {
    const parts = full.split(/\s+/);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return full[0].toUpperCase();
  }
  const email = (user.email || '').trim();
  return email ? email[0].toUpperCase() : 'U';
}

export default function UserAvatar({ user, size = 26, border = '1px solid var(--glass-border)' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const photoURL = user?.photoURL || null;

  useEffect(() => {
    setImgFailed(false);
  }, [photoURL]);

  const showImage = Boolean(photoURL) && !imgFailed;
  const initials = getInitials(user);

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(255, 255, 255, 0.12)',
        border,
        color: 'var(--color-arctic-1)',
        fontSize: Math.max(10, Math.round(size * 0.42)),
        fontWeight: 700,
        letterSpacing: '0.02em',
        userSelect: 'none'
      }}
      aria-label={user?.displayName || 'User profile'}
    >
      {showImage ? (
        <img
          src={photoURL}
          alt={user?.displayName || 'Profile'}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block'
          }}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}
