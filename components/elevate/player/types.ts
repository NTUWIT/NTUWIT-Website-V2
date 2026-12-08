import type { Pack } from "@/lib/elevate/pack-schema";

/** Resources are safe to send whole: no keys in them. */
export type PublicResource = Pack["resources"][number];
