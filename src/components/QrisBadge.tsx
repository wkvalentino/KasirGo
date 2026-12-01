export function QrisQrGraphic({ size = 48 }: { size?: number }) {
  // Deterministic crisp QR-like vector matrix for QRIS payment display
  const cells = [
    1,1,1,1,1,1,1,0,1,0,1,1,1,1,1,1,1,
    1,0,0,0,0,0,1,0,0,1,1,0,0,0,0,0,1,
    1,0,1,1,1,0,1,0,1,0,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,1,1,1,0,1,1,1,0,1,
    1,0,1,1,1,0,1,0,0,1,1,0,1,1,1,0,1,
    1,0,0,0,0,0,1,0,1,0,1,0,0,0,0,0,1,
    1,1,1,1,1,1,1,0,1,0,1,1,1,1,1,1,1,
    0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,
    1,0,1,1,0,1,1,1,0,1,1,0,1,0,1,1,0,
    0,1,0,1,1,0,0,1,1,0,0,1,0,1,1,0,1,
    1,1,1,0,1,1,1,0,1,0,1,1,1,0,1,0,1,
    0,0,0,0,0,0,0,0,1,1,0,1,0,1,0,1,0,
    1,1,1,1,1,1,1,0,0,1,1,0,1,1,1,0,1,
    1,0,0,0,0,0,1,0,1,0,1,1,0,0,1,1,0,
    1,0,1,1,1,0,1,0,1,1,0,0,1,1,0,1,1,
    1,0,0,0,0,0,1,0,0,1,1,0,1,0,1,0,0,
    1,1,1,1,1,1,1,0,1,0,1,1,0,1,1,1,1,
  ];
  const grid = 17;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${grid} ${grid}`}
      aria-label="Kode QR QRIS"
      className="text-light-on-surface shrink-0"
    >
      <rect width={grid} height={grid} fill="#FFFFFF" />
      {cells.map((filled, idx) => {
        if (!filled) return null;
        const x = idx % grid;
        const y = Math.floor(idx / grid);
        return <rect key={idx} x={x} y={y} width={1} height={1} fill="currentColor" />;
      })}
    </svg>
  );
}
