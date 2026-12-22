/** A paper print of a picture that the studio has taken, pinned beside the words. */
export function Pinned({ still, alt, width, height }: { still: string; alt: string; width: number; height: number }) {
  return <img className="pinned" src={`/stage/${still}.webp`} alt={alt} width={width} height={height} loading="lazy" decoding="async" />;
}
