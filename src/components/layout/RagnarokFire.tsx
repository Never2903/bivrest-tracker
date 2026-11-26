import { useEffect, useRef } from 'react';

export const RAGNAROK_BURN_MS = 3800;

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function smooth(from: number, to: number, value: number) {
  const fraction = clamp((value - from) / (to - from));
  return fraction * fraction * (3 - 2 * fraction);
}

function hash(x: number, y: number) {
  const seed = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  return ((Math.imul(seed ^ (seed >>> 13), 1274126177) ^ (seed >>> 17)) >>> 0) / 4294967296;
}

function noise(x: number, y: number) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const sx = smooth(0, 1, x - ix);
  const sy = smooth(0, 1, y - iy);
  const top = (1 - sx) * hash(ix, iy) + sx * hash(ix + 1, iy);
  const bottom = (1 - sx) * hash(ix, iy + 1) + sx * hash(ix + 1, iy + 1);
  return (1 - sy) * top + sy * bottom;
}

const sparks = Array.from({ length: 95 }, (_, index) => {
  const x = hash(index, 18);
  return {
    x,
    start: 0.11 + (1 - x) * 0.28 + hash(index, 27) * 0.36,
    life: 0.13 + hash(index, 36) * 0.31,
    speed: 0.16 + hash(index, 41) * 0.48,
    drift: (hash(index, 52) - 0.61) * 0.27,
    size: 0.6 + hash(index, 63) * 1.9,
  };
});

function paintFire(image: ImageData, progress: number, time: number) {
  const { width, height, data } = image;
  const front = 1.1 - smooth(0.02, 0.43, progress) * 1.28;
  const fade = 1 - smooth(0.60, 0.96, progress);
  data.fill(0);

  for (let x = 0; x < width; x++) {
    const u = x / width;
    const ignition = smooth(front - 0.06, front + 0.08, u);
    if (ignition < 0.01) continue;
    const base = 0.92 - 0.14 * Math.sin(Math.PI * u) + 0.045 * Math.sin(u * 23 + time * 4);
    const heightScale = ignition * (0.34 + 0.46 * fade);
    const crest = 0.38 + noise(u * 12 + 11, time * 2.4) * 0.26;
    for (let y = Math.max(0, Math.floor((base - 0.85) * height)); y < Math.min(height, (base + 0.09) * height); y++) {
      const rise = base - y / height;
      const offset = (y * width + x) * 4;
      const flow = u * 12 + Math.sin(rise * 10 + u * 11 - time * 6) * (0.12 + rise * 1.13);
      const lift = rise * 8 - time * 5.2;
      const coarse = noise(flow, lift);
      const detail = noise(flow * 2.6 + 13, lift * 2.2);
      const plume = (crest + (coarse - 0.55) * 0.57 + (detail - 0.5) * 0.23) * heightScale;
      const edge = plume - rise;
      const ground = smooth(-0.085, 0.01, rise);
      const flame = smooth(-0.018, 0.095, edge) * (0.36 + coarse * 0.9) * ground * fade * ignition;

      if (flame < 0.035) {
        const smoke = smooth(0.11, 0.36, rise) * (1 - smooth(0.43, 0.85, rise));
        data[offset] = 45;
        data[offset + 1] = 31;
        data[offset + 2] = 28;
        data[offset + 3] = 173 * smoke * coarse * detail * ignition * (1 - smooth(0.78, 1, progress));
        continue;
      }

      const core = smooth(0.025, 0.39, edge * (0.37 + detail * 0.88));
      data[offset] = 239 + 16 * core;
      data[offset + 1] = 49 + 186 * core;
      data[offset + 2] = 12 + 115 * core * core;
      data[offset + 3] = 255 * flame;
    }
  }
}

function paintSparks(context: CanvasRenderingContext2D, width: number, height: number, progress: number) {
  context.globalCompositeOperation = 'lighter';
  context.lineCap = 'round';
  for (const spark of sparks) {
    const age = (progress - spark.start) / spark.life;
    if (age <= 0 || age >= 1) continue;
    const x = width * (spark.x + spark.drift * age + 0.013 * Math.sin(age * 5 + spark.x * 36));
    const y = height * (0.85 - spark.speed * age - 0.14 * Math.sin(Math.PI * spark.x));
    const length = height * spark.speed * (0.025 + 0.026 * age);
    context.globalAlpha = smooth(0, 0.13, age) * (1 - smooth(0.61, 1, age)) * 0.75;
    context.lineWidth = spark.size;
    context.strokeStyle = spark.size > 1.5 ? '#ffb65c' : '#f67529';
    context.beginPath();
    context.moveTo(x, y);
    context.lineTo(x - length * spark.drift * 2, y + length);
    context.stroke();
  }
  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';
}

export function RagnarokFire() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    const buffer = document.createElement('canvas');
    const bufferContext = buffer.getContext('2d');
    if (!canvas || !context || !bufferContext) return;

    let image: ImageData;
    const resize = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      const ratio = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      buffer.width = Math.min(176, width);
      buffer.height = Math.min(136, Math.max(72, Math.round(height / width * buffer.width)));
      image = bufferContext.createImageData(buffer.width, buffer.height);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const start = performance.now();
    let lastFrame = -Infinity;
    let frame: number;
    const draw = (now: number) => {
      const elapsed = now - start;
      if (elapsed >= RAGNAROK_BURN_MS) return;
      if (now - lastFrame >= 30) {
        lastFrame = now;
        const progress = elapsed / RAGNAROK_BURN_MS;
        paintFire(image, progress, elapsed / 1000);
        bufferContext.putImageData(image, 0, 0);
        const { width, height } = canvas;
        context.clearRect(0, 0, width, height);
        context.drawImage(buffer, 0, 0, width, height);
        paintSparks(context, width, height, progress);
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas className="ragnarok-fire" aria-hidden="true" ref={ref} />;
}
