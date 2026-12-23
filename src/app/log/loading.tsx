import { PageSkeleton } from "@/components/page-skeleton";

// Present so the route can be prefetched: Next skips prefetching a dynamic
// route that has no loading boundary, and every tab links here.
export default function Loading() {
  return <PageSkeleton blocks={["h-11", "h-71.75", "h-37", "h-37", "h-22.5", "h-22.5"]} />;
}
