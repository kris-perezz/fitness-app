import { Lock } from "lucide-react";

import { Badge } from "@/components/ui/badge";

/** For a form that makes something only its maker can read, which the database's read policies decide. */
export function PrivateBadge() {
  return (
    <Badge variant="outline">
      <Lock aria-hidden /> Private
    </Badge>
  );
}
