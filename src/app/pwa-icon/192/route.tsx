import { ImageResponse } from "next/og";
import { DumbbellMark } from "@/lib/dumbbell-icon";

// The smaller installed-app icon. Without it a launcher shrinks the 512 px one itself.
export const dynamic = "force-static";
const SIZE = 192;

export function GET() {
  return new ImageResponse(<DumbbellMark size={SIZE} />, { width: SIZE, height: SIZE });
}
