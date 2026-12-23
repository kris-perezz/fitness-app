import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton back={false} button split blocks={["h-35", "h-64.5", "h-75", "h-70"]} />;
}
