// Shown inside the shell while a page's code is first downloaded: a thin bar across the top.
export default function Loading() {
  return <div role="progressbar" aria-label="Loading page" className="fixed inset-x-0 top-0 z-50 h-0.5 animate-pulse bg-primary" />;
}
