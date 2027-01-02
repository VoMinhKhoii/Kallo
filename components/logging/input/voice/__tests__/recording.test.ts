import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { VOICE_BYTES, VOICE_SAMPLE_RATE } from '@/lib/api/contracts/meals';
import { encodePcm, startRecording } from '../recording';

function buffer(length: number, channels: number[][] = [[-2, 2, 0.125]]) {
  return {
    length,
    sampleRate: VOICE_SAMPLE_RATE,
    numberOfChannels: channels.length,
    getChannelData: (index: number) => {
      const samples = new Float32Array(length);
      samples.set(channels[index]);
      return samples;
    },
  } as AudioBuffer;
}

class Recorder {
  static current: Recorder;
  state = 'inactive';
  mimeType = 'audio/webm';
  onstop: (() => void) | null = null;
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onerror: (() => void) | null = null;
  start() {
    Recorder.current = this;
    this.state = 'recording';
  }
  stop = vi.fn(() => {
    this.state = 'inactive';
  });
}

const mic = { stop: vi.fn(), onended: null as (() => void) | null };
const stream = { getTracks: () => [mic], getAudioTracks: () => [mic] };
const getUserMedia = vi.fn(async () => stream);
const decode = vi.fn(async () => buffer(16000));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.stubGlobal('MediaRecorder', Recorder);
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      decodeAudioData = decode;
    }
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('browser meal capture', () => {
  it('downmixes, clamps and truncates to 16-bit little-endian mono', () => {
    const raw = Buffer.from(encodePcm(buffer(330000)), 'base64');
    expect(raw.byteLength).toBe(VOICE_BYTES);
    expect(Array.from(raw.slice(0, 6))).toEqual([0, 128, 255, 127, 0, 16]);
    const stereo = buffer(8000, [
      [-0.5, 0.25],
      [1, -0.25],
    ]);
    expect(
      Array.from(Buffer.from(encodePcm(stereo), 'base64').slice(0, 4))
    ).toEqual([0, 32, 0, 0]);
    expect(() => encodePcm(buffer(7999))).toThrow('noSpeech');
  });

  it('never requests permission when the browser has no compatible recorder', async () => {
    vi.stubGlobal('MediaRecorder', undefined);
    await expect(
      startRecording(new AbortController().signal, vi.fn())
    ).rejects.toThrow('unsupported');
    expect(getUserMedia).not.toHaveBeenCalled();
  });

  it('drops microphone permission that was granted after cancellation', async () => {
    const controller = new AbortController();
    const finish = vi.fn();
    const pending = startRecording(controller.signal, finish);
    controller.abort();
    await expect(pending).rejects.toThrow();
    expect(mic.stop).toHaveBeenCalledOnce();
    expect(finish).not.toHaveBeenCalled();
  });

  it('releases on cancel without delivering a clip or leaving a timer', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const finish = vi.fn();
    const stop = await startRecording(controller.signal, finish);
    controller.abort();
    vi.advanceTimersByTime(21000);
    stop();
    expect(mic.stop).toHaveBeenCalledOnce();
    expect(Recorder.current.stop).toHaveBeenCalledOnce();
    expect(finish).not.toHaveBeenCalled();
  });

  it('stops once at the time limit and waits for the last chunk', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('AbortSignal', class {});
    const finish = vi.fn<(clip: Promise<string>) => void>();
    const stop = await startRecording(new AbortController().signal, finish);
    const recorder = Recorder.current;
    vi.advanceTimersByTime(19999);
    expect(mic.stop).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    stop();
    expect(mic.stop).toHaveBeenCalledOnce();
    expect(finish).toHaveBeenCalledOnce();
    expect(decode).not.toHaveBeenCalled();
    recorder.ondataavailable?.({ data: new Blob(['chunk']) });
    recorder.onstop?.();
    const clip = await finish.mock.calls[0][0];
    expect(Buffer.from(clip, 'base64').length).toBe(32000);
    expect(decode).toHaveBeenCalledOnce();
  });

  it('discards an unresponsive recorder after eight seconds without cancelling the session', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const finish = vi.fn<(clip: Promise<string>) => void>();
    const stop = await startRecording(controller.signal, finish);
    stop();
    vi.advanceTimersByTime(7999);
    expect(Recorder.current.onstop).not.toBeNull();
    vi.advanceTimersByTime(1);
    await expect(finish.mock.calls[0][0]).rejects.toThrow('recording');
    expect(Recorder.current.onstop).toBeNull();
    expect(Recorder.current.ondataavailable).toBeNull();
    expect(controller.signal.aborted).toBe(false);
    expect(mic.stop).toHaveBeenCalledOnce();
  });

  it('rejects an in-progress stop if the dialog closes before data arrives', async () => {
    const controller = new AbortController();
    const finish = vi.fn<(clip: Promise<string>) => void>();
    const stop = await startRecording(controller.signal, finish);
    stop();
    controller.abort();
    await expect(finish.mock.calls[0][0]).rejects.toThrow('recording');
    expect(mic.stop).toHaveBeenCalledOnce();
    expect(decode).not.toHaveBeenCalled();
    expect(Recorder.current.onstop).toBeNull();
  });

  it('does not offer an interrupted recording to the user', async () => {
    const finish = vi.fn<(clip: Promise<string>) => void>();
    await startRecording(new AbortController().signal, finish);
    mic.onended?.();
    await expect(finish.mock.calls[0][0]).rejects.toThrow('recording');
    expect(mic.stop).toHaveBeenCalledOnce();
    expect(decode).not.toHaveBeenCalled();
  });
});
