import { act, createContext, forwardRef, lazy, Suspense, useContext, useSyncExternalStore } from 'react';

// ─────────────────────────────────────────────────────────────────────────────
// A small in-memory stand-in for the Next.js router, used only by the tests.
//
// Vitest renders components in jsdom, where the real Next.js router is not running. setup.js swaps
// next/navigation, next/link and next/dynamic for the versions below, and <AppRoutes> (test/AppRoutes.js)
// picks the page for the current URL from the REAL app/ folder, so a test still opens the actual app at any
// URL and can follow links, redirects and router.push() calls.
// ─────────────────────────────────────────────────────────────────────────────

let current = null;

function parse(href) {
  const url = new URL(href, 'http://localhost');
  return { pathname: url.pathname, search: url.search, hash: url.hash, searchParams: url.searchParams };
}

export function createMemoryRouter(initialPath) {
  const listeners = new Set();
  const entries = [parse(initialPath)];
  let index = 0;
  const notify = () => listeners.forEach((listener) => listener());
  const go = (href, replace) => {
    const location = parse(href);
    if (replace) entries[index] = location;
    else {
      entries.splice(index + 1);
      entries.push(location);
      index += 1;
    }
    notify();
  };
  const router = {
    get state() {
      return { location: entries[index] };
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    push: (href) => go(href, false),
    replace: (href) => go(href, true),
    back() {
      if (index > 0) index -= 1;
      notify();
    },
    forward() {
      if (index < entries.length - 1) index += 1;
      notify();
    },
    refresh() {},
    prefetch() {},
    // For tests: navigate from outside React, wrapped in act() so the re-render finishes first.
    navigate: (href) => act(async () => go(href, false)),
  };
  current = router;
  return router;
}

export function useLocation() {
  return useSyncExternalStore(current.subscribe, () => current.state.location);
}

// ── next/navigation ──────────────────────────────────────────────────────────
export function useRouter() {
  return current;
}
export function usePathname() {
  return useLocation().pathname;
}
export function useSearchParams() {
  return useLocation().searchParams;
}
export const ParamsContext = createContext({});
export function useParams() {
  return useContext(ParamsContext);
}
export function redirect(href) {
  current.replace(href);
}
export function notFound() {
  throw new Error('notFound() called');
}

// ── next/link ────────────────────────────────────────────────────────────────
export const Link = forwardRef(function Link({ href, replace, scroll: _scroll, prefetch: _prefetch, onClick, children, ...rest }, ref) {
  const handleClick = (event) => {
    onClick?.(event);
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target === '_blank') return;
    event.preventDefault();
    if (replace) current.replace(href);
    else current.push(href);
  };
  return (
    <a ref={ref} href={href} {...rest} onClick={handleClick}>
      {children}
    </a>
  );
});

// ── next/dynamic ─────────────────────────────────────────────────────────────
export function dynamic(loader, { loading: Loading } = {}) {
  const Lazy = lazy(async () => {
    const loaded = await loader();
    return { default: loaded.default ?? loaded };
  });
  return function DynamicComponent(props) {
    return (
      <Suspense fallback={Loading ? <Loading /> : null}>
        <Lazy {...props} />
      </Suspense>
    );
  };
}
