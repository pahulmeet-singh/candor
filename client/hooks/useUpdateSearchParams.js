import { useCallback } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

// Next.js gives a read-only useSearchParams(). This hook returns a setter: `update` receives a copy of the current
// ?query to change, and the URL is replaced (no new history entry, no scroll jump), so filters kept in the URL
// survive a refresh and can be bookmarked or shared.
export function useUpdateSearchParams() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return useCallback(
    (update) => {
      const next = new URLSearchParams(searchParams.toString());
      update(next);
      const query = next.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams],
  );
}
