import { GONE, Missing } from "@/components/missing";

export default function NotFound() {
  return <Missing what="Exercise" why={GONE} href="/train" to="Train" />;
}
