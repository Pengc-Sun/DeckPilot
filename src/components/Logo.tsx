import { useId } from 'react';

/**
 * Brand mark: gradient rounded square with a slide-deck glyph. Rendered inline
 * so it stays crisp at every size and never needs a network request.
 */
export function Logo({
  size = 30,
  showName = true,
  name = 'DeckPilot AI',
  tag,
}: {
  size?: number;
  showName?: boolean;
  name?: string;
  tag?: string;
}) {
  const id = useId().replace(/:/g, '');
  const gradientId = `dp-grad-${id}`;

  return (
    <span className="logo">
      <svg
        className="logo-mark"
        width={size}
        height={size}
        viewBox="0 0 32 32"
        role="img"
        aria-label={name}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0EA5F5" />
            <stop offset="55%" stopColor="#3659F5" />
            <stop offset="100%" stopColor="#9333EA" />
          </linearGradient>
        </defs>
        <rect width="32" height="32" rx="9" fill={`url(#${gradientId})`} />
        <rect x="8" y="9" width="16" height="3.1" rx="1.55" fill="#fff" opacity="0.96" />
        <rect x="8" y="14.4" width="10.5" height="2.7" rx="1.35" fill="#fff" opacity="0.72" />
        <rect x="8" y="19.5" width="13.6" height="2.7" rx="1.35" fill="#fff" opacity="0.52" />
        <path
          d="M23.4 14.6l.85 2.05 2.05.85-2.05.85-.85 2.05-.85-2.05-2.05-.85 2.05-.85z"
          fill="#fff"
          opacity="0.92"
        />
      </svg>
      {showName ? (
        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span className="logo-name">{name}</span>
          {tag ? <span className="logo-tag">{tag}</span> : null}
        </span>
      ) : null}
    </span>
  );
}
