// Analyse the audio actually sent to the speakers. The microphone has its own graph.
let context, source, analyser, samples;

export function unlockOutput() {
  try {
    if (!context) context = new AudioContext();
    if (context.state !== 'running') void context.resume().catch(()=>{});
  } catch { /* Native media playback is still available. */ }
}

export function attachOutput(audio) {
  if (context?.state !== 'running') return;
  analyser = context.createAnalyser();
  analyser.fftSize = 512;
  samples = new Float32Array(analyser.fftSize);
  source = context.createMediaElementSource(audio);
  source.connect(analyser);
  analyser.connect(context.destination);
}

export function releaseOutput() {
  source?.disconnect();
  analyser?.disconnect();
  source = analyser = samples = null;
}

export function outputLevel() {
  if (!analyser) return 0;
  analyser.getFloatTimeDomainData(samples);
  let sum = 0;
  for (const x of samples) sum += x*x;
  return Math.min(1, Math.max(0, Math.sqrt(sum / samples.length) - .004) * 6);
}

