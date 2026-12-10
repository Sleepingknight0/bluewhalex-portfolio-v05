// Capture microphone turns via AudioWorklet (with ScriptProcessor fallback) and adaptive VAD.
function downsampleTo16k(samples, inputRate) {
  if (!inputRate || inputRate <= 16000) return samples;
  const ratio = inputRate / 16000;
  const outLength = Math.max(1, Math.round(samples.length / ratio));
  const out = new Float32Array(outLength);
  let pos = 0;
  for (let i = 0; i < outLength; i++) {
    const next = Math.min(samples.length, Math.round((i + 1) * ratio));
    let sum = 0, count = 0;
    for (let j = pos; j < next; j++) { sum += samples[j]; count++; }
    out[i] = count ? sum / count : samples[Math.min(pos, samples.length - 1)];
    pos = next;
  }
  return out;
}

function encodeWav(samples, sampleRate) {
  const resampled = downsampleTo16k(samples, sampleRate);
  const outRate = sampleRate > 16000 ? 16000 : sampleRate;
  const size = resampled.length * 2;
  const buf = new ArrayBuffer(44 + size);
  const view = new DataView(buf);
  const tag = (offset, s) => { for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i)); };
  tag(0, 'RIFF'); view.setUint32(4, size + 36, true); tag(8, 'WAVE'); tag(12, 'fmt ');
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, outRate, true); view.setUint32(28, outRate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); tag(36, 'data'); view.setUint32(40, size, true);
  let offset = 44;
  for (let i = 0; i < resampled.length; i++) {
    view.setInt16(offset, Math.max(-1, Math.min(1, resampled[i])) * 32767, true);
    offset += 2;
  }
  return new Blob([buf], {type: 'audio/wav'});
}

function attachFallbackVad(context, source, gain, callbacks, state) {
  const node = context.createScriptProcessor(2048, 1, 1);
  source.connect(node); node.connect(gain); gain.connect(context.destination);
  const frameSec = 2048 / context.sampleRate;
  const preRollMax = Math.max(2, Math.round(0.35 / frameSec));
  const maxFrames = Math.max(10, Math.round(18 / frameSec));
  const quietStop = Math.max(3, Math.round(0.85 / frameSec));
  const minActive = Math.max(2, Math.round(0.25 / frameSec));
  let noiseFloor = 0.008, frames = [], lead = [], quiet = 0, loud = 0, active = 0, recording = false;

  node.onaudioprocess = event => {
    if (state.closed || state.muted) {
      if (state.muted && recording) {
        frames = []; lead = []; quiet = loud = active = 0; recording = false;
      }
      return;
    }
    const frame = event.inputBuffer.getChannelData(0).slice();
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    const rms = Math.sqrt(sum / frame.length);
    if (!recording && !state.speaking) {
      const rate = rms < noiseFloor ? 0.12 : 0.025;
      noiseFloor = Math.min(0.055, Math.max(0.004, noiseFloor + (rms - noiseFloor) * rate));
    }
    const startThreshold = state.speaking ? Math.max(0.038, noiseFloor * 4.5) : Math.max(0.015, noiseFloor * 2.8);
    const keepThreshold = Math.max(0.010, noiseFloor * 1.8);
    const onsetNeeded = Math.max(2, Math.round((state.speaking ? 0.32 : 0.16) / frameSec));

    if (!recording) {
      lead.push(frame); if (lead.length > preRollMax) lead.shift();
      loud = rms > startThreshold ? loud + 1 : 0;
      if (loud < onsetNeeded) return;
      recording = true; frames = lead.slice(); lead = []; quiet = 0; active = loud;
      callbacks.onStart();
      return;
    }
    frames.push(frame);
    if (rms > keepThreshold) { quiet = 0; active++; }
    else quiet++;
    if (quiet < quietStop && frames.length < maxFrames) return;
    const valid = active >= minActive;
    const captured = frames;
    frames = []; lead = []; quiet = loud = active = 0; recording = false;
    if (!valid) { callbacks.onCancel?.(); return; }
    const total = captured.reduce((n, f) => n + f.length, 0);
    const pcm = new Float32Array(total);
    let offset = 0;
    for (const f of captured) { pcm.set(f, offset); offset += f.length; }
    callbacks.onTurn(encodeWav(pcm, context.sampleRate));
  };
  return () => { node.onaudioprocess = null; node.disconnect(); };
}

export async function openMicrophone(onStart, onTurn, onLost, onCancel) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true}
  });
  let context;
  const state = {closed: false, speaking: false, muted: false};
  try {
    context = new AudioContext({sampleRate: 16000});
    await context.resume();
    const source = context.createMediaStreamSource(stream);
    const gain = context.createGain();
    gain.gain.value = 0;
    let teardownNode = null;
    let workletNode = null;

    if (context.audioWorklet && window.AudioWorkletNode) {
      try {
        await context.audioWorklet.addModule(new URL('./mic-worklet.js', import.meta.url));
        workletNode = new AudioWorkletNode(context, 'whalex-vad-processor', {numberOfInputs: 1, numberOfOutputs: 1});
        workletNode.port.onmessage = event => {
          if (state.closed) return;
          const msg = event.data;
          if (!msg) return;
          if (msg.type === 'start') onStart();
          else if (msg.type === 'cancel') onCancel?.();
          else if (msg.type === 'turn' && msg.pcm) onTurn(encodeWav(msg.pcm, msg.sampleRate || context.sampleRate));
        };
        source.connect(workletNode);
        workletNode.connect(gain);
        gain.connect(context.destination);
        teardownNode = () => {
          workletNode.port.onmessage = null;
          workletNode.disconnect();
        };
      } catch {
        workletNode = null;
      }
    }

    if (!teardownNode) {
      teardownNode = attachFallbackVad(context, source, gain, {onStart, onTurn, onCancel}, state);
    }

    const track = stream.getAudioTracks()[0];
    if (track) track.onended = onLost;

    const close = () => {
      if (state.closed) return;
      state.closed = true;
      teardownNode();
      stream.getTracks().forEach(t => t.stop());
      source.disconnect();
      gain.disconnect();
      context.close();
    };
    close.setSpeaking = speaking => {
      state.speaking = Boolean(speaking);
      workletNode?.port.postMessage({type: 'state', speaking: state.speaking});
    };
    close.setMuted = muted => {
      state.muted = Boolean(muted);
      workletNode?.port.postMessage({type: 'state', muted: state.muted});
    };
    return close;
  } catch (e) {
    stream.getTracks().forEach(t => t.stop());
    if (context) context.close();
    throw e;
  }
}
