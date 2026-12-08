import { ParamsContext, useLocation } from '@/test/nextRouter';

// The page for the current URL, read from the real app/ folder: every page.js, its route groups and the
// layout.js files above it (the root layout is skipped because it renders <html>). Kept apart from
// nextRouter.js because the app's own files import next/navigation.
const files = import.meta.glob('../app/**/{page,layout,not-found}.js', { eager: true });
const dirOf = (key) => key.slice('../app/'.length).split('/').slice(0, -1);

const layouts = new Map();
const pages = [];
for (const [key, module] of Object.entries(files)) {
  const dir = dirOf(key);
  if (key.endsWith('/layout.js') && dir.length > 0) layouts.set(dir.join('/'), module.default);
  if (key.endsWith('/page.js')) {
    const segments = dir.filter((segment) => !segment.startsWith('('));
    const chain = [];
    for (let i = 1; i <= dir.length; i += 1) chain.push(dir.slice(0, i).join('/'));
    pages.push({ segments, chain, Page: module.default, specificity: segments.filter((s) => !s.startsWith('[')).length });
  }
}
pages.sort((a, b) => b.specificity - a.specificity);
const NotFound = files['../app/not-found.js'].default;

function match(pathname) {
  const parts = pathname.split('/').filter(Boolean);
  for (const page of pages) {
    if (page.segments.length !== parts.length) continue;
    const params = {};
    const ok = page.segments.every((segment, i) => {
      if (segment.startsWith('[')) {
        params[segment.slice(1, -1)] = decodeURIComponent(parts[i]);
        return true;
      }
      return segment === parts[i];
    });
    if (ok) return { page, params };
  }
  return null;
}

// Renders the page for the current URL inside every layout above it, like Next.js does.
export function AppRoutes() {
  const { pathname } = useLocation();
  const found = match(pathname);
  if (!found) return <NotFound />;
  let element = <found.page.Page />;
  for (const dir of [...found.page.chain].reverse()) {
    const Layout = layouts.get(dir);
    if (Layout) element = <Layout>{element}</Layout>;
  }
  return <ParamsContext.Provider value={found.params}>{element}</ParamsContext.Provider>;
}
