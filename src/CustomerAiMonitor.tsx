import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  Volume2,
  VolumeX,
  PhoneOff,
  X,
  Send,
  Monitor,
  CheckCircle2,
  ArrowRight,
  ExternalLink,
  ZoomIn,
  ShieldCheck,
  RotateCcw,
  FileText,
  Printer,
  Calculator,
  Sparkles,
} from "lucide-react";
import { LiveWaveIcon } from "./LiveVoiceOrbHUD";

interface CustomerAiMonitorProps {
  catalogItems: any[];
  onNavigate: (path: string) => void;
}

export interface CustomerChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
  category?: string;
  timestamp?: string;
}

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

function normalizeFilterCategory(rawCat: string): string {
  const s = String(rawCat || "").trim().toLowerCase();
  if (s === "all" || s.includes("সব") || s.includes("সকল")) return "All";
  if (s.includes("kitchen") || s.includes("balcony") || s.includes("কিচেন") || s.includes("রান্না")) return "Kitchen";
  if (
    s.includes("living") ||
    s.includes("dining") ||
    s.includes("drawing") ||
    s.includes("ড্রয়িং") ||
    s.includes("ড্রয়িং") ||
    s.includes("লিভিং") ||
    s.includes("মার্বেল")
  ) {
    return "Living";
  }
  if (s.includes("stair") || s.includes("সিঁড়ি") || s.includes("সিঁড়ি")) return "Staircase";
  if (s.includes("washroom") || s.includes("bath") || s.includes("ওয়াশরুম") || s.includes("ওয়াশরুম") || s.includes("বাথরুম")) {
    return "Washroom";
  }
  return "Washroom";
}

function matchesVisualCategory(item: any, filter: string): boolean {
  if (!item) return false;
  if (!filter || filter === "All") return true;
  const norm = normalizeFilterCategory(filter);
  if (norm === "All") return true;

  const haystack = `${item.category || ""} ${item.roomType || ""} ${item.titleBn || ""} ${item.titleEn || ""}`.toLowerCase();

  if (norm === "Washroom") {
    return /washroom|bath|toilet|grout|বাথরুম|ওয়াশরুম|ওয়াশরুম|গ্রাউট/.test(haystack);
  }
  if (norm === "Living") {
    return /living|dining|drawing|bedroom|lobby|marble|porcelain|ড্রয়িং|ড্রয়িং|ডাইনিং|লিভিং|বেডরুম|লবি|মার্বেল/.test(haystack);
  }
  if (norm === "Kitchen") {
    return /kitchen|balcony|subway|veranda|কিচেন|রান্নাঘর|ব্যালকনি|বারান্দা/.test(haystack);
  }
  if (norm === "Staircase") {
    return /stair|step|nosing|granite|সিঁড়ি|সিঁড়ি|ধাপ/.test(haystack);
  }
  return true;
}

const FILTER_TABS = [
  { id: "All", label: "সকল ডিজাইন" },
  { id: "Washroom", label: "ওয়াশরুম" },
  { id: "Living", label: "লিভিং ও ডাইনিং" },
  { id: "Kitchen", label: "কিচেন ও ব্যালকনি" },
  { id: "Staircase", label: "সিঁড়ি" },
];

export const CustomerAiMonitor: React.FC<CustomerAiMonitorProps> = ({ catalogItems, onNavigate }) => {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [liveStatus, setLiveStatus] = useState<"connecting" | "listening" | "speaking" | "paused" | "fallback">("connecting");
  const [busy, setBusy] = useState(false);
  const [fallbackSpeaking, setFallbackSpeaking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [micPaused, setMicPaused] = useState(false);
  const [fallbackListening, setFallbackListening] = useState(false);

  const [activeTabMobile, setActiveTabMobile] = useState<"orb" | "monitor">("orb");
  const [activeVisualFilter, setActiveVisualFilter] = useState<string>("Washroom");
  const [spotlightItemId, setSpotlightItemId] = useState<string>("");
  const [selectedZoomItem, setSelectedZoomItem] = useState<any>(null);
  const [estimatedSqFt, setEstimatedSqFt] = useState<number>(120);
  const [liveMonitorNote, setLiveMonitorNote] = useState<string>("");
  const [monitorSyncPulse, setMonitorSyncPulse] = useState(false);

  const [liveUserDraft, setLiveUserDraft] = useState("");
  const [liveAssistantDraft, setLiveAssistantDraft] = useState("");
  const [statusNotice, setStatusNotice] = useState("");
  const [showCatalogPdf, setShowCatalogPdf] = useState(false);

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

  const recognitionRef = useRef<any>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const fallbackAnalyserRef = useRef<AnalyserNode | null>(null);

  const mutedRef = useRef(false);
  const micPausedRef = useRef(false);
  const liveStatusRef = useRef(liveStatus);
  const fallbackSpeakingRef = useRef(false);
  const userDraftRef = useRef("");
  const assistantDraftRef = useRef("");
  const greetedSessionRef = useRef(false);
  const micVolumeRef = useRef(0);

  const [messages, setMessages] = useState<CustomerChatMessage[]>([
    {
      id: "m-init",
      role: "assistant",
      text: "আসসালামু আলাইকুম! আমি ইরা — রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস এর ভার্চুয়াল ডিজাইন কনসালটেন্ট। শ্রদ্ধেয় মোঃ রশিদ স্যারের তত্ত্বাবধানে আপনার ওয়াশরুম, কিচেন, ড্রয়িং বা সিঁড়ির কোন ডিজাইন দেখতে চান বলুন, সাথে সাথে অন-স্ক্রিন মনিটরে দেখিয়ে দিচ্ছি!",
      category: "Washroom",
      timestamp: "এখনই",
    },
  ]);

  const currentVisuals = useMemo(() => {
    const matched = catalogItems.filter((item) => matchesVisualCategory(item, activeVisualFilter));
    return matched.length > 0 ? matched : catalogItems;
  }, [catalogItems, activeVisualFilter]);

  const spotlightItem = useMemo(() => {
    if (spotlightItemId) {
      const exact = catalogItems.find((c) => String(c.id).toUpperCase() === spotlightItemId.toUpperCase());
      if (exact) return exact;
    }
    return currentVisuals[0] || catalogItems[0] || null;
  }, [catalogItems, currentVisuals, spotlightItemId]);

  useEffect(() => {
    liveStatusRef.current = liveStatus;
  }, [liveStatus]);

  useEffect(() => {
    fallbackSpeakingRef.current = fallbackSpeaking;
  }, [fallbackSpeaking]);

  useEffect(() => {
    micPausedRef.current = micPaused;
  }, [micPaused]);

  useEffect(() => {
    mutedRef.current = muted;
    if (outputGainRef.current && outputAudioCtxRef.current) {
      outputGainRef.current.gain.setTargetAtTime(muted ? 0 : 1, outputAudioCtxRef.current.currentTime, 0.03);
    }
    if (muted) {
      if (currentAudioRef.current) {
        try {
          currentAudioRef.current.pause();
          currentAudioRef.current.currentTime = 0;
        } catch {
          // ignore
        }
      }
      if ("speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
      setFallbackSpeaking(false);
    }
  }, [muted]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, liveUserDraft, liveAssistantDraft, busy]);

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
  }, []);

  const stopFallbackAudio = useCallback(() => {
    if (currentAudioRef.current) {
      try {
        currentAudioRef.current.pause();
        currentAudioRef.current.currentTime = 0;
      } catch {
        // ignore
      }
      currentAudioRef.current = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
    setFallbackSpeaking(false);
    fallbackSpeakingRef.current = false;
  }, []);

  const stopFallbackVoiceInput = useCallback(() => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    setFallbackListening(false);
  }, []);

  const commitDraftsToMessages = useCallback(() => {
    const u = userDraftRef.current.trim();
    const a = assistantDraftRef.current.trim();
    if (!u && !a) return;
    userDraftRef.current = "";
    assistantDraftRef.current = "";
    setLiveUserDraft("");
    setLiveAssistantDraft("");

    setMessages((prev) => {
      const next = [...prev];
      if (u) {
        next.push({ id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role: "user", text: u, timestamp: "এখনই" });
      }
      if (a) {
        next.push({ id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role: "assistant", text: a, timestamp: "এখনই" });
      }
      return next;
    });
  }, []);

  const applyMonitorUpdate = useCallback(
    (payload: {
      category?: string;
      focusItemId?: string;
      monitorNote?: string;
      estimatedSqFt?: number;
      openPdf?: boolean;
    }) => {
      if (payload.category) {
        const norm = normalizeFilterCategory(payload.category);
        setActiveVisualFilter(norm);
        if (!payload.focusItemId) {
          const firstMatch = catalogItems.find((item) => matchesVisualCategory(item, norm));
          if (firstMatch) setSpotlightItemId(firstMatch.id);
        }
      }
      if (payload.focusItemId) {
        setSpotlightItemId(payload.focusItemId);
      }
      if (payload.monitorNote) {
        setLiveMonitorNote(payload.monitorNote);
      }
      if (typeof payload.estimatedSqFt === "number" && payload.estimatedSqFt > 0) {
        setEstimatedSqFt(Math.min(50000, Math.max(10, Math.round(payload.estimatedSqFt))));
      }
      if (payload.openPdf) {
        setShowCatalogPdf(true);
      }
      setSelectedZoomItem(null);
      setMonitorSyncPulse(true);
      setTimeout(() => setMonitorSyncPulse(false), 1600);
    },
    [catalogItems]
  );

  const fallbackSpeechSynthesis = useCallback((text: string) => {
    if (mutedRef.current || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "bn-BD";
      utter.rate = 1.0;
      utter.pitch = 1.15;

      utter.onstart = () => {
        setFallbackSpeaking(true);
        fallbackSpeakingRef.current = true;
      };
      utter.onend = () => {
        setFallbackSpeaking(false);
        fallbackSpeakingRef.current = false;
      };
      utter.onerror = () => {
        setFallbackSpeaking(false);
        fallbackSpeakingRef.current = false;
      };

      const voices = window.speechSynthesis.getVoices?.() || [];
      const femaleVoice =
        voices.find(
          (v) =>
            /bn/i.test(v.lang) &&
            /female|tanisha|kalpana|heera|nisha|priya|google বাংলা|bashundhara|sabina|aoede/i.test(v.name)
        ) ||
        voices.find((v) => /bn/i.test(v.lang) && !/male|pradeep|hemant|biswajit/i.test(v.name)) ||
        voices.find((v) => /female|woman|aoede|samantha|victoria/i.test(v.name));

      if (femaleVoice) utter.voice = femaleVoice;
      window.speechSynthesis.speak(utter);
    } catch {
      setFallbackSpeaking(false);
      fallbackSpeakingRef.current = false;
    }
  }, []);

  const playFemaleVoice = useCallback(
    (text: string, audioBase64?: string | null) => {
      if (mutedRef.current) return;
      stopFallbackAudio();

      if (audioBase64) {
        try {
          const audio = new Audio("data:audio/wav;base64," + audioBase64);
          currentAudioRef.current = audio;

          try {
            const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
            if (!outputAudioCtxRef.current || outputAudioCtxRef.current.state === "closed") {
              outputAudioCtxRef.current = new AudioCtx({ sampleRate: 24000 });
            }
            if (outputAudioCtxRef.current.state === "suspended") {
              void outputAudioCtxRef.current.resume().catch(() => {});
            }
            const analyser = outputAudioCtxRef.current.createAnalyser();
            analyser.fftSize = 128;
            fallbackAnalyserRef.current = analyser;

            const source = outputAudioCtxRef.current.createMediaElementSource(audio);
            source.connect(analyser);
            analyser.connect(outputAudioCtxRef.current.destination);
          } catch {
            // ignore analyser error
          }

          setFallbackSpeaking(true);
          fallbackSpeakingRef.current = true;

          audio.onended = () => {
            setFallbackSpeaking(false);
            fallbackSpeakingRef.current = false;
          };
          audio.onerror = () => {
            setFallbackSpeaking(false);
            fallbackSpeakingRef.current = false;
          };

          const playPromise = audio.play();
          if (playPromise !== undefined) {
            playPromise.catch(() => {
              setFallbackSpeaking(false);
              fallbackSpeakingRef.current = false;
              fallbackSpeechSynthesis(text);
            });
          }
          return;
        } catch {
          // fallback below
        }
      }

      fallbackSpeechSynthesis(text);
    },
    [stopFallbackAudio, fallbackSpeechSynthesis]
  );

  // Sync manual UI clicks on filter/tile back to active WebSocket session so Ira knows what's on monitor
  const pushCustomerContextToLive = useCallback((cat: string, focusedTitle?: string) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(
          JSON.stringify({
            customerContext: {
              category: cat,
              focusedItemTitle: focusedTitle || "",
            },
          })
        );
      } catch {
        // ignore
      }
    }
  }, []);

  // Open & Auto-Start Live Bidirectional WebSocket + Hands-free Mic (Zero extra tap — identical to Admin LiveVoiceOrbHUD)
  useEffect(() => {
    if (!open) return;

    let cancelled = false;
    setLiveStatus("connecting");
    setStatusNotice("");
    setMicPaused(false);
    micPausedRef.current = false;
    greetedSessionRef.current = false;

    const cleanupEverything = () => {
      stopQueuedPlayback();
      stopFallbackAudio();
      stopFallbackVoiceInput();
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

    const ensureOutputPipeline = async () => {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!outputAudioCtxRef.current || outputAudioCtxRef.current.state === "closed") {
        outputAudioCtxRef.current = new AudioCtx({ sampleRate: 24000 });
      }
      const outputCtx = outputAudioCtxRef.current;
      if (outputCtx.state === "suspended") {
        await outputCtx.resume().catch(() => {});
      }
      const gain = outputCtx.createGain();
      gain.gain.value = mutedRef.current ? 0 : 1;
      const outAnalyser = outputCtx.createAnalyser();
      outAnalyser.fftSize = 256;
      gain.connect(outAnalyser);
      outAnalyser.connect(outputCtx.destination);
      outputGainRef.current = gain;
      outputAnalyserRef.current = outAnalyser;
      nextStartTimeRef.current = outputCtx.currentTime;
    };

    const startMicStream = async (ws: WebSocket) => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          setStatusNotice("এই ব্রাউজারে মাইক্রোফোন সাপোর্ট নেই — নিচে লিখেও ইরার সাথে কথা বলতে পারেন।");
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

        const zeroGain = inputCtx.createGain();
        zeroGain.gain.value = 0;

        source.connect(inAnalyser);
        inAnalyser.connect(processor);
        processor.connect(zeroGain);
        zeroGain.connect(inputCtx.destination);

        processor.onaudioprocess = (e) => {
          if (cancelled || micPausedRef.current || ws.readyState !== WebSocket.OPEN) return;
          const ch = e.inputBuffer.getChannelData(0);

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
          setStatusNotice("মাইক্রোফোন অনুমতি দেওয়া হয়নি — নিচে লিখে বা দ্রুত বাটনে ইরাকে জিজ্ঞেস করুন।");
        }
      }
    };

    const startCustomerLiveSession = async () => {
      try {
        await ensureOutputPipeline();

        const wsProto = window.location.protocol === "https:" ? "wss:" : "ws:";
        const qs = new URLSearchParams({
          mode: "customer",
          monitorCategory: activeVisualFilter,
        });
        const ws = new WebSocket(`${wsProto}//${window.location.host}/api/live-voice?${qs.toString()}`);
        wsRef.current = ws;

        ws.onopen = () => {
          if (cancelled) return;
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
            if (!greetedSessionRef.current && !mutedRef.current) {
              greetedSessionRef.current = true;
              handleReplayVoice(messages[0]?.text || "");
            }
            return;
          }

          if (msg.inputTranscript) {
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

          if (msg.uiAction?.customerMonitor) {
            applyMonitorUpdate(msg.uiAction.customerMonitor);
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
            setLiveStatus("fallback");
            if (!greetedSessionRef.current && !mutedRef.current) {
              greetedSessionRef.current = true;
              handleReplayVoice(messages[0]?.text || "");
            }
          }
        };

        ws.onclose = () => {
          if (!cancelled && liveStatusRef.current !== "fallback") {
            setLiveStatus("fallback");
          }
        };
      } catch {
        if (!cancelled) {
          setLiveStatus("fallback");
        }
      }
    };

    void startCustomerLiveSession();

    return () => {
      cancelled = true;
      cleanupEverything();
    };
    // Intentionally connect only when modal opens or closes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 60FPS Audio-Reactive Fluid Voice Orb Canvas Renderer (Identical to Admin LiveVoiceOrbHUD)
  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const freqData = new Uint8Array(64);
    let phase = 0;

    let smoothBass = 0;
    let smoothLowMid = 0;
    let smoothMid = 0;
    let smoothHighMid = 0;
    let smoothTreble = 0;
    let prevEnergy = 0;
    let shockwaveCooldown = 0;

    interface ShockwaveRing {
      radius: number;
      maxRadius: number;
      opacity: number;
      speed: number;
      lineWidth: number;
    }
    const shockwaves: ShockwaveRing[] = [];

    const particles = Array.from({ length: 14 }).map((_, i) => ({
      angle: (i / 14) * Math.PI * 2,
      speed: 0.007 + (i % 3) * 0.004,
      baseDist: 54 + (i % 4) * 7,
      size: 1.1 + (i % 3) * 0.6,
      phaseOffset: i * 0.48,
    }));

    const renderOrb = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          const dpr = window.devicePixelRatio || 1;
          const size = 190;
          if (canvas.width !== size * dpr) {
            canvas.width = size * dpr;
            canvas.height = size * dpr;
          }
          ctx.save();
          ctx.scale(dpr, dpr);
          ctx.clearRect(0, 0, size, size);

          const isSpk = liveStatusRef.current === "speaking" || fallbackSpeakingRef.current;
          const isBusy = busy;
          const isPaused = micPausedRef.current || mutedRef.current;
          const isListening =
            (liveStatusRef.current === "listening" || fallbackListening) && !isPaused;

          let hasActiveAudio = false;
          if (isSpk && outputAnalyserRef.current) {
            outputAnalyserRef.current.getByteFrequencyData(freqData);
            hasActiveAudio = true;
          } else if (isSpk && fallbackAnalyserRef.current) {
            fallbackAnalyserRef.current.getByteFrequencyData(freqData);
            hasActiveAudio = true;
          } else if (isListening && inputAnalyserRef.current) {
            inputAnalyserRef.current.getByteFrequencyData(freqData);
            hasActiveAudio = true;
          } else {
            freqData.fill(0);
          }

          let rawBass = 0;
          let rawLowMid = 0;
          let rawMid = 0;
          let rawHighMid = 0;
          let rawTreble = 0;

          if (hasActiveAudio) {
            let bSum = 0;
            for (let i = 1; i <= 6; i++) bSum += freqData[i] || 0;
            rawBass = bSum / (6 * 255);

            let lmSum = 0;
            for (let i = 7; i <= 16; i++) lmSum += freqData[i] || 0;
            rawLowMid = lmSum / (10 * 255);

            let mSum = 0;
            for (let i = 17; i <= 32; i++) mSum += freqData[i] || 0;
            rawMid = mSum / (16 * 255);

            let hmSum = 0;
            for (let i = 33; i <= 46; i++) hmSum += freqData[i] || 0;
            rawHighMid = hmSum / (14 * 255);

            let trSum = 0;
            for (let i = 47; i <= 62; i++) trSum += freqData[i] || 0;
            rawTreble = trSum / (16 * 255);
          } else if (isSpk) {
            const synth = 0.44 + Math.sin(phase * 4.0) * 0.26;
            rawBass = synth * 0.85;
            rawLowMid = synth * 0.95;
            rawMid = synth * 1.0;
            rawHighMid = synth * 0.65;
            rawTreble = synth * 0.45;
          } else if (isBusy) {
            const brainwave = 0.36 + Math.sin(phase * 2.5) * 0.18;
            rawBass = brainwave * 0.6;
            rawLowMid = brainwave * 0.75;
            rawMid = brainwave * 0.9;
            rawHighMid = brainwave * 0.5;
            rawTreble = brainwave * 0.3;
          }

          smoothBass = smoothBass * 0.72 + rawBass * 0.28;
          smoothLowMid = smoothLowMid * 0.7 + rawLowMid * 0.3;
          smoothMid = smoothMid * 0.68 + rawMid * 0.32;
          smoothHighMid = smoothHighMid * 0.65 + rawHighMid * 0.35;
          smoothTreble = smoothTreble * 0.62 + rawTreble * 0.38;

          const activeState = isBusy
            ? "thinking"
            : isSpk
            ? "speaking"
            : isPaused
            ? "paused"
            : "listening";

          const totalEnergy =
            activeState === "speaking"
              ? Math.max(0.24, smoothBass * 0.35 + smoothMid * 0.45 + smoothTreble * 0.2)
              : activeState === "thinking"
              ? 0.38
              : activeState === "paused"
              ? 0.04
              : Math.max(0.1, smoothBass * 0.3 + smoothMid * 0.5 + micVolumeRef.current * 0.6);

          phase += 0.034 + totalEnergy * 0.055;

          const cx = size / 2;
          const cy = size / 2;
          const baseR = 48 + totalEnergy * 12 + smoothBass * 7;

          if (
            totalEnergy - prevEnergy > 0.12 &&
            totalEnergy > 0.36 &&
            shockwaveCooldown <= 0 &&
            shockwaves.length < 4
          ) {
            shockwaves.push({
              radius: baseR + 2,
              maxRadius: baseR * (1.75 + smoothBass * 0.5),
              opacity: 0.85,
              speed: 1.3 + smoothBass * 1.7,
              lineWidth: 2.0,
            });
            shockwaveCooldown = 14;
          }
          if (shockwaveCooldown > 0) shockwaveCooldown--;
          prevEnergy = totalEnergy;

          const haloGrad = ctx.createRadialGradient(cx, cy, baseR * 0.35, cx, cy, baseR * 1.7);
          if (activeState === "speaking") {
            haloGrad.addColorStop(0, `rgba(245, 158, 11, ${0.4 + smoothBass * 0.3})`);
            haloGrad.addColorStop(0.55, `rgba(244, 114, 182, ${0.2 + smoothMid * 0.2})`);
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          } else if (activeState === "thinking") {
            haloGrad.addColorStop(0, "rgba(129, 140, 248, 0.45)");
            haloGrad.addColorStop(0.6, "rgba(196, 147, 54, 0.2)");
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          } else if (activeState === "paused") {
            haloGrad.addColorStop(0, "rgba(148, 163, 184, 0.18)");
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          } else {
            haloGrad.addColorStop(0, `rgba(56, 189, 248, ${0.4 + smoothMid * 0.3})`);
            haloGrad.addColorStop(0.55, `rgba(16, 185, 129, ${0.2 + smoothBass * 0.2})`);
            haloGrad.addColorStop(1, "rgba(7, 13, 25, 0)");
          }
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(cx, cy, baseR * 1.7, 0, Math.PI * 2);
          ctx.fill();

          for (let i = shockwaves.length - 1; i >= 0; i--) {
            const sw = shockwaves[i];
            sw.radius += sw.speed;
            sw.opacity *= 0.945;
            if (sw.radius >= sw.maxRadius || sw.opacity <= 0.02) {
              shockwaves.splice(i, 1);
              continue;
            }
            ctx.beginPath();
            ctx.arc(cx, cy, sw.radius, 0, Math.PI * 2);
            ctx.strokeStyle =
              activeState === "speaking"
                ? `rgba(251, 191, 36, ${sw.opacity * 0.7})`
                : activeState === "thinking"
                ? `rgba(167, 139, 250, ${sw.opacity * 0.7})`
                : `rgba(56, 189, 248, ${sw.opacity * 0.7})`;
            ctx.lineWidth = Math.max(0.6, sw.lineWidth * (sw.opacity / 0.85));
            ctx.stroke();
          }

          const rippleConfigs = [
            { baseOffset: 5 + smoothBass * 8, lobes: 3, speedMult: 1.1, amp: 2.5 + smoothBass * 12, lineWidth: 1.8, freqSampleOffset: 2, alphaSpeaking: 0.55, alphaListening: 0.5 },
            { baseOffset: 13 + smoothLowMid * 12, lobes: 4, speedMult: -1.3, amp: 3.5 + smoothLowMid * 14, lineWidth: 1.6, freqSampleOffset: 10, alphaSpeaking: 0.48, alphaListening: 0.44 },
            { baseOffset: 22 + smoothMid * 15, lobes: 6, speedMult: 1.5, amp: 3.5 + smoothMid * 16, lineWidth: 1.4, freqSampleOffset: 22, alphaSpeaking: 0.42, alphaListening: 0.38 },
            { baseOffset: 31 + smoothHighMid * 17, lobes: 10, speedMult: -1.8, amp: 2.2 + smoothHighMid * 10, lineWidth: 1.1, freqSampleOffset: 36, alphaSpeaking: 0.35, alphaListening: 0.3 },
            { baseOffset: 40 + smoothTreble * 19, lobes: 16, speedMult: 2.2, amp: 1.4 + smoothTreble * 8, lineWidth: 0.85, freqSampleOffset: 52, alphaSpeaking: 0.28, alphaListening: 0.24 },
          ];

          for (let layer = 0; layer < rippleConfigs.length; layer++) {
            const cfg = rippleConfigs[layer];
            const steps = 84;
            ctx.beginPath();

            const layerR = baseR + cfg.baseOffset;
            for (let i = 0; i <= steps; i++) {
              const angle = (i / steps) * Math.PI * 2;
              const binIdx = Math.min(
                63,
                Math.max(0, cfg.freqSampleOffset + Math.floor(Math.abs(Math.sin(angle * 2 + phase * 0.4)) * 8))
              );
              const freqVal = (freqData[binIdx] || 0) / 255;

              const waveLobe = Math.sin(angle * cfg.lobes + phase * cfg.speedMult) * cfg.amp;
              const freqRipple = freqVal * (5 + layer * 2.5) * (totalEnergy * 1.5);
              const microShimmer = Math.cos(angle * (cfg.lobes * 2) - phase * 2.5) * (1.1 + smoothTreble * 2.5);

              const r = layerR + waveLobe + freqRipple + microShimmer;
              const x = cx + Math.cos(angle) * r;
              const y = cy + Math.sin(angle) * r;

              if (i === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
            }
            ctx.closePath();

            if (activeState === "speaking") {
              const strkGrad = ctx.createLinearGradient(cx - layerR, cy - layerR, cx + layerR, cy + layerR);
              strkGrad.addColorStop(0, `rgba(251, 191, 36, ${cfg.alphaSpeaking})`);
              strkGrad.addColorStop(0.5, `rgba(244, 114, 182, ${cfg.alphaSpeaking * 0.85})`);
              strkGrad.addColorStop(1, `rgba(217, 182, 111, ${cfg.alphaSpeaking * 0.7})`);
              ctx.strokeStyle = strkGrad;
            } else if (activeState === "thinking") {
              ctx.strokeStyle = `rgba(167, 139, 250, ${cfg.alphaSpeaking * 0.9})`;
            } else if (activeState === "paused") {
              ctx.strokeStyle = "rgba(148, 163, 184, 0.16)";
            } else {
              const strkGrad = ctx.createLinearGradient(cx - layerR, cy - layerR, cx + layerR, cy + layerR);
              strkGrad.addColorStop(0, `rgba(56, 189, 248, ${cfg.alphaListening})`);
              strkGrad.addColorStop(0.6, `rgba(16, 185, 129, ${cfg.alphaListening * 0.85})`);
              strkGrad.addColorStop(1, `rgba(14, 165, 233, ${cfg.alphaListening * 0.7})`);
              ctx.strokeStyle = strkGrad;
            }

            ctx.lineWidth = cfg.lineWidth;
            ctx.stroke();
          }

          for (let i = 0; i < particles.length; i++) {
            const p = particles[i];
            p.angle += p.speed * (1 + totalEnergy * 2.2);

            const pDist =
              baseR +
              15 +
              (i % 5) * 7 +
              smoothMid * 12 +
              Math.sin(p.angle * 3 + phase + p.phaseOffset) * (smoothBass * 7);

            const px = cx + Math.cos(p.angle) * pDist;
            const py = cy + Math.sin(p.angle) * pDist;
            const pSize = p.size * (1 + smoothTreble * 1.4 + smoothMid * 0.7);

            ctx.beginPath();
            ctx.arc(px, py, pSize, 0, Math.PI * 2);
            ctx.fillStyle =
              activeState === "speaking"
                ? `rgba(254, 240, 138, ${0.4 + smoothTreble * 0.5})`
                : activeState === "thinking"
                ? "rgba(199, 210, 254, 0.45)"
                : activeState === "paused"
                ? "rgba(148, 163, 184, 0.2)"
                : `rgba(186, 230, 253, ${0.4 + smoothMid * 0.5})`;
            ctx.fill();
          }

          ctx.beginPath();
          const coreSteps = 90;
          for (let i = 0; i <= coreSteps; i++) {
            const angle = (i / coreSteps) * Math.PI * 2;
            const binIdx = Math.min(31, Math.floor(Math.abs(Math.sin(angle * 3 + phase * 0.5)) * 28));
            const freqN = (freqData[binIdx] || 0) / 255;

            const distort =
              Math.sin(angle * 3 + phase * 1.5) * (2 + smoothBass * 7) +
              Math.cos(angle * 4 - phase * 1.1) * (1.5 + smoothMid * 5) +
              freqN * 3.5 * totalEnergy;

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

          const shineGrad = ctx.createRadialGradient(
            cx - baseR * 0.32,
            cy - baseR * 0.34,
            2,
            cx - baseR * 0.22,
            cy - baseR * 0.22,
            baseR * 0.65
          );
          shineGrad.addColorStop(0, "rgba(255,255,255,0.7)");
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
  }, [open, busy, fallbackListening]);

  // Fallback SpeechRecognition for browsers when WS is in fallback mode
  const startFallbackVoiceInput = () => {
    stopFallbackAudio();
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setStatusNotice("আপনার ব্রাউজারে স্পিচ রিকগনিশন সাপোর্ট নেই। অনুগ্রহ করে নিচে লিখে পাঠান।");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = "bn-BD";
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onstart = () => {
        setFallbackListening(true);
        setStatusNotice("শুনছি... স্বাভাবিকভাবে বাংলায় আপনার পছন্দের কথা বলুন।");
      };
      rec.onresult = (e: any) => {
        let currentTranscript = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          currentTranscript += e.results[i][0].transcript;
        }
        setLiveUserDraft(currentTranscript);
        if (e.results[0]?.isFinal) {
          const finalVal = currentTranscript.trim();
          if (finalVal) {
            setLiveUserDraft("");
            void handleSend(finalVal);
          }
        }
      };
      rec.onerror = () => {
        setFallbackListening(false);
        setLiveUserDraft("");
      };
      rec.onend = () => {
        setFallbackListening(false);
      };

      recognitionRef.current = rec;
      rec.start();
    } catch {
      setFallbackListening(false);
    }
  };

  // End Call / Cut Call ("কাইটা দেওয়া")
  const handleCutCall = useCallback(() => {
    stopQueuedPlayback();
    stopFallbackAudio();
    stopFallbackVoiceInput();
    try {
      wsRef.current?.close();
    } catch {
      // ignore
    }
    try {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
    } catch {
      // ignore
    }
    setLiveUserDraft("");
    setLiveAssistantDraft("");
    setBusy(false);
    setSelectedZoomItem(null);
    setOpen(false);
  }, [stopQueuedPlayback, stopFallbackAudio, stopFallbackVoiceInput]);

  // Tap Orb to interrupt or pause/resume listening seamlessly (identical to Admin HUD)
  const handleOrbTap = () => {
    if (liveStatus === "speaking" || activeSourcesRef.current.size > 0 || fallbackSpeaking) {
      stopQueuedPlayback();
      stopFallbackAudio();
      setMicPaused(false);
      if (liveStatus !== "fallback") setLiveStatus("listening");
      return;
    }
    const nextPaused = !micPaused;
    setMicPaused(nextPaused);
    if (nextPaused) {
      stopFallbackVoiceInput();
      if (liveStatus !== "fallback") setLiveStatus("paused");
      setStatusNotice("কথা বলা সাময়িক বিরতি দেওয়া হয়েছে। আবার শুরু করতে অর্ব ট্যাপ করুন।");
    } else {
      if (liveStatus !== "fallback") setLiveStatus("listening");
      setStatusNotice("");
    }
  };

  // Send text command or quick chip
  const handleSend = async (userText: string) => {
    const clean = userText.trim();
    if (!clean || busy) return;
    setInput("");
    setLiveUserDraft("");
    stopQueuedPlayback();
    stopFallbackAudio();
    stopFallbackVoiceInput();

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && liveStatus !== "fallback") {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, role: "user", text: clean, timestamp: "এখনই" },
      ]);
      wsRef.current.send(JSON.stringify({ text: clean }));
      return;
    }

    // Fallback HTTP endpoint + voice TTS
    const userMsgId = `u-${Date.now()}`;
    const nextMsgs: CustomerChatMessage[] = [
      ...messages,
      { id: userMsgId, role: "user", text: clean, timestamp: "এখনই" },
    ];
    setMessages(nextMsgs);
    setBusy(true);
    setStatusNotice("ইরা ডিজাইন মনিটর ও পরামর্শ তৈরি করছেন...");

    try {
      const res = await fetch("/api/public/customer-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: clean,
          history: messages.slice(-5).map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      if (!res.ok) throw new Error(`Server returned ${res.status}`);

      const data = await res.json();
      const replyText = data.reply || "জি, আপনার জন্য সেরা টাইলস ও মার্বেলের বিস্তারিত অন-স্ক্রিন মনিটরে দেখুন।";
      const cat = normalizeFilterCategory(data.category || "Washroom");
      const audioBase64 = data.audioBase64 || null;

      applyMonitorUpdate({
        category: cat,
        focusItemId: data.focusItemId,
        monitorNote: data.monitorNote,
        estimatedSqFt: data.estimatedSqFt,
        openPdf: Boolean(data.openPdf),
      });

      const assistantMsg: CustomerChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: replyText,
        category: cat,
        timestamp: "এখনই",
      };

      setMessages([...nextMsgs, assistantMsg]);
      setStatusNotice("");
      playFemaleVoice(replyText, audioBase64);
    } catch {
      const fallbackReply =
        "জি, আপনার প্রশ্নের উত্তর ও সংশ্লিষ্ট টাইলসের বাস্তব ছবি অন-স্ক্রিন মনিটরে প্রদর্শিত হচ্ছে। বিস্তারিত দেখতে বড় ছবিতে ট্যাপ করুন।";
      setMessages([
        ...nextMsgs,
        {
          id: `a-err-${Date.now()}`,
          role: "assistant",
          text: fallbackReply,
          category: activeVisualFilter,
          timestamp: "এখনই",
        },
      ]);
      setStatusNotice("");
      playFemaleVoice(fallbackReply, null);
    } finally {
      setBusy(false);
    }
  };

  const handleReplayVoice = (msgText: string) => {
    if (!msgText) return;
    if (muted) setMuted(false);
    fetch("/api/voice-tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: msgText }),
    })
      .then((r) => r.json())
      .then((d) => {
        playFemaleVoice(msgText, d.audioBase64);
      })
      .catch(() => {
        playFemaleVoice(msgText, null);
      });
  };

  // Unlock browser AudioContext synchronously inside user tap so zero extra click is required
  const handleLauncherOpen = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx({ sampleRate: 24000 });
      outputAudioCtxRef.current = ctx;
      if (ctx.state === "suspended") {
        void ctx.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
    setOpen(true);
  };

  const displayStatusText = busy
    ? "পরামর্শ ও ডিজাইন প্রস্তুত হচ্ছে..."
    : muted
    ? "🔇 অডিও মিউট করা — কেউ শুনতে পাবে না"
    : liveStatus === "connecting"
    ? "ইরার লাইভ ভয়েস ও মনিটর সংযোগ হচ্ছে..."
    : liveStatus === "speaking" || fallbackSpeaking
    ? "ইরা কথা বলছেন — চাইলে মাঝেই কথা বলতে পারেন"
    : micPaused
    ? "সাময়িক বিরতি — পুনরায় শুরু করতে অর্ব ট্যাপ করুন"
    : liveStatus === "fallback"
    ? fallbackListening
      ? "শুনছি... বাংলায় আপনার পছন্দের কথা বলুন"
      : "ভয়েস অ্যাসিস্ট্যান্ট প্রস্তুত · কথা বলুন বা নিচে লিখুন"
    : "লাইভ শুনছেন... কোনো ট্যাপ ছাড়াই বাংলায় কথা বলুন";

  const activeRate = Number(spotlightItem?.pricePerSqFt || 165);
  const estimatedMaterialTotal = estimatedSqFt * activeRate;

  if (!open) {
    return (
      <div className="no-print fixed bottom-20 right-5 z-40 flex items-center gap-3">
        <button
          type="button"
          onClick={handleLauncherOpen}
          aria-label="Open Ira Live Voice Agent & Design Monitor"
          className="group relative pl-3.5 pr-5 py-3 rounded-2xl bg-gradient-to-r from-[#0B1224] via-[#0E2442] to-[#142B4E] hover:from-[#121B30] hover:to-[#1C3660] text-white font-bold text-xs flex items-center gap-3.5 shadow-[0_16px_50px_rgba(11,18,36,0.85)] border border-[#D6AE55]/80 transition-all hover:scale-105 active:scale-95"
        >
          <div className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 animate-ping" />
          <div className="relative w-10 h-10 rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#10B981] to-[#D6AE55] p-[2px] flex items-center justify-center shadow-lg">
            <div className="w-full h-full rounded-full bg-[#070E1C] flex items-center justify-center text-[#D6AE55]">
              <LiveWaveIcon active className="w-5 h-5" />
            </div>
          </div>
          <div className="text-left leading-tight">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <span>ইরা · লাইভ ভয়েস</span>
              <span className="text-[9px] px-1.5 py-0.5 bg-[#D6AE55] text-[#080E1C] rounded-full font-mono font-bold">
                ডিজাইন মনিটর
              </span>
            </div>
            <div className="text-[10px] text-[#D6AE55] mt-0.5">ট্যাপ করলেই সরাসরি কথা ও ডিজাইন চালু</div>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="no-print fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 animate-in fade-in duration-200">
      <div className="bg-[#060B16] border border-[#D6AE55]/60 rounded-3xl w-full max-w-6xl h-[94vh] shadow-[0_32px_100px_rgba(0,0,0,0.95)] flex flex-col overflow-hidden relative">
        {/* Top Luxury Header matching Admin LiveVoiceOrbHUD */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#0C1D3A] via-[#0B1528] to-[#070E1C] border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[#38BDF8] via-[#10B981] to-[#D9B66F] p-[2px] shadow-lg shrink-0">
              <div className="w-full h-full rounded-full bg-[#070E1C] flex items-center justify-center text-[#D9B66F]">
                <LiveWaveIcon
                  active={liveStatus === "listening" || liveStatus === "speaking" || fallbackSpeaking || busy}
                  className="w-5 h-5"
                />
              </div>
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white tracking-wide flex items-center gap-2 truncate">
                <span>ইরা · লাইভ ভয়েস ও অন-স্ক্রিন মনিটর</span>
                <span className="text-[10px] px-2 py-0.5 bg-emerald-950/90 text-emerald-300 border border-emerald-500/40 rounded-full shrink-0 font-mono">
                  {liveStatus === "fallback" ? "প্রস্তুত" : "লাইভ অটো"}
                </span>
              </div>
              <div className="text-[11px] text-[#D9B66F] truncate flex items-center gap-1.5">
                <span>{displayStatusText}</span>
                {muted && (
                  <span className="text-rose-400 font-semibold px-1.5 py-0.2 bg-rose-950/80 rounded border border-rose-500/40 text-[9px]">
                    মিউট সক্রিয়
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Privacy Mute + Cut Call + Close */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              title={muted ? "সাউন্ড চালু করুন" : "প্রাইভেসি মিউট করুন (যাতে কেউ শুনতে না পারে)"}
              className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-all ${
                muted
                  ? "bg-rose-950/90 border-rose-500 text-rose-300 shadow-[0_0_15px_rgba(244,63,94,0.4)]"
                  : "bg-[#121B30] border-white/10 text-emerald-300 hover:text-white hover:bg-[#1A2644]"
              }`}
            >
              {muted ? (
                <>
                  <VolumeX className="w-4 h-4 text-rose-400" />
                  <span className="hidden sm:inline">মিউট সক্রিয়</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-emerald-400" />
                  <span className="hidden sm:inline">সাউন্ড চালু</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleCutCall}
              title="কল শেষ করুন / কাইটা দিন"
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-500 hover:to-rose-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md transition-all active:scale-95"
            >
              <PhoneOff className="w-4 h-4" />
              <span className="hidden sm:inline">কল শেষ করুন</span>
            </button>

            <button
              type="button"
              onClick={handleCutCall}
              aria-label="Close"
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="lg:hidden flex items-center border-b border-white/10 bg-[#070E1C] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTabMobile("orb")}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-all ${
              activeTabMobile === "orb"
                ? "border-[#D6AE55] text-[#D6AE55] bg-white/5"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <LiveWaveIcon active={activeTabMobile === "orb"} className="w-4 h-4" />
            <span>লাইভ ভয়েস অর্ব</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTabMobile("monitor")}
            className={`flex-1 py-2.5 text-xs font-bold flex items-center justify-center gap-2 border-b-2 transition-all ${
              activeTabMobile === "monitor"
                ? "border-[#D6AE55] text-[#D6AE55] bg-white/5"
                : "border-transparent text-slate-400 hover:text-white"
            }`}
          >
            <Monitor className="w-4 h-4" />
            <span>ডিজাইন মনিটর ({currentVisuals.length})</span>
            {monitorSyncPulse && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
          </button>
        </div>

        {/* Dual Pane Body */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* LEFT PANE: Hands-Free Live Voice Orb HUD & Transcript */}
          <div
            className={`lg:col-span-5 border-r border-white/10 flex flex-col bg-[#050912] overflow-hidden ${
              activeTabMobile === "monitor" ? "hidden lg:flex" : "flex"
            }`}
          >
            {/* Audio-Reactive Voice Orb Stage */}
            <div className="pt-3 pb-2.5 px-4 bg-gradient-to-b from-[#0C1D3A] via-[#070F1E] to-[#050912] flex flex-col items-center justify-center border-b border-white/10 shrink-0 relative">
              <button
                type="button"
                onClick={handleOrbTap}
                title="কথা থামাতে বা সাময়িক বিরতি দিতে ট্যাপ করুন"
                className="relative group focus:outline-none cursor-pointer transition-transform active:scale-95"
              >
                <canvas ref={canvasRef} className="w-[190px] h-[190px] block" />
              </button>

              <div className="mt-0.5 text-center px-4">
                <div className="text-xs font-medium text-slate-200">{displayStatusText}</div>
                {(liveUserDraft || liveAssistantDraft) && (
                  <div className="mt-1 text-xs text-[#D9B66F] italic line-clamp-2">
                    {liveAssistantDraft ? `“${liveAssistantDraft}”` : `“${liveUserDraft}”`}
                  </div>
                )}
              </div>

              {statusNotice && (
                <div className="mt-2 text-[11px] text-amber-300 bg-amber-950/60 border border-amber-500/40 rounded-xl px-3 py-1.5 max-w-sm text-center">
                  {statusNotice}
                </div>
              )}
            </div>

            {/* Live Dialogue Transcript */}
            <div ref={scrollRef} className="flex-1 px-4 py-3 overflow-y-auto space-y-3 text-xs bg-[#040810]">
              {messages.map((m) => (
                <div key={m.id} className={`flex flex-col ${m.role === "user" ? "items-end" : "items-start"}`}>
                  <div className="text-[10px] text-slate-400 mb-0.5 px-1 flex items-center gap-1.5">
                    <span>{m.role === "user" ? "আপনি (কাস্টমার)" : "ইরা (ভয়েস কনসালটেন্ট)"}</span>
                    <span className="text-[9px] text-slate-500">{m.timestamp || ""}</span>
                  </div>
                  <div
                    className={`p-3.5 rounded-2xl max-w-[88%] leading-relaxed shadow-lg ${
                      m.role === "user"
                        ? "bg-[#C49336] text-[#090E1A] font-semibold rounded-br-none"
                        : "bg-[#0E1A30] text-slate-100 border border-white/10 rounded-bl-none"
                    }`}
                  >
                    <div>{m.text}</div>
                    {m.role === "assistant" && (
                      <div className="mt-2 pt-1.5 border-t border-white/10 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleReplayVoice(m.text)}
                          className="inline-flex items-center gap-1 text-[10px] text-[#D6AE55] hover:text-white font-medium"
                          title="এই উত্তরটি আবার ভয়েসে শুনুন"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ভয়েস আবার শুনুন</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTabMobile("monitor")}
                          className="lg:hidden text-[10px] text-sky-300 hover:text-sky-200 flex items-center gap-1"
                        >
                          <span>মনিটরে ছবি দেখুন</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Quick Context Chips */}
            <div className="p-2.5 bg-[#070D1A] border-t border-white/10 flex flex-wrap gap-1.5 shrink-0">
              {[
                "মোঃ রশিদ স্যার সম্পর্কে বলো",
                "আমার ওয়াশরুমে কি টাইলস লাগাবো?",
                "কিচেন ও ব্যালকনি ডিজাইন দেখাও",
                "ড্রয়িং রুম মার্বেল ফিনিশ কেমন হবে?",
                "ডিজাইন ও দর PDF এক্সপোর্ট দাও",
              ].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSend(chip)}
                  className="px-2.5 py-1 rounded-full bg-[#102B4E]/80 hover:bg-[#173B6B] border border-white/10 text-[10px] text-slate-200 transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Bottom Controls — Zero Mic Icon */}
            <div className="p-3 border-t border-white/10 bg-[#060B16] space-y-2 shrink-0">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleOrbTap}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                    micPaused
                      ? "bg-slate-800 text-slate-200 border-white/15"
                      : "bg-sky-950/70 text-sky-200 border-sky-400/35"
                  }`}
                >
                  <LiveWaveIcon active={!micPaused} className="w-3.5 h-3.5" />
                  <span>{micPaused ? "কথা শুরু করুন" : liveStatus === "speaking" || fallbackSpeaking ? "কথা থামান" : "বিরতি দিন"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors ${
                    muted
                      ? "bg-rose-950/80 border-rose-500 text-rose-300"
                      : "bg-white/5 border-white/10 text-slate-300 hover:text-white"
                  }`}
                >
                  {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                  <span>{muted ? "মিউট করা আছে" : "সাউন্ড মিউট"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleCutCall}
                  title="কল কাইটা দিন"
                  className="px-3 py-1.5 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white text-[11px] font-semibold inline-flex items-center gap-1 shadow"
                >
                  <PhoneOff className="w-3.5 h-3.5" />
                  <span>কাইটা দিন</span>
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend(input);
                }}
                className="flex items-center gap-2"
              >
                {liveStatus === "fallback" && (
                  <button
                    type="button"
                    onClick={fallbackListening ? stopFallbackVoiceInput : startFallbackVoiceInput}
                    title={fallbackListening ? "শোনা থামান" : "বাংলায় বলুন"}
                    className={`min-h-[42px] min-w-[42px] rounded-2xl flex items-center justify-center border transition-all ${
                      fallbackListening
                        ? "bg-rose-600 text-white border-rose-400 animate-pulse"
                        : "bg-[#0E1A30] text-[#D9B66F] border-white/15 hover:bg-[#162747]"
                    }`}
                  >
                    <LiveWaveIcon active={fallbackListening} className="w-4 h-4" />
                  </button>
                )}

                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="মুখে বলুন অথবা বাংলায় লিখে ইরাকে প্রশ্ন করুন..."
                  className="flex-1 min-h-[42px] px-3.5 py-2 bg-[#0D1628] border border-white/15 rounded-2xl text-xs text-white focus:border-[#C49336] focus:outline-none placeholder:text-slate-500"
                />

                <button
                  type="submit"
                  disabled={!input.trim() || busy}
                  aria-label="Send message"
                  className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-2xl bg-[#C49336] hover:bg-[#D9B66F] disabled:opacity-40 text-[#090E1A] font-bold shadow"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>

          {/* RIGHT PANE: Real-Time On-Screen Design Monitor */}
          <div
            className={`lg:col-span-7 flex flex-col bg-[#070E1C] overflow-hidden ${
              activeTabMobile === "orb" ? "hidden lg:flex" : "flex"
            }`}
          >
            {/* Top Monitor Bar */}
            <div className="p-3 bg-[#0B1224] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
              <div className="flex items-center gap-2 text-[#D6AE55] font-bold">
                <Monitor className="w-4 h-4 text-[#D6AE55]" />
                <span>অন-স্ক্রিন রিয়েল-টাইম ডিজাইন মনিটর</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto">
                {FILTER_TABS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setActiveVisualFilter(cat.id);
                      const first = catalogItems.find((item) => matchesVisualCategory(item, cat.id));
                      setSpotlightItemId(first?.id || "");
                      setSelectedZoomItem(null);
                      pushCustomerContextToLive(cat.id, first?.titleBn);
                    }}
                    className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap ${
                      activeVisualFilter === cat.id
                        ? "bg-[#D6AE55] text-[#080E1C] shadow"
                        : "bg-[#121B30] text-slate-300 hover:text-white border border-white/10"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scrollable Monitor Workspace */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4">
              {/* Top Monitor Action Banner */}
              <div
                className={`p-3 rounded-2xl border flex flex-wrap items-center justify-between gap-3 transition-all ${
                  monitorSyncPulse
                    ? "bg-gradient-to-r from-[#13325E] via-[#173F73] to-[#122647] border-[#D6AE55] shadow-[0_0_25px_rgba(214,174,85,0.3)]"
                    : "bg-gradient-to-r from-[#0C1D3A] via-[#0E274A] to-[#121B30] border-[#D6AE55]/30"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate">
                      {FILTER_TABS.find((f) => f.id === activeVisualFilter)?.label || activeVisualFilter} প্রিভিউ মনিটর চালু
                    </span>
                  </div>
                  <div className="text-[11px] text-[#A7B2C7] mt-0.5 line-clamp-1">
                    {liveMonitorNote || "ইরার সাথে কথা বলার সাথে সাথে ম্যাচিং টাইলস ছবি, সাইজ ও বাজেট এখানে আপডেট হচ্ছে"}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowCatalogPdf(true)}
                    className="px-3 py-1.5 bg-[#102B4E] hover:bg-[#173B6B] border border-[#D6AE55]/60 text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                    title="অন-স্ক্রিন ডিজাইন ক্যাটালগ ও কোটেশন PDF এক্সপোর্ট করুন"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#D6AE55]" />
                    <span>PDF এক্সপোর্ট</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleCutCall();
                      onNavigate("/catalog");
                    }}
                    className="px-3 py-1.5 bg-[#D6AE55] hover:bg-[#E2C070] text-[#080E1C] text-xs font-bold rounded-xl inline-flex items-center gap-1.5"
                  >
                    <span>সকল ডিজাইন</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* PRIMARY LIVE MONITOR DISPLAY STAGE (Always Spotlighted) */}
              {spotlightItem && (
                <div className="rounded-2xl bg-[#040811] border-2 border-[#D6AE55]/60 overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
                  {/* Monitor Bezel Strip */}
                  <div className="px-3.5 py-2 bg-[#0B1528] border-b border-white/10 flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-2 font-bold text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      <span>ON-SCREEN LIVE MONITOR · {spotlightItem.roomType || spotlightItem.category}</span>
                    </div>
                    <div className="flex items-center gap-2 text-[#D6AE55] font-mono">
                      <span>{spotlightItem.id}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedZoomItem(spotlightItem)}
                        className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-white text-[10px] inline-flex items-center gap-1"
                      >
                        <ZoomIn className="w-3 h-3" />
                        <span>জুম ভিউ</span>
                      </button>
                    </div>
                  </div>

                  {/* Monitor Split Visual + Technical & Live Cost Panel */}
                  <div className="grid grid-cols-1 md:grid-cols-12">
                    <div
                      className="md:col-span-6 relative h-56 md:h-64 bg-black cursor-pointer group"
                      onClick={() => setSelectedZoomItem(spotlightItem)}
                    >
                      <img
                        src={spotlightItem.imageUrl}
                        alt={spotlightItem.titleBn}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />
                      <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-full bg-black/75 border border-[#D6AE55]/50 text-[#D6AE55] text-[10px] font-bold flex items-center gap-1">
                        <Sparkles className="w-3 h-3" />
                        <span>{spotlightItem.tileSize}</span>
                      </div>
                      <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-end justify-between gap-2">
                        <div>
                          <div className="text-[10px] text-emerald-300 font-semibold">{spotlightItem.finish}</div>
                          <div className="text-xs font-bold text-white line-clamp-1">{spotlightItem.titleBn}</div>
                        </div>
                        <span className="px-2 py-1 rounded-lg bg-[#D6AE55] text-[#080E1C] text-xs font-extrabold shrink-0">
                          ৳{Number(spotlightItem.pricePerSqFt).toLocaleString()}/বর্গফুট
                        </span>
                      </div>
                    </div>

                    <div className="md:col-span-6 p-3.5 bg-[#091224] flex flex-col justify-between space-y-3 text-xs">
                      <div className="space-y-2">
                        <div className="text-sm font-bold text-white leading-snug">{spotlightItem.titleBn}</div>
                        <div className="flex flex-wrap gap-1.5 text-[10px]">
                          <span className="px-2 py-0.5 rounded bg-white/10 text-slate-200">
                            গ্রেড: {spotlightItem.materialGrade || "RAK / DBL / Akij"}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-300 leading-relaxed bg-[#060B16] p-2.5 rounded-xl border border-white/10">
                          <strong className="text-[#D6AE55]">রশিদ স্যারের সাইট গাইড:</strong>{" "}
                          {liveMonitorNote || spotlightItem.suggestionBn}
                        </p>
                      </div>

                      {/* Real-Time Room Sq.Ft Estimator */}
                      <div className="p-2.5 rounded-xl bg-[#0C1D3A]/80 border border-[#D6AE55]/40 space-y-2">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-[#D6AE55] flex items-center gap-1">
                            <Calculator className="w-3.5 h-3.5" />
                            <span>তাৎক্ষণিক রুম বাজেট হিসাব</span>
                          </span>
                          <span className="text-white font-mono font-bold">{estimatedSqFt} বর্গফুট</span>
                        </div>
                        <input
                          type="range"
                          min={25}
                          max={2500}
                          step={5}
                          value={estimatedSqFt}
                          onChange={(e) => setEstimatedSqFt(Number(e.target.value))}
                          className="w-full accent-[#D6AE55] cursor-pointer"
                        />
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-300">আনুমানিক মেটেরিয়াল + ফিক্সিং:</span>
                          <span className="text-emerald-300 font-bold text-xs">
                            ৳ {estimatedMaterialTotal.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          handleCutCall();
                          onNavigate("/quote");
                        }}
                        className="w-full min-h-[38px] py-2 bg-gradient-to-r from-[#C49336] to-[#D9B66F] hover:brightness-105 text-[#090E1A] text-xs font-bold rounded-xl flex items-center justify-center gap-1.5 shadow"
                      >
                        <span>এই ডিজাইনে অফিশিয়াল কোটেশন নিন</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Enlarged Lightbox if Zoom View clicked */}
              {selectedZoomItem && (
                <div className="p-4 rounded-2xl bg-[#0B1528] border border-[#D6AE55]/80 space-y-3 relative shadow-2xl">
                  <button
                    type="button"
                    onClick={() => setSelectedZoomItem(null)}
                    className="absolute top-3 right-3 p-1.5 rounded-xl bg-black/60 text-white hover:bg-black/90"
                  >
                    <X className="w-4 h-4" />
                  </button>
                  <div className="text-xs font-bold text-[#D6AE55] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>বড় প্রিভিউ · {selectedZoomItem.titleEn || selectedZoomItem.titleBn}</span>
                  </div>
                  <div className="h-72 rounded-xl overflow-hidden bg-black border border-white/10">
                    <img
                      src={selectedZoomItem.imageUrl}
                      alt={selectedZoomItem.titleBn}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              )}

              {/* Interactive Thumbnail Catalog Grid (Switches Monitor Stage Immediately) */}
              <div>
                <div className="text-[11px] font-bold text-slate-300 mb-2 flex items-center justify-between">
                  <span>এই ক্যাটাগরির আরও ডিজাইন ({currentVisuals.length}টি) — ট্যাপ করলেই মনিটরে বড় হবে</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {currentVisuals.map((item: any) => {
                    const isActive = spotlightItem?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        onClick={() => {
                          setSpotlightItemId(item.id);
                          setLiveMonitorNote(item.suggestionBn || "");
                          pushCustomerContextToLive(activeVisualFilter, item.titleBn);
                        }}
                        className={`cursor-pointer bg-[#0B1224] rounded-2xl overflow-hidden shadow-xl flex flex-col group transition-all border ${
                          isActive
                            ? "border-[#D6AE55] ring-2 ring-[#D6AE55]/30"
                            : "border-white/15 hover:border-[#D6AE55]/60"
                        }`}
                      >
                        <div className="relative h-36 overflow-hidden bg-slate-900">
                          <img
                            src={item.imageUrl}
                            alt={item.titleBn}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-[#080E1C]/90 text-[10px] font-bold text-[#D6AE55] border border-[#D6AE55]/40">
                            {item.category} · {item.tileSize}
                          </div>
                          {isActive && (
                            <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[9px] font-bold">
                              মনিটরে চলছে
                            </div>
                          )}
                        </div>

                        <div className="p-3 flex-1 flex flex-col justify-between space-y-1.5">
                          <div>
                            <div className="text-xs font-bold text-white line-clamp-1">{item.titleBn}</div>
                            <div className="text-[11px] text-[#D6AE55] font-semibold mt-0.5">
                              ৳ {Number(item.pricePerSqFt).toLocaleString()} / বর্গফুট · {item.finish}
                            </div>
                          </div>
                          <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed">{item.suggestionBn}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ON-SCREEN PDF EXPORT MODAL FOR CUSTOMER CONSULTATION */}
      {showCatalogPdf && (
        <div className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="print-only-sheet bg-white text-slate-900 rounded-2xl max-w-3xl w-full p-6 md:p-8 shadow-2xl space-y-5 relative overflow-hidden">
            <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
              <div className="text-sm font-bold text-[#102B4E]">ইরা · ডিজাইন ও আনুমানিক দর PDF রিপোর্ট</div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3.5 py-2 bg-[#102B4E] hover:bg-[#173B6B] text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>প্রিন্ট / Save as PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowCatalogPdf(false)}
                  className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
                >
                  বন্ধ করুন
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#C49336] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#102B4E]">রশিদ টাইলস অ্যান্ড ফ্লোরিং সলিউশনস</h2>
                <p className="text-xs text-slate-600">স্বত্বাধিকারী: মোঃ রশিদ আহমেদ স্যার · অম্বিকাপুর, ফরিদপুর · +8801721942124</p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <div className="font-bold text-slate-800">{activeVisualFilter} ডিজাইন গাইড</div>
                <div>{new Date().toLocaleDateString("bn-BD")}</div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-[#102B4E] text-white">
                    <th className="px-3 py-2 border border-slate-300">ডিজাইন ও শিরোনাম</th>
                    <th className="px-3 py-2 border border-slate-300">সাইজ ও ফিনিশ</th>
                    <th className="px-3 py-2 border border-slate-300">দর (৳/বর্গফুট)</th>
                    <th className="px-3 py-2 border border-slate-300">বৈশিষ্ট্য</th>
                  </tr>
                </thead>
                <tbody>
                  {(currentVisuals.length > 0 ? currentVisuals : catalogItems.slice(0, 6)).map((item: any, idx: number) => (
                    <tr key={item.id} className={idx % 2 === 0 ? "bg-white" : "bg-slate-50"}>
                      <td className="px-3 py-2 border border-slate-300 font-semibold text-slate-900">{item.titleBn}</td>
                      <td className="px-3 py-2 border border-slate-300">
                        {item.tileSize} · {item.finish}
                      </td>
                      <td className="px-3 py-2 border border-slate-300 font-bold text-[#102B4E]">
                        ৳ {Number(item.pricePerSqFt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 border border-slate-300 text-slate-700">{item.suggestionBn}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-3 bg-amber-50 border border-[#C49336]/50 rounded-lg text-xs text-slate-800">
              <strong>ভার্চুয়াল কনসালটেন্ট (ইরা):</strong> মোঃ রশিদ স্যারের তত্ত্বাবধানে শতভাগ নিখুঁত লেভেলিং, অ্যান্টি-লিকেজ ওয়াটারপ্রুফিং ও প্রিমিয়াম ফিনিশিংয়ের নিশ্চয়তা। আনুমানিক {estimatedSqFt} বর্গফুটের সম্ভাব্য বাজেট: ৳{estimatedMaterialTotal.toLocaleString()}। সরাসরি পরামর্শের জন্য কল করুন: +8801721942124।
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
