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

export class SpeechCaptureSession {
  private stream: MediaStream | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recognition: SpeechRecLike | null = null;
  private browserTranscript = '';
  private mimeType = 'audio/webm';

  async start(speechLang = 'en-US'): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser.');
    }
    this.browserTranscript = '';

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    this.stream = stream;

    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    const picked = candidates.find((c) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c));
    this.mimeType = picked ? picked.split(';')[0] : 'audio/webm';

    const recorder = picked ? new MediaRecorder(stream, {mimeType: picked}) : new MediaRecorder(stream);
    this.chunks = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };
    this.recorder = recorder;
    recorder.start(250);

    // Optional parallel browser speech recognition as live backup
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
          for (let i = 0; i < ev.results.length; i++) {
            const item = ev.results[i]?.[0]?.transcript;
            if (item) parts.push(item);
          }
          this.browserTranscript = parts.join(' ').trim();
        };
        rec.onerror = () => {
          // ignore browser speech errors; Gemini audio transcription handles it
        };
        rec.start();
        this.recognition = rec;
      }
    } catch {
      // ignore if unsupported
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

      const rec = this.recorder;
      const stream = this.stream;
      const fallbackMime = this.mimeType;

      const finish = () => {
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

      if (!rec || rec.state === 'inactive') {
        finish();
        return;
      }
      rec.onstop = finish;
      try {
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
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.recorder = null;
    this.recognition = null;
  }
}
