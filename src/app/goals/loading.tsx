import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton back={false} blocks={[530, 50, 50]} />;
}
