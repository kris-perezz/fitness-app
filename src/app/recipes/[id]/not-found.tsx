import { GONE, Missing } from "@/components/missing";

export default function NotFound() {
  return <Missing what="Recipe" why={GONE} href="/recipes" to="Recipes" />;
}
