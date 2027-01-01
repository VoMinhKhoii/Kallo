import { VOICE_SAMPLE_RATE, VOICE_SECONDS } from '@/lib/api/contracts/meals';
import {
  VoiceError,
  withVoiceDeadline,
} from '@/lib/domain/privacy/voice-client';

export function encodePcm(audio: AudioBuffer): string {
  const frames = Math.min(audio.length, VOICE_SAMPLE_RATE * VOICE_SECONDS);
  if (
    audio.sampleRate !== VOICE_SAMPLE_RATE ||
    frames < VOICE_SAMPLE_RATE / 2
  ) {
    throw new VoiceError('noSpeech');
  }
  const samples = new Float32Array(frames);
  for (let channel = 0; channel < audio.numberOfChannels; channel++) {
    const data = audio.getChannelData(channel);
    for (let i = 0; i < frames; i++)
      samples[i] += data[i] / audio.numberOfChannels;
  }
  const pcm = new Uint8Array(frames * 2);
  const view = new DataView(pcm.buffer);
  for (let i = 0; i < frames; i++) {
    view.setInt16(
      i * 2,
      Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768))),
      true
    );
  }
  let binary = '';
  for (let i = 0; i < pcm.length; i += 8192) {
    binary += String.fromCharCode(...pcm.subarray(i, i + 8192));
  }
  return btoa(binary);
}

async function decode(chunks: Blob[], type: string, signal: AbortSignal) {
  const blob = new Blob(chunks, { type });
  if (!blob.size || blob.size > 4 * 1024 * 1024)
    throw new VoiceError('recording');
  signal.throwIfAborted();
  const context = new OfflineAudioContext(1, 1, VOICE_SAMPLE_RATE);
  const decoded = await context.decodeAudioData(await blob.arrayBuffer());
  signal.throwIfAborted();
  return encodePcm(decoded);
}

function readRecording(
  recorder: MediaRecorder,
  chunks: Blob[],
  deadline: AbortSignal
) {
  let interrupt: () => void;
  const result = new Promise<string>((resolve, reject) => {
    interrupt = () => reject(new VoiceError('recording'));
    deadline.addEventListener('abort', interrupt, { once: true });
    recorder.onerror = interrupt;
    recorder.onstop = () => {
      decode(chunks, recorder.mimeType, deadline).then(resolve, reject);
    };
    recorder.stop();
  });
  return result.finally(() => {
    deadline.removeEventListener('abort', interrupt);
    recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
    chunks.length = 0;
  });
}

export async function startRecording(
  signal: AbortSignal,
  onFinish: (audio: Promise<string>) => void,
  onLive?: (stream: MediaStream) => void
) {
  if (
    !navigator.mediaDevices?.getUserMedia ||
    typeof MediaRecorder === 'undefined' ||
    typeof OfflineAudioContext === 'undefined'
  )
    throw new VoiceError('unsupported');
  signal.throwIfAborted();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true },
    video: false,
  });
  const release = () =>
    stream.getTracks().forEach((track) => {
      track.onended = null;
      track.stop();
    });
  try {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    let stopped = false;
    const finish = (interrupted = false) => {
      if (stopped) return;
      stopped = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      try {
        if (!signal.aborted && !interrupted && recorder.state !== 'inactive') {
          onFinish(
            withVoiceDeadline(signal, 8000, (deadline) =>
              readRecording(recorder, chunks, deadline)
            )
          );
          return;
        }
        recorder.ondataavailable = recorder.onstop = recorder.onerror = null;
        chunks.length = 0;
        if (!signal.aborted)
          onFinish(Promise.reject(new VoiceError('recording')));
        if (recorder.state !== 'inactive') recorder.stop();
      } finally {
        release();
      }
    };
    const cancel = () => finish(true);
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = recorder.onstop = cancel;
    stream.getAudioTracks().forEach((track) => {
      track.onended = cancel;
    });
    recorder.start();
    onLive?.(stream);
    signal.addEventListener('abort', cancel, { once: true });
    const timer = setTimeout(finish, VOICE_SECONDS * 1000);
    return () => finish();
  } catch (error) {
    release();
    throw error;
  }
}
