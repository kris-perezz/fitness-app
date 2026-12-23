import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton back={false} button split blocks={["h-87.75", "h-142"]} />;
}
