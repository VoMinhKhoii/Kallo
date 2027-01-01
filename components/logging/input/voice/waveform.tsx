import { useEffect, useRef } from 'react';

function draw(canvas: HTMLCanvasElement, levels: number[]) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const scale = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (
    canvas.width !== Math.round(width * scale) ||
    canvas.height !== Math.round(height * scale)
  ) {
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
  }
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, width, height);
  context.lineWidth = 2.5;
  context.lineCap = 'round';
  context.strokeStyle = getComputedStyle(canvas).color;
  for (let i = 0, x = width - 2; x > 0; i++, x -= 5) {
    const level = levels[levels.length - i - 1];
    const bar = ((level ?? 0) * (height - 3)) / 2;
    context.globalAlpha =
      level === undefined ? 0.18 : Math.min(1, 0.3 + x / 42);
    context.beginPath();
    context.moveTo(x, height / 2 - bar);
    context.lineTo(x, height / 2 + bar + 0.01);
    context.stroke();
  }
}

export function voiceMeter() {
  let peak = 0.12;
  return (samples: Float32Array) => {
    let energy = 0;
    for (const sample of samples) energy += sample * sample;
    const rms = Math.max(0, Math.sqrt(energy / samples.length) - 0.002);
    peak = Math.max(0.055, peak * 0.98, rms);
    return rms / peak;
  };
}

export function Waveform({ stream }: { stream: MediaStream | null }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || !stream || typeof AudioContext === 'undefined') return;
    const levels: number[] = [];
    const measureLevel = voiceMeter();
    let audio: AudioContext | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    const release = () => {
      clearInterval(timer);
      void audio?.close().catch(() => {});
    };
    try {
      audio = new AudioContext();
      const meter = audio.createAnalyser();
      meter.fftSize = 2048;
      audio.createMediaStreamSource(stream).connect(meter);
      if (audio.state === 'suspended') void audio.resume().catch(() => {});
      const samples = new Float32Array(meter.fftSize);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      draw(canvas, levels);
      timer = setInterval(
        () => {
          meter.getFloatTimeDomainData(samples);
          levels.push(measureLevel(samples));
          if (levels.length > 320) levels.shift();
          draw(canvas, levels);
        },
        reduced.matches ? 250 : 65
      );
    } catch {
      release();
      return;
    }
    return release;
  }, [stream]);
  return (
    <canvas aria-hidden ref={ref} className="h-7 w-0 flex-1 text-kallo-text" />
  );
}
