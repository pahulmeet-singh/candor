'use client';

import { useState } from 'react';
import { cn } from '@/lib/cn';
import { getPresetAvatar } from './presetAvatars';

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');

// Hair drawn BEHIND the head (long hair falls past the face) and ON TOP of it (the fringe / cap).
const HAIR_BACK = {
  long: (c) => <path d="M17 30c0-11 6.7-18 15-18s15 7 15 18v14H17z" fill={c} />,
  bun: (c) => <circle cx="32" cy="11" r="6" fill={c} />,
};

const HAIR_FRONT = {
  short: (c) => <path d="M19 27c0-8.5 5.8-14 13-14s13 5.5 13 14c-3-4.5-8-6.5-13-6.5S22 22.5 19 27z" fill={c} />,
  long: (c) => <path d="M19 28c0-9 5.8-15 13-15s13 6 13 15c-2.5-5-7-7.5-13-7.5S21.5 23 19 28z" fill={c} />,
  bun: (c) => <path d="M19.5 26c.8-7.4 6-12 12.5-12s11.7 4.6 12.5 12c-3.5-3.6-7.8-5-12.5-5s-9 1.4-12.5 5z" fill={c} />,
  buzz: (c) => <path d="M19.5 25c1-7 6.2-11 12.5-11s11.5 4 12.5 11c-3.6-2.8-7.8-3.8-12.5-3.8S23 22.2 19.5 25z" fill={c} opacity="0.85" />,
  curly: (c) => (
    <g fill={c}>
      {[
        [21, 22, 5],
        [26, 16.5, 5.5],
        [32, 14.5, 6],
        [38, 16.5, 5.5],
        [43, 22, 5],
      ].map(([cx, cy, r]) => (
        <circle key={cx} cx={cx} cy={cy} r={r} />
      ))}
    </g>
  ),
};

// One of the website's avatars, drawn as SVG from its recipe in presetAvatars.js.
export function PresetAvatar({ id, className, title }) {
  const a = getPresetAvatar(id);
  if (!a) return null;
  return (
    <svg viewBox="0 0 64 64" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
      {title && <title>{title}</title>}
      <rect width="64" height="64" fill={a.bg} />
      {HAIR_BACK[a.style]?.(a.hair)}
      {/* shoulders, neck, head */}
      <path d="M10 64c1.5-11 10.5-17 22-17s20.5 6 22 17z" fill={a.shirt} />
      <rect x="27.5" y="38" width="9" height="10" rx="4" fill={a.skin} />
      <ellipse cx="32" cy="29" rx="13" ry="14" fill={a.skin} />
      {HAIR_FRONT[a.style]?.(a.hair)}
      {/* face */}
      <circle cx="27" cy="30" r="1.6" fill="#1D1A18" />
      <circle cx="37" cy="30" r="1.6" fill="#1D1A18" />
      <path d="M28 35.5c2.4 2.2 5.6 2.2 8 0" stroke="#1D1A18" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      <circle cx="24" cy="34" r="2" fill="#E5737A" opacity="0.25" />
      <circle cx="40" cy="34" r="2" fill="#E5737A" opacity="0.25" />
      {a.glasses && (
        <g stroke="#1D1A18" strokeWidth="1.3" fill="none">
          <circle cx="27" cy="30" r="4.2" />
          <circle cx="37" cy="30" r="4.2" />
          <path d="M31.2 30h1.6" />
        </g>
      )}
    </svg>
  );
}

// The user's profile picture wherever it appears: an uploaded photo, a preset avatar, or their initials.
export function UserAvatar({ user, className }) {
  const avatar = user?.avatar;
  const [brokenUrl, setBrokenUrl] = useState(null); // a photo that failed to load falls back to initials
  const base = cn('relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary', className);

  if (avatar?.type === 'upload' && avatar.url !== brokenUrl) {
    return (
      <span className={base}>
        <img src={avatar.url} alt="" className="size-full object-cover" onError={() => setBrokenUrl(avatar.url)} />
      </span>
    );
  }
  if (avatar?.type === 'preset' && getPresetAvatar(avatar.id)) {
    return (
      <span className={base}>
        <PresetAvatar id={avatar.id} className="size-full" />
      </span>
    );
  }
  return (
    <span className={cn(base, 'font-display font-semibold text-primary')} aria-hidden="true">
      {initials(user?.name)}
    </span>
  );
}
