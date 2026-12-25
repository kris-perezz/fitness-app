import { GONE, Missing } from "@/components/missing";

export default function NotFound() {
  return <Missing what="Session" why={GONE} href="/train" to="Train" />;
}
