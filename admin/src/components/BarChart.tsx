/** Minimal SVG bar chart (no deps) for the overview donations trend. */
export function BarChart({ data, height = 120 }: { data: number[]; height?: number }) {
  const max = Math.max(...data, 1);
  const w = 100;
  const gap = 1.4;
  const bw = (w - gap * (data.length - 1)) / data.length;
  return (
    <svg viewBox={`0 0 ${w} 40`} preserveAspectRatio="none" style={{ width: "100%", height }} role="img" aria-label="Donations trend">
      {data.map((v, i) => {
        const h = Math.max(1.5, (v / max) * 38);
        const x = i * (bw + gap);
        const last = i === data.length - 1;
        return (
          <rect
            key={i}
            x={x}
            y={40 - h}
            width={bw}
            height={h}
            rx={0.6}
            fill={last ? "hsl(var(--primary))" : "hsl(var(--foreground) / 0.18)"}
          />
        );
      })}
    </svg>
  );
}
