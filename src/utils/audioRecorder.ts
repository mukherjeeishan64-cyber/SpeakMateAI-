export interface CapturedSpeech {
  blob: Blob;
  mimeType: string;
  browserTranscript: string;
}

interface SpeechRecLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: {results: ArrayLike<ArrayLike<{transcript: string}>>}) => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function isAndroidDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android/i.test(navigator.userAgent || '');
}

export function formatMicError(err: unknown): string {
  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as {name?: unknown}).name || '')
      : '';
  const msg = err instanceof Error ? err.message : String(err || '');

  if (
    typeof window !== 'undefined' &&
    window.isSecureContext === false &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return 'Microphone requires HTTPS. Open SpeakMate over https:// to use voice.';
  }

  if (
    name === 'NotAllowedError' ||
    name === 'PermissionDeniedError' ||
    /permission denied|not allowed/i.test(msg)
  ) {
    if (isAndroidDevice()) {
      return 'Microphone permission denied. Enable Microphone in Android Settings -> Apps -> SpeakMate -> Permissions (if using a custom APK, make sure RECORD_AUDIO & WebChromeClient permissions are allowed).';
    }
    return 'Microphone permission denied. Click the lock/site icon in your browser bar and allow Microphone.';
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || /requested device not found/i.test(msg)) {
    return 'No microphone was detected on this device.';
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Microphone is busy in another app or blocked by OS privacy toggle. Close other call/recorder apps and try again.';
  }

  if (name === 'SecurityError') {
    return 'Microphone access is blocked by this app frame or insecure HTTP context.';
  }

  return msg || 'Microphone access denied or unavailable. Check device microphone permissions.';
}

function encodeFloat32ToWavBlob(chunks: Float32Array[], inputSampleRate: number): Blob {
  let totalSamples = 0;
  for (const c of chunks) totalSamples += c.length;

  const targetRate = 16000;
  const ratio = inputSampleRate > targetRate ? inputSampleRate / targetRate : 1;
  const outLength = Math.max(1, Math.floor(totalSamples / ratio));
  const merged = new Float32Array(totalSamples);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.length;
  }

  const buffer = new ArrayBuffer(44 + outLength * 2);
  const view = new DataView(buffer);
  const writeStr = (pos: number, s: string) => {
    for (let i = 0; i < s.length; i += 1) {
      view.setUint8(pos + i, s.charCodeAt(i));
    }
  };

  const rateUsed = ratio === 1 ? inputSampleRate : targetRate;
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + outLength * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, rateUsed, true);
  view.setUint32(28, rateUsed * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, outLength * 2, true);

  let writePos = 44;
  for (let i = 0; i < outLength; i += 1) {
    const srcIdx = Math.min(totalSamples - 1, Math.floor(i * ratio));
    const sample = Math.max(-1, Math.min(1, merged[srcIdx] || 0));
    view.setInt16(writePos, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    writePos += 2;
  }

  return new Blob([buffer], {type: 'audio/wav'});
}

export class SpeechCaptureSession {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recognition: SpeechRecLike | null = null;
  private browserTranscript = '';
  private mimeType = 'audio/webm';

  // Fallback PCM/WAV capture for Android WebViews where MediaRecorder fails
  private audioCtx: AudioContext | null = null;
  private mediaSource: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private pcmChunks: Float32Array[] = [];
  private usingWavFallback = false;

  private async acquireStream(): Promise<MediaStream> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser or WebView.');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch (err) {
      const name =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as {name?: unknown}).name || '')
          : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        throw err;
      }
      // Retry with bare {audio: true} on Android WebViews that reject echoCancellation constraints
      return navigator.mediaDevices.getUserMedia({audio: true});
    }
  }

  private startWavFallback(stream: MediaStream): void {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) {
      throw new Error('Audio recording is not supported on this Android WebView.');
    }
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    const source = ctx.createMediaStreamSource(stream);
    const processor = ctx.createScriptProcessor(4096, 1, 1);
    this.pcmChunks = [];
    processor.onaudioprocess = (ev) => {
      const input = ev.inputBuffer.getChannelData(0);
      this.pcmChunks.push(new Float32Array(input));
    };
    source.connect(processor);
    processor.connect(ctx.destination);
    this.audioCtx = ctx;
    this.mediaSource = source;
    this.processorNode = processor;
    this.usingWavFallback = true;
    this.mimeType = 'audio/wav';
  }

  async start(speechLang = 'en-US'): Promise<void> {
    if (
      typeof window !== 'undefined' &&
      window.isSecureContext === false &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      throw new Error('Microphone requires HTTPS. Open SpeakMate over https:// to use voice.');
    }

    this.browserTranscript = '';
    this.usingWavFallback = false;

    const stream = await this.acquireStream();
    this.stream = stream;

    let mediaRecorderStarted = false;
    if (typeof MediaRecorder !== 'undefined') {
      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/aac',
        'audio/3gpp',
        'audio/ogg;codecs=opus',
      ];
      const picked = candidates.find((c) => MediaRecorder.isTypeSupported(c));
      try {
        const recorder = picked
          ? new MediaRecorder(stream, {mimeType: picked})
          : new MediaRecorder(stream);
        this.mimeType = (recorder.mimeType || picked || 'audio/webm').split(';')[0];
        this.chunks = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) {
            this.chunks.push(ev.data);
          }
        };
        recorder.start(250);
        this.recorder = recorder;
        mediaRecorderStarted = true;
      } catch {
        // Retry constructor without mimeType option, or fall through to WAV recorder
        try {
          const recorder = new MediaRecorder(stream);
          this.mimeType = (recorder.mimeType || 'audio/webm').split(';')[0];
          this.chunks = [];
          recorder.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              this.chunks.push(ev.data);
            }
          };
          recorder.start(250);
          this.recorder = recorder;
          mediaRecorderStarted = true;
        } catch {
          mediaRecorderStarted = false;
        }
      }
    }

    if (!mediaRecorderStarted) {
      this.startWavFallback(stream);
    }

    // Parallel browser SpeechRecognition causes mic-lock contention on Android; use it only on desktop browsers
    if (!isAndroidDevice()) {
      try {
        const win = window as unknown as {
          SpeechRecognition?: new () => SpeechRecLike;
          webkitSpeechRecognition?: new () => SpeechRecLike;
        };
        const RecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
        if (RecCtor) {
          const rec = new RecCtor();
          rec.lang = speechLang || 'en-US';
          rec.continuous = true;
          rec.interimResults = true;
          rec.onresult = (ev) => {
            const parts: string[] = [];
            for (let i = 0; i < ev.results.length; i += 1) {
              const item = ev.results[i]?.[0]?.transcript;
              if (item) parts.push(item);
            }
            this.browserTranscript = parts.join(' ').trim();
          };
          rec.onerror = () => {
            // Gemini audio transcription handles audio cleanly
          };
          rec.start();
          this.recognition = rec;
        }
      } catch {
        // Ignore unsupported browser recognition
      }
    }
  }

  stop(): Promise<CapturedSpeech> {
    return new Promise((resolve) => {
      try {
        this.recognition?.stop();
      } catch {
        // ignore
      }
      this.recognition = null;

      const stream = this.stream;

      if (this.usingWavFallback) {
        const sampleRate = this.audioCtx?.sampleRate || 44100;
        const pcm = [...this.pcmChunks];
        this.pcmChunks = [];
        try {
          this.processorNode?.disconnect();
          this.mediaSource?.disconnect();
          void this.audioCtx?.close().catch(() => undefined);
        } catch {
          // ignore cleanup failure
        }
        this.processorNode = null;
        this.mediaSource = null;
        this.audioCtx = null;
        this.usingWavFallback = false;
        stream?.getTracks().forEach((t) => t.stop());
        this.stream = null;

        const blob = encodeFloat32ToWavBlob(pcm, sampleRate);
        resolve({
          blob,
          mimeType: 'audio/wav',
          browserTranscript: this.browserTranscript.trim(),
        });
        return;
      }

      const rec = this.recorder;
      const fallbackMime = this.mimeType;
      let resolved = false;

      const finish = () => {
        if (resolved) return;
        resolved = true;
        window.clearTimeout(safetyTimer);
        stream?.getTracks().forEach((t) => t.stop());
        this.stream = null;
        this.recorder = null;
        const cleanType = (rec?.mimeType || fallbackMime || 'audio/webm').split(';')[0];
        const blob = new Blob(this.chunks, {type: cleanType});
        resolve({
          blob,
          mimeType: cleanType,
          browserTranscript: this.browserTranscript.trim(),
        });
      };

      const safetyTimer = window.setTimeout(finish, 450);

      if (!rec || rec.state === 'inactive') {
        finish();
        return;
      }
      rec.onstop = finish;
      try {
        rec.requestData?.();
        rec.stop();
      } catch {
        finish();
      }
    });
  }

  abort(): void {
    try {
      this.recognition?.stop();
    } catch {
      // ignore
    }
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // ignore
    }
    try {
      this.processorNode?.disconnect();
      this.mediaSource?.disconnect();
      void this.audioCtx?.close().catch(() => undefined);
    } catch {
      // ignore
    }
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
    this.recognition = null;
    this.processorNode = null;
    this.mediaSource = null;
    this.audioCtx = null;
    this.usingWavFallback = false;
    this.pcmChunks = [];
  }
}
