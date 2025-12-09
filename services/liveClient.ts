import { GoogleGenAI, LiveServerMessage, Modality } from '@google/genai';
import { createPcmBlob, decode, decodeAudioData } from './audioUtils';
import { MODEL_NAME, VAANI_SYSTEM_PROMPT } from '../constants';
import { LiveStatus } from '../types';

interface LiveClientCallbacks {
  onStatusChange: (status: LiveStatus) => void;
  onError: (error: Error) => void;
  onAudioData: (amplitude: number) => void; // For visualizer
}

export class GeminiLiveClient {
  private ai: GoogleGenAI;
  private statusCallback: (status: LiveStatus) => void;
  private errorCallback: (error: Error) => void;
  private audioDataCallback: (amplitude: number) => void;
  
  // Audio Contexts
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private outputNode: GainNode | null = null;
  
  // Analyser
  public analyser: AnalyserNode | null = null;

  // Playback state
  private nextStartTime: number = 0;
  private scheduledSources: Set<AudioBufferSourceNode> = new Set();
  
  // API Session
  private sessionPromise: Promise<any> | null = null;
  private active: boolean = false;

  constructor(callbacks: LiveClientCallbacks) {
    this.statusCallback = callbacks.onStatusChange;
    this.errorCallback = callbacks.onError;
    this.audioDataCallback = callbacks.onAudioData;
    
    // Initialize API client
    this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }

  public async connect() {
    if (!process.env.API_KEY) {
      this.errorCallback(new Error("API Key not found"));
      return;
    }

    try {
      this.statusCallback(LiveStatus.CONNECTING);
      
      // 1. Setup Audio Inputs/Outputs
      this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
      this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
      
      // Analyser for visualizer (on output to show Vaani speaking, or input for user? Let's do output for Vaani)
      // Actually, let's create an analyser attached to the outputNode to visualize what Vaani is saying.
      this.analyser = this.outputAudioContext.createAnalyser();
      this.analyser.fftSize = 256;
      
      this.outputNode = this.outputAudioContext.createGain();
      this.outputNode.connect(this.analyser);
      this.analyser.connect(this.outputAudioContext.destination);

      // 2. Get User Media
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // 3. Connect to Gemini Live
      this.active = true;
      this.sessionPromise = this.ai.live.connect({
        model: MODEL_NAME,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            // Using 'Aoede' as a proxy for a clear female voice if available, 
            // or falling back to 'Kore' which is often used in examples.
            voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }, 
          },
          systemInstruction: VAANI_SYSTEM_PROMPT,
        },
        callbacks: {
          onopen: this.handleOpen.bind(this),
          onmessage: this.handleMessage.bind(this),
          onclose: this.handleClose.bind(this),
          onerror: this.handleError.bind(this),
        }
      });

    } catch (err) {
      console.error("Connection failed", err);
      this.disconnect();
      this.errorCallback(err instanceof Error ? err : new Error("Connection failed"));
      this.statusCallback(LiveStatus.ERROR);
    }
  }

  private handleOpen() {
    this.statusCallback(LiveStatus.CONNECTED);
    
    // Start Audio Streaming
    if (!this.inputAudioContext || !this.stream) return;

    this.source = this.inputAudioContext.createMediaStreamSource(this.stream);
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);
    
    this.processor.onaudioprocess = (e) => {
        if (!this.active) return;
        
        const inputData = e.inputBuffer.getChannelData(0);
        const pcmBlob = createPcmBlob(inputData);
        
        // Visualize input (User voice) slightly differently if needed, 
        // but for now we focus on driving logic.
        
        if (this.sessionPromise) {
            this.sessionPromise.then(session => {
                session.sendRealtimeInput({ media: pcmBlob });
            });
        }
    };

    this.source.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private async handleMessage(message: LiveServerMessage) {
    if (!this.active || !this.outputAudioContext || !this.outputNode) return;

    // Handle Audio Output
    const base64Audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
    
    if (base64Audio) {
      try {
        const audioBuffer = await decodeAudioData(
            decode(base64Audio), 
            this.outputAudioContext, 
            24000
        );

        this.nextStartTime = Math.max(this.outputAudioContext.currentTime, this.nextStartTime);
        
        const source = this.outputAudioContext.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(this.outputNode);
        source.start(this.nextStartTime);
        
        this.scheduledSources.add(source);
        source.onended = () => {
            this.scheduledSources.delete(source);
        };

        this.nextStartTime += audioBuffer.duration;

      } catch (e) {
        console.error("Error decoding audio", e);
      }
    }

    // Handle Interruption
    if (message.serverContent?.interrupted) {
        this.stopAllAudio();
        this.nextStartTime = this.outputAudioContext.currentTime;
    }
  }

  private handleClose(e: CloseEvent) {
    console.log("Session closed", e);
    this.disconnect();
  }

  private handleError(e: ErrorEvent) {
    console.error("Session error", e);
    this.disconnect();
    this.statusCallback(LiveStatus.ERROR);
  }

  private stopAllAudio() {
      this.scheduledSources.forEach(source => {
          try { source.stop(); } catch(e) {}
      });
      this.scheduledSources.clear();
  }

  public disconnect() {
    this.active = false;
    this.statusCallback(LiveStatus.DISCONNECTED);

    // Stop recording
    if (this.source) {
        this.source.disconnect();
        this.source = null;
    }
    if (this.processor) {
        this.processor.disconnect();
        this.processor = null;
    }
    if (this.stream) {
        this.stream.getTracks().forEach(t => t.stop());
        this.stream = null;
    }
    if (this.inputAudioContext) {
        this.inputAudioContext.close();
        this.inputAudioContext = null;
    }

    // Stop playback
    this.stopAllAudio();
    if (this.outputAudioContext) {
        this.outputAudioContext.close();
        this.outputAudioContext = null;
    }
    
    // Attempt to close session if possible (wrapper doesn't expose close explicitly on promise, 
    // but resolving loop cleanup handles it on server side eventually or we rely on page unload)
    // Note: The SDK doesn't export a `disconnect` method on the session object easily accessible here 
    // without storing the resolved session.
    this.sessionPromise = null;
  }
}