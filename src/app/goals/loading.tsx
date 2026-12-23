import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton back={false} blocks={["h-132.5", "h-12.5", "h-12.5"]} />;
}
