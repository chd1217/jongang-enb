const TAU = Math.PI * 2;
const GREEN = [108, 196, 79];
const clamp = (x: number) => Math.max(0, Math.min(1, x));

function fade(x: number) {
  const t = clamp(x);
  return t * t * (3 - 2 * t);
}

function envelope(ms: number, start: number, peak: number, end: number) {
  return ms <= peak
    ? fade((ms - start) / (peak - start))
    : 1 - fade((ms - peak) / (end - peak));
}

// Both curves end with a horizontal tangent (y2 = 1).
function ease(x: number, x1: number, y1: number, x2: number) {
  if (x <= 0 || x >= 1) return clamp(x);
  const curve = (a: number, b: number, t: number) =>
    3 * t * (1 - t) * ((1 - t) * a + t * b) + t * t * t;
  let lo = 0, hi = 1;
  for (let i = 0; i < 16; i++) {
    const mid = (lo + hi) / 2;
    if (curve(x1, x2, mid) < x) lo = mid;
    else hi = mid;
  }
  return curve(y1, 1, (lo + hi) / 2);
}

function tween(from: number[], to: number[], weight: number) {
  const rgb = from.map((v, i) => Math.round(v + (to[i] - v) * weight));
  return `rgb(${rgb.join(",")})`;
}

function drawLight(c: CanvasRenderingContext2D, bearing: number, rim: number, glow: number) {
  const dx = Math.cos(bearing), dy = Math.sin(bearing);
  const channels = [65 + 17 * glow, 70 + 47 * glow, 67 + 12 * glow];
  const edge = `rgb(${channels.map(Math.round).join(",")})`;
  if (rim <= 0 && glow <= 0) return edge;

  c.save();
  c.beginPath();
  c.arc(0, 0, 71.5, 0, TAU);
  c.clip();
  if (rim > 0) {
    const entry = c.createRadialGradient(dx * 73, dy * 73, 0, dx * 73, dy * 73, 59);
    entry.addColorStop(0, "rgba(135,216,108,.135)");
    entry.addColorStop(0.42, "rgba(102,195,80,.061)");
    entry.addColorStop(1, "rgba(102,195,80,0)");
    c.globalAlpha = clamp(rim);
    c.fillStyle = entry;
    c.fillRect(-72, -72, 144, 144);
  }
  if (glow > 0) {
    const body = c.createRadialGradient(0, 12, 0, 0, 10, 80);
    body.addColorStop(0, "rgba(119,206,95,.115)");
    body.addColorStop(0.57, "rgba(95,179,76,.08)");
    body.addColorStop(1, "rgba(76,152,53,.018)");
    c.globalAlpha = clamp(glow);
    c.fillStyle = body;
    c.fillRect(-72, -72, 144, 144);

    c.translate(0, 17);
    c.scale(1, 0.36);
    const under = c.createRadialGradient(0, 0, 0, 0, 0, 63);
    under.addColorStop(0, "rgba(137,219,110,.070)");
    under.addColorStop(1, "rgba(137,219,110,0)");
    c.fillStyle = under;
    c.fillRect(-64, -64, 128, 128);
  }
  c.restore();

  if (rim <= 0) return edge;
  const stroke = c.createRadialGradient(dx * 72, dy * 72, 0, dx * 72, dy * 72, 70);
  stroke.addColorStop(0, tween(channels, [129, 188, 110], rim));
  stroke.addColorStop(0.46, tween(channels, [99, 141, 91], rim));
  stroke.addColorStop(1, edge);
  return stroke;
}

export function drawOrbit(
  c: CanvasRenderingContext2D, width: number, height: number, density: number,
  ms: number, amount: number, names: readonly string[], shellMs = ms,
) {
  const delta = TAU / names.length;
  const step = Math.floor(ms / 1600);
  const active = step % names.length;
  const previous = (active + names.length - 1) % names.length;
  const t = ms - step * 1600;
  const progress = ease(t / 750, 0.24, 0.75, 0.26);
  const select = ease(t / 520, 0.23, 0.71, 0.32);
  const size = Math.min(width / 515, height / 414);

  c.save();
  c.setTransform(density, 0, 0, density, 0, 0);
  c.clearRect(0, 0, width + 1, height + 1);
  c.translate(width / 2, height / 2 + size * 9);
  c.scale(size, size);
  c.lineCap = "butt";
  c.textBaseline = "middle";

  function arc(r: number, color: string | CanvasGradient, stroke = 1, begin = 0, end = TAU) {
    c.beginPath();
    c.arc(0, 0, r, begin, end);
    c.strokeStyle = color;
    c.lineWidth = stroke;
    c.stroke();
  }

  // Equal tangent strokes avoid a dash seam and keep the centre fixed.
  const pitch = TAU / 105, turn = (shellMs % 40000) * TAU / 40000 + 1 / 168;
  c.beginPath();
  for (let j = 0; j < 105; j++) {
    const angle = j * pitch + turn;
    const x = Math.cos(angle), y = Math.sin(angle);
    c.moveTo(168 * x + y, 168 * y - x);
    c.lineTo(168 * x - y, 168 * y + x);
  }
  c.strokeStyle = "#1f7fd6";
  c.lineWidth = Math.max(1.15 / size, 1.55);
  c.stroke();
  arc(152, "#282c2d", Math.max(0.8 / size, 1));
  c.setLineDash([4, TAU * 128 / 80 - 4]);
  arc(128, "#515659", Math.max(0.82 / size, 1));
  c.setLineDash([]);

  // Wrap only after interpolating, including the last-to-first handoff.
  const phase = (active + names.length - 1 + progress) % names.length;
  c.save();
  c.rotate(delta * phase - Math.PI / 2);
  arc(128, "#6cc44f", Math.max(1.55 / size, 2.25), 7 / 128, delta - 7 / 128);
  c.restore();

  const labelX = width < 380 ? 170 : 176;
  const fontSize = Math.max(11 / size, 13.4);
  c.font = `700 ${fontSize}px "Noto Sans KR","Malgun Gothic","Apple SD Gothic Neo",sans-serif`;
  if ("letterSpacing" in c) c.letterSpacing = "-.28px";
  for (let i = 0; i < names.length; i++) {
    const angle = i * delta - Math.PI / 2;
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const x = 128 * ux, y = 128 * uy;
    const intensity = i === active ? select : i === previous ? 1 - select : 0;
    c.beginPath();
    c.moveTo(72 * ux, 72 * uy);
    c.lineTo(x, y);
    c.lineWidth = Math.max(0.84 / size, 1);
    c.strokeStyle = tween([43, 43, 43], GREEN, intensity);
    c.stroke();
    c.fillStyle = tween([0, 0, 0], GREEN, intensity);
    c.fillRect(x - 7, y - 7, 14, 14);
    c.strokeStyle = tween([94, 94, 94], GREEN, intensity);
    c.lineWidth = 1.5;
    c.strokeRect(x - 7, y - 7, 14, 14);

    const side = i === 1 || i === 4, sign = Math.sign(ux);
    const tx = i === 0 ? 0 : sign * (side ? labelX : 122);
    const ty = i === 0 ? -187 : side ? -54 : 158;
    c.textAlign = side ? (sign < 0 ? "right" : "left") : "center";
    c.fillStyle = tween([166, 166, 166], [255, 255, 255], intensity);
    c.fillText(names[i], tx, ty, side ? width / (2 * size) - labelX - 14 : 165);
  }

  // Keep the number white. Time the rim, background and label to the same sweep.
  const rim = amount * envelope(t, 210, 520, 1080);
  const glow = amount * envelope(t, 310, 680, 1460);
  const label = amount * envelope(t, 430, 750, 1360);
  const edge = drawLight(c, delta * active - Math.PI / 2, rim, glow);
  arc(72, edge, Math.max(0.9 / size, 1));
  c.textAlign = "center";
  c.fillStyle = "#fff";
  c.font = "bold 36px Arial,sans-serif";
  if ("letterSpacing" in c) c.letterSpacing = "-1.4px";
  c.fillText("100%", 0, -12);
  c.font = `bold ${Math.max(10.9, 7.45 / size)}px Arial,sans-serif`;
  if ("letterSpacing" in c) c.letterSpacing = "1.32px";
  c.fillStyle = tween([160, 164, 163], [183, 232, 169], label);
  c.fillText("ALLBARO SYNC", 0, 17, 109);
  c.restore();
}
