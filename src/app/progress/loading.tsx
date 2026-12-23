import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton back={false} button split blocks={[140, 258, 300, 280]} />;
}
