export const art = {
  root: `${import.meta.env.BASE_URL}crown/root.webp`,
  ring: `${import.meta.env.BASE_URL}crown/ring.webp`,
  star: `${import.meta.env.BASE_URL}crown/star.webp`,
  weave: `${import.meta.env.BASE_URL}crown/interlace.webp`,
  leaves: `${import.meta.env.BASE_URL}crown/leaves.webp`,
  lotus: `${import.meta.env.BASE_URL}crown/lotus.webp`,
  mountain: `${import.meta.env.BASE_URL}crown/mountain.webp`,
  mjolnir: `${import.meta.env.BASE_URL}crown/mjolnir.webp`,
};

export function Star({ className = '' }: { className?: string }) {
  return <img className={`crown-star ${className}`} src={art.star} alt="" draggable={false} decoding="async" />;
}
