import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  // With strict mode on. With it off the first card is far shorter, but this one reaches past the
  // end of a phone's screen, so no card in sight is pushed down.
  return <PageSkeleton back={false} title blocks={["h-220"]} aside="h-69.5" />;
}
