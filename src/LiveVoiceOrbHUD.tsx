import React, { useEffect, useRef, useState, useCallback } from "react";
import { Volume2, VolumeX, X, Send, ImagePlus, PhoneOff, AlertTriangle } from "lucide-react";
import type {
  ExecutionStepItem,
  PendingConfirmation,
  ScreenContext,
  UiDirective,
} from "./workspaceTypes";

export interface VoiceMessageItem {
  role: "assistant" | "user";
  text: string;
  actions?: string[];
}

export interface LiveUiAction {
  dbUpdated?: boolean;
  activeTabTarget?: string | null;
  pdfExportRequest?: { section: string; title?: string; summaryNote?: string } | null;
  actionsExecuted?: string[];
  uiDirective?: Omit<UiDirective, "nonce"> | null;
  executionSteps?: ExecutionStepItem[];
  requiresConfirmation?: PendingConfirmation | null;
}

interface LiveVoiceOrbHUDProps {
  open: boolean;
  onClose: () => void;
  authToken: string;
  activeTab: string;
  screenContext?: ScreenContext;
  pendingVoiceImageUrl: string;
  onClearPendingImage: () => void;
  onVoiceImageSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  voiceImageUploading: boolean;
  onUiAction: (action: LiveUiAction) => Promise<void> | void;
  onFallbackTextCommand: (text: string) => Promise<void>;
  pendingConfirm?: PendingConfirmation | null;
  onConfirmAction?: () => Promise<void> | void;
  onCancelConfirm?: () => void;
  messages: VoiceMessageItem[];
  setMessages: React.Dispatch<React.SetStateAction<VoiceMessageItem[]>>;
  fallbackThinking: boolean;
  fallbackSpeaking: boolean;
  muted: boolean;
  onToggleMute: () => void;
}

/**
 * Clean 4-bar acoustic wave emblem (replaces any microphone icon across UI)
 */
export const LiveWaveIcon: React.FC<{ active?: boolean; className?: string }> = ({
  active = false,
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
    <rect
      x="3"
      y={active ? "7" : "9"}
      width="2.6"
      height={active ? "10" : "6"}
      rx="1.3"
      fill="currentColor"
      className={active ? "animate-pulse" : ""}
    />
    <rect
      x="8.2"
      y={active ? "3" : "6"}
      width="2.6"
      height={active ? "18" : "12"}
      rx="1.3"
      fill="currentColor"
      className={active ? "animate-pulse" : ""}
      style={{ animationDelay: "120ms" }}
    />
    <rect
      x="13.4"
      y={active ? "5" : "4"}
      width="2.6"
      height={active ? "14" : "16"}
      rx="1.3"
      fill="currentColor"
      className={active ? "animate-pulse" : ""}
      style={{ animationDelay: "240ms" }}
    />
    <rect
      x="18.6"
      y={active ? "8" : "9"}
      width="2.6"
      height={active ? "8" : "6"}
      rx="1.3"
      fill="currentColor"
      className={active ? "animate-pulse" : ""}
      style={{ animationDelay: "360ms" }}
    />
  </svg>
);

function downsampleFloat32ToInt16Base64(input: Float32Array, inputSampleRate: number): string {
  const targetRate = 16000;
  let samples: Float32Array;
  if (Math.abs(inputSampleRate - targetRate) < 100) {
    samples = input;
  } else {
    const ratio = inputSampleRate / targetRate;
    const outLen = Math.max(1, Math.round(input.length / ratio));
    samples = new Float32Array(outLen);
    for (let i = 0; i < outLen; i++) {
      const start = Math.floor(i * ratio);
      const end = Math.min(input.length, Math.floor((i + 1) * ratio));
      let sum = 0;
      let count = 0;
      for (let j = start; j < end; j++) {
        sum += input[j];
        count++;
      }
      samples[i] = count > 0 ? sum / count : input[Math.min(start, input.length - 1)] || 0;
    }
  }

  const int16 = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }

  const bytes = new Uint8Array(int16.buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const LiveVoiceOrbHUD: React.FC<LiveVoiceOrbHUDProps> = ({
  open,
  onClose,
  authToken,
  activeTab,
  screenContext,
  pendingVoiceImageUrl,
  onClearPendingImage,
  onVoiceImageSelect,
  voiceImageUploading,
  onUiAction,
  onFallbackTextCommand,
  pendingConfirm,
  onConfirmAction,
  onCancelConfirm,
  messages,
  setMessages,
  fallbackThinking,
  fallbackSpeaking,
  muted,
  onToggleMute,
}) => {
  const [liveStatus, setLiveStatus] = useState<"connecting" | "listening" | "speaking" | "paused" | "fallback">("connecting");
  const [liveUserDraft, setLiveUserDraft] = useState("");
  const [liveAssistantDraft, setLiveAssistantDraft] = useState("");
  const [textInput, setTextInput] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [micPaused, setMicPaused] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const outputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const outputGainRef = useRef<GainNode | null>(null);
  const outputAnalyserRef = useRef<AnalyserNode | null>(null);
  const inputAnalyserRef = useRef<AnalyserNode | null>(null);
  const activeSourcesRef = useRef<Set<AudioBufferSourceNode>>(new Set());
  const nextStartTimeRef = useRef<number>(0);

  const micPausedRef = useRef(false);
  const mutedRef = useRef(muted);
  const statusRef = useRef(liveStatus);
  const userDraftRef = useRef("");
  const assistantDraftRef = useRef("");
  const greetedSessionRef = useRef(false);
  const micVolumeRef = useRef(0);
  const speakerVolumeRef = useRef(0);

  useEffect(() => {
    micPausedRef.current = micPaused;
  }, [micPaused]);

  useEffect(() => {
    mutedRef.current = muted;
    if (outputGainRef.current && outputAudioCtxRef.current) {
      outputGainRef.current.gain.setTargetAtTime(muted ? 0 : 1, outputAudioCtxRef.current.currentTime, 0.03);
    }
    if (muted) {
      window.speechSynthesis?.cancel?.();
    }
  }, [muted]);

  useEffect(() => {
    statusRef.current = liveStatus;
  }, [liveStatus]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, liveUserDraft, liveAssistantDraft]);

  const stopQueuedPlayback = useCallback(() => {
    activeSourcesRef.current.forEach((src) => {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // ignore
      }
    });
    activeSourcesRef.current.clear();
    if (outputAudioCtxRef.current) {
      nextStartTimeRef.current = outputAudioCtxRef.current.currentTime;
    } else {
      nextStartTimeRef.current = 0;
    }
    speakerVolumeRef.current = 0;
  }, []);

  const commitDraftsToMessages = useCallback(
    (extraActions?: string[]) => {
      const u = userDraftRef.current.trim();
      const a = assistantDraftRef.current.trim();
      if (!u && !a && (!extraActions || extraActions.length === 0)) return;
      userDraftRef.current = "";
      assistantDraftRef.current = "";
      setLiveUserDraft("");
      setLiveAssistantDraft("");

      setMessages((prev) => {
        const next = [...prev];
        if (u) next.push({ role: "user", text: u });
        if (a || (extraActions && extraActions.length > 0)) {
          next.push({
            role: "assistant",
            text: a || "জি রশিদ ভাই, কাজটি সম্পন্ন করেছি।",
            actions: extraActions && extraActions.length > 0 ? extraActions : undefined,
          });
        }
        return next;
      });
    },
    [setMessages]
  );

  // Push mid-session context updates when tab, project, floor, or uploaded photo changes
  useEffect(() => {
    if (!open) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          contextUpdate: {
            activeTab: screenContext?.activeTab || activeTab,
            selectedProjectId: screenContext?.selectedProjectId || "",
            selectedFloorNum: screenContext?.selectedFloorNum || "",
            uploadedImageUrl: pendingVoiceImageUrl,
          },
        })
      );
    }
  }, [open, activeTab, screenContext?.activeTab, screenContext?.selectedProjectId, screenContext?.selectedFloorNum, pendingVoiceImageUrl]);

  // Connect WebSocket + Audio Pipelines when HUD opens
  useEffect(() => {
    if (!open || !authToken) return;

    let cancelled = false;
    setLiveStatus("connecting");
    setStatusNotice("");
    setMicPaused(false);
    micPausedRef.current = false;
    greetedSessionRef.current = false;

    const cleanupEverything = () => {
      stopQueuedPlayback();
      try {
        processorRef.current?.disconnect();
      } catch {
        // ignore
      }
      processorRef.current = null;
      try {
        micStreamRef.current?.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore
      }
      micStreamRef.current = null;
      try {
        if (inputAudioCtxRef.current && inputAudioCtxRef.current.state !== "closed") {
          void inputAudioCtxRef.current.close();
        }
      } catch {
        // ignore
      }
      inputAudioCtxRef.current = null;
      try {
        if (outputAudioCtxRef.current && outputAudioCtxRef.current.state !== "closed") {
          void outputAudioCtxRef.current.close();
        }
      } catch {
        // ignore
      }
      outputAudioCtxRef.current = null;
      try {
        if (wsRef.current && wsRef.current.readyState !== WebSocket.CLOSED) {
          wsRef.current.close();
        }
      } catch {
        // ignore
      }
      wsRef.current = null;
    };

    const startLiveSession = async () => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const outputCtx = new AudioCtx({ sampleRate: 24000 });
        outputAudioCtxRef.current = outputCtx;
        const gain = outputCtx.createGain();
        gain.gain.value = mutedRef.current ? 0 : 1;
        const outAnalyser = outputCtx.createAnalyser();
        outAnalyser.fftSize = 256;
        gain.connect(outAnalyser);
        outAnalyser.connect(outputCtx.destination);
        outputGainRef.current = gain;
        outputAnalyserRef.current = outAnalyser;
        nextStartTimeRef.current = outputCtx.currentTime;

        const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
        const qs = new URLSearchParams({
          token: authToken,
          activeTab: screenContext?.activeTab || activeTab,
          selectedProjectId: screenContext?.selectedProjectId || "",
          selectedFloorNum: screenContext?.selectedFloorNum ? String(screenContext.selectedFloorNum) : "",
          uploadedImageUrl: pendingVoiceImageUrl || "",
        });
        const ws = new WebSocket(`${wsProto}//${window.location.host}/api/live-voice?${qs.toString()}`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) return;
          // Begin hands-free mic capture immediately
          void startMicStream(ws);
        };

        ws.onmessage = async (ev) => {
          if (cancelled) return;
          let msg: any = {};
          try {
            msg = JSON.parse(ev.data);
          } catch {
            return;
          }

          if (msg.ready) {
            setLiveStatus("listening");
            if (!greetedSessionRef.current) {
              greetedSessionRef.current = true;
              ws.send(JSON.stringify({ greet: true }));
            }
          }

          if (msg.error) {
            setStatusNotice(String(msg.error));
            setLiveStatus("fallback");
            return;
          }

          if (msg.inputTranscript) {
            // If assistant still had uncommited reply from earlier, commit cleanly
            if (assistantDraftRef.current.trim()) {
              commitDraftsToMessages();
            }
            userDraftRef.current = `${userDraftRef.current} ${msg.inputTranscript}`.trim();
            setLiveUserDraft(userDraftRef.current);
          }

          if (msg.outputTranscript) {
            assistantDraftRef.current = `${assistantDraftRef.current}${msg.outputTranscript}`;
            setLiveAssistantDraft(assistantDraftRef.current);
          }

          if (msg.interrupted) {
            stopQueuedPlayback();
            commitDraftsToMessages();
            setLiveStatus(micPausedRef.current ? "paused" : "listening");
          }

          if (msg.audio && outputAudioCtxRef.current && outputGainRef.current) {
            const ctx = outputAudioCtxRef.current;
            if (ctx.state === "suspended") {
              await ctx.resume().catch(() => {});
            }
            const float32 = base64PcmToFloat32(msg.audio);
            const buffer = ctx.createBuffer(1, float32.length, 24000);
            buffer.getChannelData(0).set(float32);

            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(outputGainRef.current);

            const startAt = Math.max(ctx.currentTime + 0.015, nextStartTimeRef.current);
            src.start(startAt);
            nextStartTimeRef.current = startAt + buffer.duration;
            activeSourcesRef.current.add(src);
            setLiveStatus("speaking");

            src.onended = () => {
              activeSourcesRef.current.delete(src);
              if (activeSourcesRef.current.size === 0 && !cancelled) {
                setLiveStatus(micPausedRef.current ? "paused" : "listening");
              }
            };
          }

          if (msg.uiAction) {
            await onUiAction(msg.uiAction);
            commitDraftsToMessages(msg.uiAction.actionsExecuted || []);
          }

          if (msg.turnComplete) {
            commitDraftsToMessages();
            if (activeSourcesRef.current.size === 0) {
              setLiveStatus(micPausedRef.current ? "paused" : "listening");
            }
          }
        };

        ws.onerror = () => {
          if (!cancelled) {
            setStatusNotice("রিয়েল-টাইম লাইভ সংযোগ ব্যর্থ — নিচে লিখে বা দ্রুত বাটনে নির্দেশ দিন।");
            setLiveStatus("fallback");
          }
        };

        ws.onclose = () => {
          if (!cancelled && statusRef.current !== "fallback") {
            setLiveStatus("fallback");
          }
        };
      } catch {
        if (!cancelled) {
          setStatusNotice("অডিও ইঞ্জিন চালু করা যায়নি — নিচে লিখেও কথা বলতে পারেন।");
          setLiveStatus("fallback");
        }
      }
    };

    const startMicStream = async (ws: WebSocket) => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setStatusNotice("এই ব্রাউজারে মাইক্রোফোন অ্যাক্সেস নেই — নিচে লিখে রশিদ আপার সাথে কথা বলুন।");
          return;
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        micStreamRef.current = stream;

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const inputCtx = new AudioCtx({ sampleRate: 16000 });
        inputAudioCtxRef.current = inputCtx;
        if (inputCtx.state === "suspended") {
          await inputCtx.resume().catch(() => {});
        }

        const source = inputCtx.createMediaStreamSource(stream);
        const inAnalyser = inputCtx.createAnalyser();
        inAnalyser.fftSize = 256;
        inputAnalyserRef.current = inAnalyser;

        const processor = inputCtx.createScriptProcessor(2048, 1, 1);
        processorRef.current = processor;

        // Mute local playback loop of mic input cleanly using zero-gain sink
        const zeroGain = inputCtx.createGain();
        zeroGain.gain.value = 0;

        source.connect(inAnalyser);
        inAnalyser.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(inputCtx.destination);

        processor.onaudioprocess = (e) => {
          if (cancelled || micPausedRef.current || ws.readyState !== WebSocket.OPEN) return;
          const ch = e.inputBuffer.getChannelData(0);

          // Compute quick RMS level for orb reaction
          let sumSq = 0;
          for (let i = 0; i < ch.length; i += 4) {
            sumSq += ch[i] * ch[i];
          }
          micVolumeRef.current = Math.min(1, Math.sqrt(sumSq / Math.max(1, ch.length / 4)) * 6.5);

          const base64 = downsampleFloat32ToInt16Base64(ch, inputCtx.sampleRate);
          ws.send(JSON.stringify({ audio: base64 }));
        };
      } catch {
        if (!cancelled) {
          setStatusNotice("অডিও পারমিশন দেওয়া হয়নি — নিচে লিখে রশিদ আপাকে বলুন (উত্তর ফিমেল ভয়েসে আসবে)।");
        }
      }
    };

    void startLiveSession();

    return () => {
      cancelled = true;
      cleanupEverything();
    };
    // Intentionally reconnect only when HUD opens/closes or token resets
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, authToken]);

  // 60FPS Audio-Reactive Fluid Voice Orb (Gemini Live / ChatGPT Voice Mode style)
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const freqData = new Uint8Array(64);
    let phase = 0;

    const renderOrb = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const size = 210;
          if (canvas.width !== size * dpr) {
            canvas.width = size * dpr;
            canvas.height = size * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, size, size);

          // Sample speaker output energy if playing
          let spkEnergy = 0;
          if (outputAnalyserRef.current && (statusRef.current === "speaking" || fallbackSpeaking)) {
            outputAnalyserRef.current.getByteFrequencyData(freqData);
            let sum = 0;
            for (let i = 0; i < freqData.length; i++) sum += freqData[i];
            spkEnergy = Math.min(1, sum / (freqData.length * 140));
          } else if (fallbackSpeaking) {
            spkEnergy = 0.45 + Math.sin(phase * 3.5) * 0.25;
          }
          speakerVolumeRef.current = speakerVolumeRef.current * 0.72 + spkEnergy * 0.28;

          const activeState = fallbackThinking
            ? "thinking"
            : statusRef.current === "speaking" || fallbackSpeaking
            ? "speaking"
            : micPausedRef.current
            ? "paused"
            : "listening";

          const energy =
            activeState === "speaking"
              ? Math.max(0.28, speakerVolumeRef.current)
              : activeState === "thinking"
              ? 0.4
              : activeState === "paused"
              ? 0.04
              : Math.max(0.08, micVolumeRef.current * 0.9);

          phase += 0.032 + energy * 0.055;

          const cx = size / 2;
          const cy = size / 2;
          const baseR = 54 + energy * 14;

          // Outer ambient halo
          const haloGrad = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, baseR * 1.65);
          if (activeState === "speaking") {
            haloGrad.addColorStop(0, "rgba(217, 182, 111, 0.45)");
            haloGrad.addColorStop(0.55, "rgba(244, 114, 182, 0.22)");
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          } else if (activeState === "thinking") {
            haloGrad.addColorStop(0, "rgba(129, 140, 248, 0.45)");
            haloGrad.addColorStop(0.6, "rgba(196, 147, 54, 0.2)");
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          } else if (activeState === "paused") {
            haloGrad.addColorStop(0, "rgba(148, 163, 184, 0.2)");
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          } else {
            haloGrad.addColorStop(0, "rgba(56, 189, 248, 0.42)");
            haloGrad.addColorStop(0.55, "rgba(16, 185, 129, 0.2)");
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          }
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, baseR * 1.65, 0, Math.PI * 2);
          ctx.fill();

          // Concentric organic sound ripples (3 waves)
          for (let layer = 0; layer < 3; layer++) {
            ctx.beginPath();
            const steps = 96;
            const layerRadius = baseR + layer * 8 + energy * (6 + layer * 5);
            for (let i = 0; i <= steps; i++) {
              const angle = (i / steps) * Math.PI * 2;
              const wave1 = Math.sin(angle * (3 + layer) + phase * (layer % 2 === 0 ? 1 : -1.2)) * (3 + energy * 10);
              const wave2 = Math.cos(angle * 5 - phase * 1.7 + layer) * (2 + energy * 6);
              const r = layerRadius + wave1 + wave2;
              const x = cx + Math.cos(angle) * r;
              const y = cy + Math.sin(angle) * r;
              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();
            ctx.strokeStyle =
              activeState === "speaking"
                ? `rgba(251, 191, 36, ${0.42 - layer * 0.11})`
                : activeState === "thinking"
                ? `rgba(167, 139, 250, ${0.42 - layer * 0.11})`
                : activeState === "paused"
                ? `rgba(148, 163, 184, ${0.22 - layer * 0.06})`
                : `rgba(56, 189, 248, ${0.42 - layer * 0.11})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();
          }

          // Core iridescent liquid sphere
          ctx.beginPath();
          const coreSteps = 100;
          for (let i = 0; i <= coreSteps; i++) {
            const angle = (i / coreSteps) * Math.PI * 2;
            const distort =
              Math.sin(angle * 3 + phase * 1.5) * (2.2 + energy * 7) +
              Math.cos(angle * 4 - phase * 1.1) * (1.8 + energy * 5);
            const r = baseR + distort;
            const x = cx + Math.cos(angle) * r;
            const y = cy + Math.sin(angle) * r;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.closePath();

          const coreGrad = ctx.createRadialGradient(
            cx - baseR * 0.28,
            cy - baseR * 0.28,
            baseR * 0.1,
            cx,
            cy,
            baseR * 1.15
          );
          if (activeState === "speaking") {
            coreGrad.addColorStop(0, "#FFFBEB");
            coreGrad.addColorStop(0.38, "#F59E0B");
            coreGrad.addColorStop(0.75, "#EC4899");
            coreGrad.addColorStop(1, "#1E1B4B");
          } else if (activeState === "thinking") {
            coreGrad.addColorStop(0, "#EEF2FF");
            coreGrad.addColorStop(0.42, "#818CF8");
            coreGrad.addColorStop(0.8, "#C49336");
            coreGrad.addColorStop(1, "#0F172A");
          } else if (activeState === "paused") {
            coreGrad.addColorStop(0, "#CBD5E1");
            coreGrad.addColorStop(0.5, "#475569");
            coreGrad.addColorStop(1, "#0F172A");
          } else {
            coreGrad.addColorStop(0, "#F0FDFA");
            coreGrad.addColorStop(0.38, "#38BDF8");
            coreGrad.addColorStop(0.76, "#10B981");
            coreGrad.addColorStop(1, "#0C192C");
          }
          ctx.fillStyle = coreGrad;
          ctx.fill();

          // Glossy specular highlight inside sphere
          const shineGrad = ctx.createRadialGradient(
            cx - baseR * 0.32,
            cy - baseR * 0.34,
            2,
            cx - baseR * 0.22,
            cy - baseR * 0.22,
            baseR * 0.65
          );
          shineGrad.addColorStop(0, "rgba(255,255,255,0.65)");
          shineGrad.addColorStop(1, "rgba(255,255,255,0)");
          ctx.fillStyle = shineGrad;
          ctx.fill();

          ctx.restore();
        }
      }
      rafId = requestAnimationFrame(renderOrb);
    };

    rafId = requestAnimationFrame(renderOrb);
    return () => cancelAnimationFrame(rafId);
  }, [open, fallbackSpeaking, fallbackThinking]);

  const handleOrbTap = () => {
    // If Rashid Apa is speaking, tapping the orb interrupts playback cleanly (like Gemini Live)
    if (liveStatus === "speaking" || activeSourcesRef.current.size > 0 || fallbackSpeaking) {
      stopQueuedPlayback();
      window.speechSynthesis?.cancel?.();
      setMicPaused(false);
      setLiveStatus("listening");
      return;
    }
    // Otherwise toggle pause/resume listening seamlessly
    const nextPaused = !micPaused;
    setMicPaused(nextPaused);
    setLiveStatus(nextPaused ? "paused" : "listening");
  };

  const handleSendText = async (msgText: string) => {
    const clean = msgText.trim();
    if (!clean) return;
    setTextInput("");
    stopQueuedPlayback();

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && liveStatus !== "fallback") {
      setMessages((prev) => [...prev, { role: "user", text: clean }]);
      wsRef.current.send(JSON.stringify({ text: clean }));
    } else {
      await onFallbackTextCommand(clean);
    }
  };

  if (!open) return null;

  const displayStatusText = fallbackThinking
    ? "নির্দেশ কার্যকর হচ্ছে..."
    : liveStatus === "connecting"
    ? "রশিদ আপার সাথে সংযোগ হচ্ছে..."
    : liveStatus === "speaking" || fallbackSpeaking
    ? "রশিদ আপা কথা বলছেন — চাইলে মাঝেই কথা বলতে পারেন"
    : micPaused
    ? "কথা বলা সাময়িক বিরতি — আবার শুরু করতে অর্ব ট্যাপ করুন"
    : liveStatus === "fallback"
    ? "ভয়েস অ্যাসিস্ট্যান্ট প্রস্তুত (ফিমেল ভয়েস সক্রিয়)"
    : "লাইভ শুনছেন... স্বাভাবিকভাবে বাংলায় কথা বলুন";

  return (
    <div className="no-print fixed inset-0 md:inset-auto md:bottom-6 md:right-6 z-50 md:w-[440px] md:h-[640px] w-full h-full bg-[#060B16]/98 md:bg-[#060B16]/95 backdrop-blur-2xl md:border md:border-[#D9B66F]/55 md:rounded-3xl shadow-[0_32px_95px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <div className="px-5 py-4 bg-gradient-to-r from-[#0C1D3A] via-[#0B1528] to-[#070E1C] border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#10B981] to-[#D9B66F] p-[2px] shadow-md">
            <div className="w-full h-full rounded-full bg-[#070E1C] flex items-center justify-center text-[#D9B66F]">
              <LiveWaveIcon active={liveStatus === "listening" || liveStatus === "speaking"} className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-sm font-bold text-white tracking-wide">রশিদ আপা · লাইভ ভয়েস</div>
            <div className="text-[11px] text-[#D9B66F]">
              {liveStatus === "speaking" || fallbackSpeaking
                ? "মিষ্টি নারী কণ্ঠে উত্তর দিচ্ছেন"
                : micPaused
                ? "বিরতি নেওয়া হয়েছে"
                : "রিয়েল-টাইম লাইভ সংলাপ"}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            title={muted ? "শব্দ চালু করুন" : "মিউট করুন"}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-[#D9B66F]" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Live Voice"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Gemini/ChatGPT-Style Fluid Voice Orb Stage */}
      <div className="pt-4 pb-3 px-4 bg-gradient-to-b from-[#091224] via-[#060B16] to-[#050912] flex flex-col items-center justify-center border-b border-white/10">
        <button
          type="button"
          onClick={handleOrbTap}
          title="কথা থামাতে বা বিরতি দিতে ট্যাপ করুন"
          className="relative group focus:outline-none cursor-pointer transition-transform active:scale-95"
        >
          <canvas ref={canvasRef} className="w-[210px] h-[210px] block" />
        </button>
        <div className="mt-1 text-center px-4">
          <div className="text-xs font-medium text-slate-200">{displayStatusText}</div>
          {(liveUserDraft || liveAssistantDraft) && (
            <div className="mt-1.5 text-xs text-[#D9B66F] italic max-w-sm line-clamp-2">
              {liveAssistantDraft ? `“${liveAssistantDraft}”` : `“${liveUserDraft}”`}
            </div>
          )}
        </div>
      </div>

      {/* Live Dialogue Transcript */}
      <div ref={scrollRef} className="flex-1 px-4 py-3 overflow-y-auto space-y-2.5 text-xs bg-[#040810]">
        {messages.map((m, idx) => (
          <div key={idx} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
            <div
              className={`max-w-[88%] px-3.5 py-2.5 rounded-2xl leading-relaxed shadow ${
                m.role === "user"
                  ? "bg-[#C49336] text-[#090E1A] font-semibold rounded-br-none"
                  : "bg-[#0E1A30] text-slate-100 border border-white/10 rounded-bl-none"
              }`}
            >
              {m.text}
            </div>
            {m.actions && m.actions.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {m.actions.map((act, i) => (
                  <span
                    key={i}
                    className="text-[10px] font-mono-tabular px-2.5 py-0.5 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-emerald-300"
                  >
                    ⚡ {act}
                  </span>
                ))}
              </div>
            )}
          </div>
        ))}

        {pendingConfirm && (
          <div className="p-3 rounded-2xl bg-amber-950/75 border border-amber-500/60 space-y-2 text-xs">
            <div className="font-bold text-amber-200 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>নিরাপত্তা অনুমোদন প্রয়োজন</span>
            </div>
            <p className="text-amber-100 leading-relaxed">{pendingConfirm.summary}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void onConfirmAction?.()}
                className="flex-1 min-h-[38px] px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl"
              >
                অনুমোদন ও সম্পন্ন করুন
              </button>
              <button
                type="button"
                onClick={onCancelConfirm}
                className="min-h-[38px] px-3 bg-[#080E1C] border border-white/15 text-slate-300 rounded-xl"
              >
                বাতিল
              </button>
            </div>
          </div>
        )}

        {statusNotice && (
          <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-500/30 rounded-xl p-2.5">
            {statusNotice}
          </div>
        )}
      </div>

      {/* Quick Tap Suggestions */}
      <div className="px-4 py-2 bg-[#070E1C] border-t border-white/10 flex flex-wrap gap-1.5">
        {[
          "আজকের কাজের রিপোর্ট তৈরি করো",
          "ক্যাটালগ ও সাইট সিএমএস খোলো",
          "এই পেজটা PDF এক্সপোর্ট করো",
          "চলমান প্রজেক্ট দেখাও",
        ].map((cmd) => (
          <button
            key={cmd}
            type="button"
            onClick={() => void handleSendText(cmd)}
            className="text-[10px] px-2.5 py-1 rounded-full bg-[#102B4E]/80 hover:bg-[#173B6B] border border-white/10 text-slate-200 transition-colors"
          >
            {cmd}
          </button>
        ))}
      </div>

      {pendingVoiceImageUrl && (
        <div className="mx-3 mt-2 p-2 rounded-xl bg-[#102B4E] border border-[#D9B66F]/60 flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <img src={pendingVoiceImageUrl} alt="Attached" className="w-9 h-7 object-cover rounded border border-[#C49336]" />
            <span className="text-[#D9B66F] font-semibold truncate">ছবি সংযুক্ত — বলুন কোথায় দেবো</span>
          </div>
          <button type="button" onClick={onClearPendingImage} className="text-slate-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Gemini/ChatGPT Bottom Controls — Zero Mic Icons */}
      <div className="p-3.5 border-t border-white/10 bg-[#060B16] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleOrbTap}
            className={`px-3.5 py-2 rounded-full text-[11px] font-semibold inline-flex items-center gap-2 border transition-colors ${
              micPaused
                ? "bg-slate-800 hover:bg-slate-700 text-slate-200 border-white/15"
                : "bg-sky-950/70 hover:bg-sky-900/70 text-sky-200 border-sky-400/35"
            }`}
          >
            <LiveWaveIcon active={!micPaused} className="w-3.5 h-3.5" />
            <span>{micPaused ? "কথা আবার শুরু করুন" : liveStatus === "speaking" ? "থামান" : "বিরতি দিন"}</span>
          </button>

          <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] text-[#D9B66F] hover:text-white font-semibold px-2.5 py-1.5 rounded-full bg-white/5 border border-white/10">
            <ImagePlus className="w-3.5 h-3.5" />
            <span>{voiceImageUploading ? "আপলোড হচ্ছে..." : "ছবি দিন"}</span>
            <input type="file" accept="image/*" onChange={onVoiceImageSelect} className="hidden" />
          </label>

          <button
            type="button"
            onClick={onClose}
            title="লাইভ কল শেষ করুন"
            className="px-3.5 py-2 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center gap-1.5 shadow"
          >
            <PhoneOff className="w-3.5 h-3.5" />
            <span>শেষ করুন</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSendText(textInput);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="কথা বলুন অথবা এখানে বাংলায় লিখুন..."
            className="flex-1 px-3.5 py-2.5 bg-[#0D1628] border border-white/15 rounded-2xl text-xs text-white focus:border-[#C49336] focus:outline-none"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || fallbackThinking}
            aria-label="Send message"
            className="p-2.5 rounded-2xl bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-40 text-[#090E1A] shadow"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
