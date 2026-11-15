import type { CSSProperties } from "react";

import { SPRITES, type SpriteDef, type SpriteId } from "./sprites";

/**
 * A sprite at an integer scale of its reserved canvas. Until its PNG exists it
 * is a labelled, bordered square of exactly the same box. Decorative unless
 * given a `label`.
 */
export function Sprite({
  id,
  scale = 1,
  label,
  className,
  style,
}: {
  id: SpriteId;
  scale?: 1 | 2 | 4;
  label?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const def: SpriteDef = SPRITES[id];
  const box: CSSProperties = { width: def.w * scale, height: def.h * scale, imageRendering: "pixelated", ...style };
  const a11y = label ? { role: "img", "aria-label": label } : { "aria-hidden": true };

  if (def.src) {
    // eslint-disable-next-line @next/next/no-img-element -- pixel art at integer scale; next/image would resample it
    return <img src={def.src} alt={label ?? ""} width={box.width as number} height={box.height as number} className={className} style={box} aria-hidden={label ? undefined : true} />;
  }
  return (
    <div
      {...a11y}
      className={`pa-placeholder ${className ?? ""}`}
      style={box}
      data-sprite={id}
    >
      {def.w * scale >= 32 ? <span>{id}</span> : null}
    </div>
  );
}
