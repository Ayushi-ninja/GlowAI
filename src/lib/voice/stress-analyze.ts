/** Client-side stress heuristics from decoded AudioBuffer. */

function rms(channel: Float32Array, start: number, end: number): number {
  let sum = 0;
  const n = Math.max(1, end - start);
  for (let i = start; i < end; i++) sum += channel[i] * channel[i];
  return Math.sqrt(sum / n);
}

export function calculateVolumeVariance(audioBuffer: AudioBuffer): number {
  const ch = audioBuffer.getChannelData(0);
  const window = Math.floor(audioBuffer.sampleRate * 0.05);
  const volumes: number[] = [];
  for (let i = 0; i + window < ch.length; i += window) {
    volumes.push(rms(ch, i, i + window));
  }
  if (volumes.length < 2) return 0;
  const mean = volumes.reduce((a, b) => a + b, 0) / volumes.length;
  const variance =
    volumes.reduce((a, b) => a + (b - mean) ** 2, 0) / volumes.length;
  return Math.sqrt(variance);
}

export function calculatePauses(audioBuffer: AudioBuffer): number {
  const ch = audioBuffer.getChannelData(0);
  const window = Math.floor(audioBuffer.sampleRate * 0.02);
  let pauses = 0;
  let inPause = false;
  for (let i = 0; i + window < ch.length; i += window) {
    const level = rms(ch, i, i + window);
    if (level < 0.01) {
      if (!inPause) {
        pauses++;
        inPause = true;
      }
    } else {
      inPause = false;
    }
  }
  const durationSec = audioBuffer.duration || 1;
  return pauses / durationSec;
}

export function calculateSpeakingRate(audioBuffer: AudioBuffer): number {
  const ch = audioBuffer.getChannelData(0);
  const window = Math.floor(audioBuffer.sampleRate * 0.01);
  let crossings = 0;
  let prev = 0;
  for (let i = 0; i + window < ch.length; i += window) {
    const level = rms(ch, i, i + window);
    if ((prev < 0.02 && level >= 0.02) || (prev >= 0.02 && level < 0.02)) {
      crossings++;
    }
    prev = level;
  }
  return crossings / Math.max(audioBuffer.duration, 0.1);
}

/** Proxy for pitch variance via high-frequency energy fluctuation. */
export function calculatePitchVariance(audioBuffer: AudioBuffer): number {
  const ch = audioBuffer.getChannelData(0);
  const frame = 1024;
  const energies: number[] = [];
  for (let i = 0; i + frame < ch.length; i += frame) {
    let hi = 0;
    for (let j = 0; j < frame - 1; j++) {
      hi += Math.abs(ch[i + j + 1] - ch[i + j]);
    }
    energies.push(hi / frame);
  }
  if (energies.length < 2) return 0;
  const mean = energies.reduce((a, b) => a + b, 0) / energies.length;
  return Math.sqrt(
    energies.reduce((a, b) => a + (b - mean) ** 2, 0) / energies.length
  );
}

export function normalizeStressScore(
  pitchVariance: number,
  speakingRate: number,
  pauseFrequency: number,
  volumeVariance: number
): number {
  const raw =
    pitchVariance * 120 +
    speakingRate * 2.5 +
    pauseFrequency * 8 +
    volumeVariance * 90;
  return Math.min(100, Math.max(0, Math.round(raw)));
}

export function analyzeStress(audioBuffer: AudioBuffer) {
  const pitchVariance = calculatePitchVariance(audioBuffer);
  const speakingRate = calculateSpeakingRate(audioBuffer);
  const pauseFrequency = calculatePauses(audioBuffer);
  const volumeVariance = calculateVolumeVariance(audioBuffer);
  const stress_score = normalizeStressScore(
    pitchVariance,
    speakingRate,
    pauseFrequency,
    volumeVariance
  );
  return {
    stress_score,
    audio_features: {
      pitchVariance,
      speakingRate,
      pauseFrequency,
      volumeVariance,
    },
  };
}
