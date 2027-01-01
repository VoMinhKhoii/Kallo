import { VOICE_BYTES, VOICE_SAMPLE_RATE } from '@/lib/api/contracts/meals';
import { AppError } from '@/lib/core/errors/app-error';
import { Errors } from '@/lib/core/errors/catalog';

export function noSpeech() {
  return new AppError('VOICE_NO_SPEECH', 422, false, 'No speech detected.');
}

export function prepareRecording(encoded: string) {
  const pcm = Buffer.from(encoded, 'base64');
  if (
    pcm.length > VOICE_BYTES ||
    pcm.length % 2 !== 0 ||
    pcm.toString('base64') !== encoded
  ) {
    throw Errors.validationFailed('Invalid PCM audio.');
  }
  if (pcm.length < VOICE_SAMPLE_RATE) throw noSpeech();
  let audibleSamples = 0;
  for (let i = 0; i < pcm.length; i += 2) {
    if (Math.abs(pcm.readInt16LE(i)) >= 64 && ++audibleSamples >= 160) break;
  }
  if (audibleSamples < 160) throw noSpeech();

  const wav = Buffer.alloc(44 + pcm.length);
  wav.write('RIFF');
  wav.writeUInt32LE(36 + pcm.length, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(VOICE_SAMPLE_RATE, 24);
  wav.writeUInt32LE(VOICE_SAMPLE_RATE * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(pcm.length, 40);
  pcm.copy(wav, 44);
  return {
    wav: wav.toString('base64'),
    durationMs: Math.round((pcm.length * 500) / VOICE_SAMPLE_RATE),
  };
}
