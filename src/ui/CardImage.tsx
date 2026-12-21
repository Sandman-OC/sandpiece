import { useState } from 'react';

// Card pictures come from TCG Engines' links on other sites, and a few of
// those links are dead; a dead one shows an empty card-shaped frame rather
// than the browser's broken-image icon.
export function CardImage(props: { src: string; alt: string; width: number; height: number; lazy?: boolean }) {
  const [broken, setBroken] = useState<string | null>(null);
  if (broken === props.src) return <span className="card-image missing" role={props.alt ? 'img' : undefined} aria-label={props.alt || undefined} />;
  return (
    <img
      className="card-image"
      src={props.src}
      alt={props.alt}
      width={props.width}
      height={props.height}
      loading={props.lazy ? 'lazy' : undefined}
      onError={() => setBroken(props.src)}
    />
  );
}
