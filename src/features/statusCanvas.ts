import { statusFontStyle } from './statusStyle';
export type Mark = {
  kind: 'line' | 'label' | 'photo';
  points: number[][];
  size: number;
  color: string;
  text?: string;
  face?: string;
  box?: boolean;
  align?: CanvasTextAlign;
  image?: HTMLImageElement;
};
export type Rect = { x: number; y: number; w: number; h: number };
export const full: Rect = { x: 0, y: 0, w: 1, h: 1 };
export function resizeRect(rect: Rect, dx: number, dy: number, corner: string) {
  const clamp = (a: number, min: number, max: number) => Math.max(min, Math.min(max, a));
  const { x, y, w, h } = rect;
  if (!corner) return { ...rect, x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h) };
  const left = corner.includes('l') ? clamp(x + dx, 0, x + w - 0.12) : x,
    top = corner.includes('t') ? clamp(y + dy, 0, y + h - 0.12) : y;
  return {
    x: left,
    y: top,
    w: (corner.includes('r') ? clamp(x + w + dx, x + 0.12, 1) : x + w) - left,
    h: (corner.includes('b') ? clamp(y + h + dy, y + 0.12, 1) : y + h) - top,
  };
}
export function paint(canvas: HTMLCanvasElement, source: HTMLImageElement, marks: Mark[], filter: string) {
  const ctx = canvas.getContext('2d')!,
    scale = Math.min(1, 1920 / Math.max(source.naturalWidth, source.naturalHeight));
  canvas.width = Math.max(1, Math.round(source.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(source.naturalHeight * scale));
  const { width: w, height: h } = canvas;
  ctx.filter = filter;
  ctx.drawImage(source, 0, 0, w, h);
  ctx.filter = 'none';
  for (const mark of marks) {
    const [x, y] = mark.points[0],
      px = x * w,
      py = y * h,
      size = mark.size * Math.min(w, h);
    ctx.fillStyle = ctx.strokeStyle = mark.color;
    if (mark.kind === 'line') {
      ctx.lineJoin = ctx.lineCap = 'round';
      ctx.lineWidth = size;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + 0.01, py);
      for (const [a, b] of mark.points) ctx.lineTo(a * w, b * h);
      ctx.stroke();
    } else if (mark.image) {
      const height = (size * mark.image.naturalHeight) / mark.image.naturalWidth;
      ctx.drawImage(mark.image, px - size / 2, py - height / 2, size, height);
    } else {
      const style = statusFontStyle(mark.face);
      ctx.font = [
        style.fontStyle || 'normal',
        style.fontWeight || 400,
        size + 'px',
        style.fontFamily || 'sans-serif',
      ].join(' ');
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const lines = (mark.text || '').split('\n'),
        max = Math.min(...[w * 0.94, Math.max(...lines.map((t) => ctx.measureText(t).width))]);
      lines.forEach((line, i) => {
        const mid = py + (i - (lines.length - 1) / 2) * size * 1.18,
          width = Math.min(w * 0.94, ctx.measureText(line).width);
        const cx = px + ((mark.align === 'left' ? -1 : mark.align === 'right' ? 1 : 0) * (max - width)) / 2;
        if (mark.box) {
          ctx.fillStyle = '#000b';
          ctx.fillRect(cx - width / 2 - size * 0.1, mid - size * 0.57, width + size * 0.2, size * 1.14);
        }
        ctx.fillStyle = mark.color;
        ctx.fillText(line, cx, mid, w * 0.94);
      });
    }
  }
}
export async function renderPhoto(canvas: HTMLCanvasElement, rect = full, turn = false) {
  const out = document.createElement('canvas'),
    w = canvas.width * rect.w,
    h = canvas.height * rect.h;
  out.width = Math.max(1, Math.round(turn ? h : w));
  out.height = Math.max(1, Math.round(turn ? w : h));
  const ctx = out.getContext('2d')!;
  if (turn) {
    ctx.translate(out.width, 0);
    ctx.rotate(Math.PI / 2);
  }
  ctx.drawImage(canvas, rect.x * canvas.width, rect.y * canvas.height, w, h, 0, 0, w, h);
  return new Promise<File>((resolve, reject) =>
    out.toBlob(
      (blob) => (blob ? resolve(new File([blob], 'estado.png', { type: 'image/png' })) : reject(Error())),
      'image/png',
    ),
  );
}
export async function soundtrack(canvas: HTMLCanvasElement, track: File, signal: AbortSignal) {
  if (!window.MediaRecorder || !canvas.captureStream) throw Error();
  const ctx = new AudioContext(),
    url = URL.createObjectURL(track),
    audio = new Audio(url),
    stream = canvas.captureStream(6);
  let interval = 0;
  try {
    await ctx.resume();
    const dest = ctx.createMediaStreamDestination();
    ctx.createMediaElementSource(audio).connect(dest);
    stream.addTrack(dest.stream.getAudioTracks()[0]);
    const recorder = new MediaRecorder(stream),
      chunks: Blob[] = [];
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    const result = new Promise<File>((resolve, reject) => {
      const timer = setTimeout(() => stop(), 15000);
      function stop() {
        if (recorder.state !== 'inactive') recorder.stop();
        clearTimeout(timer);
      }
      recorder.onstop = () => {
        clearTimeout(timer);
        if (!chunks.length || signal.aborted) return reject(Error());
        const type = recorder.mimeType.split(';')[0];
        resolve(new File(chunks, type === 'video/mp4' ? 'estado.mp4' : 'estado.webm', { type }));
      };
      recorder.onerror = () => {
        stop();
        reject(Error());
      };
      signal.onabort = stop;
      audio.onended = stop;
      recorder.start();
      interval = window.setInterval(() => canvas.getContext('2d')!.drawImage(canvas, 0, 0), 160);
      audio.play().catch(() => {
        stop();
        reject(Error());
      });
    });
    return await result;
  } finally {
    clearInterval(interval);
    audio.pause();
    URL.revokeObjectURL(url);
    stream.getTracks().forEach((t) => t.stop());
    void ctx.close();
  }
}
