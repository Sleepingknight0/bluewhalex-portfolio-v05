// Adaptive noise-floor Voice Activity Detector running off the main thread.
class WhaleXVadProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.speaking = false;
    this.muted = false;
    this.noiseFloor = 0.008;
    this.windowSize = Math.max(128, Math.round(sampleRate * 0.032));
    this.preRollMax = Math.max(2, Math.round(0.35 / 0.032));
    this.maxWindows = Math.max(10, Math.round(18 / 0.032));
    this.quietStopWindows = Math.max(4, Math.round(0.85 / 0.032));
    this.minActiveWindows = Math.max(2, Math.round(0.25 / 0.032));
    this.pending = new Float32Array(this.windowSize);
    this.pendingOffset = 0;
    this.lead = [];
    this.frames = [];
    this.recording = false;
    this.loud = 0;
    this.quiet = 0;
    this.activeWindows = 0;
    this.port.onmessage = event => {
      const data = event.data;
      if (!data || data.type !== 'state') return;
      if (typeof data.speaking === 'boolean') this.speaking = data.speaking;
      if (typeof data.muted === 'boolean') {
        this.muted = data.muted;
        if (this.muted) this.resetCapture();
      }
    };
  }

  resetCapture() {
    this.lead = [];
    this.frames = [];
    this.recording = false;
    this.loud = 0;
    this.quiet = 0;
    this.activeWindows = 0;
  }

  processWindow(frame) {
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    const rms = Math.sqrt(sum / frame.length);

    if (!this.recording && !this.speaking) {
      const rate = rms < this.noiseFloor ? 0.12 : 0.025;
      this.noiseFloor = Math.min(0.055, Math.max(0.004, this.noiseFloor + (rms - this.noiseFloor) * rate));
    }

    const startThreshold = this.speaking
      ? Math.max(0.038, this.noiseFloor * 4.5)
      : Math.max(0.015, this.noiseFloor * 2.8);
    const keepThreshold = Math.max(0.010, this.noiseFloor * 1.8);
    const onsetNeeded = Math.max(2, Math.round((this.speaking ? 0.32 : 0.16) / 0.032));

    if (!this.recording) {
      this.lead.push(frame);
      if (this.lead.length > this.preRollMax) this.lead.shift();
      this.loud = rms > startThreshold ? this.loud + 1 : 0;
      if (this.loud < onsetNeeded) return;
      this.recording = true;
      this.frames = this.lead.slice();
      this.lead = [];
      this.quiet = 0;
      this.activeWindows = this.loud;
      this.port.postMessage({type: 'start'});
      return;
    }

    this.frames.push(frame);
    if (rms > keepThreshold) {
      this.quiet = 0;
      this.activeWindows++;
    } else {
      this.quiet++;
    }

    if (this.quiet < this.quietStopWindows && this.frames.length < this.maxWindows) return;

    const valid = this.activeWindows >= this.minActiveWindows;
    const captured = this.frames;
    this.resetCapture();
    if (!valid) {
      this.port.postMessage({type: 'cancel'});
      return;
    }

    const total = captured.length * this.windowSize;
    const pcm = new Float32Array(total);
    let offset = 0;
    for (const chunk of captured) {
      pcm.set(chunk, offset);
      offset += chunk.length;
    }
    this.port.postMessage({type: 'turn', pcm, sampleRate}, [pcm.buffer]);
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel || this.muted) return true;
    let index = 0;
    while (index < channel.length) {
      const need = this.windowSize - this.pendingOffset;
      const take = Math.min(need, channel.length - index);
      this.pending.set(channel.subarray(index, index + take), this.pendingOffset);
      this.pendingOffset += take;
      index += take;
      if (this.pendingOffset >= this.windowSize) {
        this.processWindow(this.pending);
        this.pending = new Float32Array(this.windowSize);
        this.pendingOffset = 0;
      }
    }
    return true;
  }
}

registerProcessor('whalex-vad-processor', WhaleXVadProcessor);
