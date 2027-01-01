import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { runMetered } from '@/lib/ai/cost/spend-meter';
import { VOICE_BYTES } from '@/lib/api/contracts/meals';

const getRequestHeaders = vi.fn();
vi.mock('google-auth-library', () => ({
  GoogleAuth: class {
    getRequestHeaders = getRequestHeaders;
  },
}));

const { prepareRecording, transcribeMeal } = await import('../transcription');
const signal = new AbortController().signal;
const mockFetch = vi.fn();
const meter = { record: vi.fn() };
const candidate = (text: string) => ({
  candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }],
  usageMetadata: { promptTokenCount: 250, candidatesTokenCount: 20 },
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('GOOGLE_CLOUD_PROJECT', 'test-project');
  vi.stubGlobal('fetch', mockFetch);
  getRequestHeaders.mockResolvedValue(new Headers());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('bounded mono audio', () => {
  it('sets the length, rate and layout itself and keeps every sample', () => {
    const data = Buffer.alloc(VOICE_BYTES, 15);
    const clip = prepareRecording(data.toString('base64'));
    const wav = Buffer.from(clip.wav, 'base64');
    expect(clip.durationMs).toBe(20000);
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.readUInt32LE(4)).toBe(VOICE_BYTES + 36);
    expect(wav.toString('ascii', 8, 16)).toBe('WAVEfmt ');
    expect(wav.readUInt16LE(20)).toBe(1);
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(16000);
    expect(wav.readUInt16LE(34)).toBe(16);
    expect(wav.readUInt32LE(40)).toBe(VOICE_BYTES);
    expect(wav.subarray(44).equals(data)).toBe(true);
  });

  it.each([0, 15998, 32001, VOICE_BYTES + 2])('rejects %d bytes', (size) => {
    expect(() =>
      prepareRecording(Buffer.alloc(size, 10).toString('base64'))
    ).toThrow();
  });
});

describe('Gemini Transcribe 1', () => {
  it('uses only US Vertex, requests both languages and charges measured audio and text', async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json(candidate('  phở\u200b bò 250 milliliters  '))
    );
    const text = await runMetered(meter, () =>
      transcribeMeal('encoded', signal)
    );
    expect(text).toBe('phở bò 250 ml');
    expect(meter.record).toHaveBeenCalledWith(0.0004625);
    const [url, init] = mockFetch.mock.calls[0]!;
    expect(url).toBe(
      'https://aiplatform.us.rep.googleapis.com/v1/projects/test-project/locations/us/publishers/google/models/gemini-transcribe-1:generateContent'
    );
    expect(init.cache).toBe('no-store');
    expect(init.redirect).toBe('error');
    expect(JSON.parse(init.body)).toEqual({
      contents: [
        {
          role: 'user',
          parts: [{ inlineData: { mimeType: 'audio/wav', data: 'encoded' } }],
        },
      ],
      generationConfig: {
        audioTranscriptionConfig: {
          languageCodes: ['vi-VN', 'en-US'],
          mode: 'VERBATIM',
        },
      },
    });
  });

  it('does not send incomplete, silent or unexpected answers to the composer', async () => {
    for (const body of [
      {
        candidates: [
          {
            finishReason: 'MAX_TOKENS',
            content: { parts: [{ text: 'portion' }] },
          },
        ],
      },
      { candidates: [] },
      candidate('...'),
      candidate('a'.repeat(2001)),
      { text: 'wrong API' },
    ]) {
      mockFetch.mockResolvedValueOnce(Response.json(body));
      await expect(transcribeMeal('encoded', signal)).rejects.toThrow();
    }
  });

  it('meters available input tokens even when Vertex omits a zero output count', async () => {
    mockFetch.mockResolvedValueOnce(
      Response.json({
        candidates: [{ finishReason: 'STOP' }],
        usageMetadata: { promptTokenCount: 75, totalTokenCount: 75 },
      })
    );
    await expect(
      runMetered(meter, () => transcribeMeal('encoded', signal))
    ).rejects.toMatchObject({ code: 'VOICE_NO_SPEECH', status: 422 });
    expect(meter.record).toHaveBeenCalledWith(0.00009375);
  });

  it('keeps the reservation on a transport failure, without echoing request details', async () => {
    mockFetch.mockRejectedValueOnce(new Error('private audio detail'));
    await expect(
      runMetered(meter, () => transcribeMeal('encoded', signal))
    ).rejects.toMatchObject({
      code: 'VOICE_UNAVAILABLE',
      message: 'Transcription unavailable.',
    });
    expect(meter.record).toHaveBeenCalledWith(null);
    expect(mockFetch).toHaveBeenCalledOnce();
  });

  it('does not send an aborted request or use a developer API key', async () => {
    await expect(
      transcribeMeal('encoded', AbortSignal.abort())
    ).rejects.toThrow();
    vi.stubEnv('GOOGLE_CLOUD_PROJECT', '');
    await expect(transcribeMeal('encoded', signal)).rejects.toThrow();
    expect(mockFetch).not.toHaveBeenCalled();
  });
});
