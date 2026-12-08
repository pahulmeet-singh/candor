'use client';

import { useInView } from '@/hooks/useInView';
import { cn } from '@/lib/cn';

// Fades and lifts its content into place the first time it scrolls into view. `delay` (ms) staggers a list.
// People who ask their system for reduced motion see the content straight away, with no movement.
export function Reveal({ as: Tag = 'div', delay = 0, className, children, ...props }) {
  const [ref, inView] = useInView();
  return (
    <Tag
      ref={ref}
      style={{ transitionDelay: inView ? `${delay}ms` : '0ms' }}
      className={cn(
        'transition-[opacity,transform] duration-700 ease-out motion-reduce:translate-y-0 motion-reduce:opacity-100 motion-reduce:transition-none',
        inView ? 'translate-y-0 opacity-100' : 'translate-y-6 opacity-0',
        className,
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}
