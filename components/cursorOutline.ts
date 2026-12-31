const BASE_SIZE = 28;
const HOVER_SIZE = 40;
const SAMPLES = 6;

// Sample only pixels that straddle an edge. A uniform coverage mask prevents
// the thin diagonals from breaking up when the display scale is fractional.
function coverEdges(mask: ImageData, cx: number, cy: number, half: number, weight: number, angle: number) {
  const { data, width } = mask;
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const inner = half - weight;
  const reach = Math.SQRT1_2;
  data.fill(0);
  for (let j = 0; j < width; j++) {
    const dy = j + 0.5 - cy;
    for (let i = 0; i < width; i++) {
      const dx = i + 0.5 - cx;
      const u = cs * dx + sn * dy, v = cs * dy - sn * dx;
      const distance = Math.max(Math.abs(u), Math.abs(v));
      if (distance > half + reach || distance < inner - reach) continue;
      const alpha = 4 * (j * width + i) + 3;
      if (distance <= half - reach && distance >= inner + reach) {
        data[alpha] = 255;
        continue;
      }
      let covered = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        const fy = (sy + 0.5) / SAMPLES - 0.5;
        const a = u + sn * fy, b = v + cs * fy;
        for (let sx = 0; sx < SAMPLES; sx++) {
          const fx = (sx + 0.5) / SAMPLES - 0.5;
          const r = Math.max(Math.abs(a + cs * fx), Math.abs(b - sn * fx));
          if (r >= inner && r < half) covered++;
        }
      }
      data[alpha] = Math.round(255 * covered / (SAMPLES * SAMPLES));
    }
  }
}

export function createOutlineRenderer(ctx: CanvasRenderingContext2D) {
  const canvas = ctx.canvas;
  let ratio = 0, lastProgress = -1, lastColor = "";
  let mask: ImageData | undefined;

  return (x: number, y: number, d: number, progress: number, angle: number, color: string) => {
    if (!mask || ratio !== d) {
      ratio = d;
      // Leave room for the full diagonal, plus one pixel on either side.
      const size = 2 * (Math.ceil(HOVER_SIZE * Math.SQRT1_2 * d) + 1);
      canvas.width = canvas.height = size;
      canvas.style.width = canvas.style.height = `${size / d}px`;
      mask = ctx.createImageData(size, size);
      lastProgress = -1;
    }

    const small = Math.round(BASE_SIZE * d) / 2, large = Math.round(HOVER_SIZE * d) / 2;
    const half = small + (large - small) * progress;
    // Snap each endpoint's left/top edge, even for odd physical pixel sizes.
    const center = (v: number) =>
      (Math.round(v * d - small) + small) * (1 - progress) + (Math.round(v * d - large) + large) * progress;
    const cx = center(x), cy = center(y);
    const left = Math.round(cx) - canvas.width / 2, top = Math.round(cy) - canvas.height / 2;
    canvas.style.transform = `translate3d(${left / d}px,${top / d}px,0)`;

    const aligned = progress === 0 || progress === 1;
    if (aligned && lastProgress === progress && color === lastColor) return;
    const weight = Math.max(1, Math.round(d));
    ctx.fillStyle = color;
    if (aligned) {
      const u = cx - left - half, v = cy - top - half, side = 2 * half;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillRect(u, v, side, weight);
      ctx.fillRect(u, v + side - weight, side, weight);
      ctx.fillRect(u, v + weight, weight, side - 2 * weight);
      ctx.fillRect(u + side - weight, v + weight, weight, side - 2 * weight);
    } else {
      coverEdges(mask, cx - left, cy - top, half, weight, angle);
      ctx.putImageData(mask, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
    }
    lastColor = color;
    lastProgress = progress;
  };
}
