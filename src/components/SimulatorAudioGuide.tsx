import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  Loader2,
  Pause,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';

export interface AudioGuideStep {
  id: string;
  title: string;
  spokenText: string;
}

export interface SimulatorAudioGuideProps {
  moduleLabel: string;
  steps: AudioGuideStep[];
  bitcoinComparison: string;
}

type VoiceEngine = 'natural' | 'browser';

export function SimulatorAudioGuide({
  moduleLabel,
  steps,
  bitcoinComparison,
}: SimulatorAudioGuideProps) {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [engine, setEngine] = useState<VoiceEngine>('natural');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState<boolean>(false);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [rate, setRate] = useState<number>(1.0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const playbackSessionRef = useRef<number>(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const browserDelayTimerRef = useRef<number | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const audioUrlCacheRef = useRef<Map<string, string>>(new Map());
  const stepCardRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const allSteps: AudioGuideStep[] = useMemo(
    () => [
      ...steps,
      {
        id: 'bitcoin-real-comparison',
        title: 'Perbandingan dengan Mekanisme Bitcoin Asli',
        spokenText: bitcoinComparison,
      },
    ],
    [steps, bitcoinComparison]
  );

  const speechSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  useEffect(() => {
    if (!speechSupported) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [speechSupported]);

  const preferredBrowserVoice = useMemo(() => {
    if (voices.length === 0) return null;
    const exactId = voices.find((v) => v.lang.toLowerCase() === 'id-id');
    if (exactId) return exactId;
    const anyId = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
    if (anyId) return anyId;
    const ms = voices.find((v) => v.lang.toLowerCase().startsWith('ms'));
    if (ms) return ms;
    return voices.find((v) => v.default) ?? voices[0];
  }, [voices]);

  const hasIndonesianBrowserVoice = useMemo(
    () =>
      voices.some((v) => {
        const l = v.lang.toLowerCase();
        return l.startsWith('id') || l.startsWith('ms');
      }),
    [voices]
  );

  const stopAllPlayback = useCallback(() => {
    playbackSessionRef.current += 1;

    if (browserDelayTimerRef.current !== null) {
      window.clearTimeout(browserDelayTimerRef.current);
      browserDelayTimerRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
      activeAudioRef.current.src = '';
      activeAudioRef.current = null;
    }
    activeUtteranceRef.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    setIsLoadingAudio(false);
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    return () => {
      stopAllPlayback();
      audioUrlCacheRef.current.forEach((url) => URL.revokeObjectURL(url));
      audioUrlCacheRef.current.clear();
    };
  }, [stopAllPlayback]);

  // Update playback rate live on active HTMLAudioElement when rate changes
  useEffect(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.playbackRate = rate;
    }
  }, [rate]);

  const fetchNaturalAudioUrl = useCallback(
    async (text: string, signal?: AbortSignal): Promise<string> => {
      const existing = audioUrlCacheRef.current.get(text);
      if (existing) return existing;

      const response = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal,
      });

      if (!response.ok) {
        let message = 'Gagal memutar suara natural.';
        try {
          const errBody = (await response.json()) as { message?: string };
          if (errBody?.message) message = errBody.message;
        } catch {
          // ignore non-JSON parse failure
        }
        throw new Error(message);
      }

      const blob = await response.blob();
      const objectUrl = URL.createObjectURL(blob);
      audioUrlCacheRef.current.set(text, objectUrl);
      return objectUrl;
    },
    []
  );

  const playNaturalFromIndex = useCallback(
    async (startIndex: number, playbackRate: number) => {
      stopAllPlayback();
      setErrorMsg(null);

      const safeIndex = Math.max(0, Math.min(startIndex, allSteps.length - 1));
      const mySession = playbackSessionRef.current;

      const playOne = async (idx: number) => {
        if (playbackSessionRef.current !== mySession) return;
        if (idx >= allSteps.length) {
          setIsPlaying(false);
          setIsLoadingAudio(false);
          return;
        }

        setActiveIdx(idx);
        const item = allSteps[idx];
        const fullText = `${item.title}. ${item.spokenText}`;

        const controller = new AbortController();
        abortControllerRef.current = controller;

        const hasCached = audioUrlCacheRef.current.has(fullText);
        if (!hasCached) setIsLoadingAudio(true);

        try {
          const url = await fetchNaturalAudioUrl(fullText, controller.signal);
          if (playbackSessionRef.current !== mySession) return;

          setIsLoadingAudio(false);
          const audio = new Audio(url);
          audio.playbackRate = playbackRate;
          activeAudioRef.current = audio;

          audio.onended = () => {
            if (playbackSessionRef.current !== mySession) return;
            void playOne(idx + 1);
          };

          audio.onerror = () => {
            if (playbackSessionRef.current !== mySession) return;
            setIsPlaying(false);
            setIsLoadingAudio(false);
            setErrorMsg('Audio gagal diputar oleh browser. Coba klik putar ulang atau ganti ke Suara Browser.');
          };

          setIsPlaying(true);
          await audio.play();

          // Warm cache for the next step quietly in the background
          if (idx + 1 < allSteps.length) {
            const next = allSteps[idx + 1];
            const nextText = `${next.title}. ${next.spokenText}`;
            if (!audioUrlCacheRef.current.has(nextText)) {
              void fetchNaturalAudioUrl(nextText).catch(() => {});
            }
          }
        } catch (err: unknown) {
          if (playbackSessionRef.current !== mySession) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;

          setIsPlaying(false);
          setIsLoadingAudio(false);
          const msg =
            err instanceof Error
              ? err.message
              : 'Tidak bisa memuat suara natural saat ini.';
          setErrorMsg(msg);
        }
      };

      void playOne(safeIndex);
    },
    [allSteps, fetchNaturalAudioUrl, stopAllPlayback]
  );

  const playBrowserFromIndex = useCallback(
    (startIndex: number, playbackRate: number) => {
      stopAllPlayback();
      setErrorMsg(null);

      const safeIndex = Math.max(0, Math.min(startIndex, allSteps.length - 1));
      setActiveIdx(safeIndex);

      if (!speechSupported) {
        setErrorMsg('Browser ini tidak mendukung Web Speech API. Silakan pakai Suara Natural atau baca transkrip.');
        return;
      }

      const mySession = playbackSessionRef.current;
      setIsPlaying(true);

      const speakOne = (idx: number) => {
        if (playbackSessionRef.current !== mySession) return;
        if (idx >= allSteps.length) {
          activeUtteranceRef.current = null;
          setIsPlaying(false);
          return;
        }

        setActiveIdx(idx);
        const item = allSteps[idx];
        const utterance = new SpeechSynthesisUtterance(
          `${item.title}. ${item.spokenText}`
        );

        // Pin utterance in ref to prevent Chromium/WebKit garbage collection mid-speech
        activeUtteranceRef.current = utterance;

        if (preferredBrowserVoice) {
          utterance.voice = preferredBrowserVoice;
          utterance.lang = preferredBrowserVoice.lang;
        } else {
          utterance.lang = 'id-ID';
        }
        utterance.rate = playbackRate;
        utterance.pitch = 1.0;

        utterance.onend = () => {
          if (playbackSessionRef.current !== mySession) return;
          speakOne(idx + 1);
        };

        utterance.onerror = (event) => {
          if (playbackSessionRef.current !== mySession) return;
          if (event.error === 'canceled' || event.error === 'interrupted') return;
          activeUtteranceRef.current = null;
          setIsPlaying(false);
          setErrorMsg(
            `Browser tidak bisa memutar suara (${event.error}). Gunakan Suara Natural di atas atau baca transkrip langkah.`
          );
        };

        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utterance);
      };

      // Small delay after cancel() avoids the synchronous Chrome bug that silences new utterances
      browserDelayTimerRef.current = window.setTimeout(() => {
        browserDelayTimerRef.current = null;
        speakOne(safeIndex);
      }, 80);
    },
    [allSteps, preferredBrowserVoice, speechSupported, stopAllPlayback]
  );

  const playFromIndex = useCallback(
    (startIndex: number, playbackRate: number, overrideEngine?: VoiceEngine) => {
      const chosen = overrideEngine ?? engine;
      if (chosen === 'natural') {
        void playNaturalFromIndex(startIndex, playbackRate);
      } else {
        playBrowserFromIndex(startIndex, playbackRate);
      }
    },
    [engine, playBrowserFromIndex, playNaturalFromIndex]
  );

  const handleOpenAndPlay = () => {
    if (!isOpen) {
      setIsOpen(true);
      playFromIndex(0, rate);
    } else if (isPlaying || isLoadingAudio) {
      stopAllPlayback();
    } else {
      playFromIndex(activeIdx >= allSteps.length ? 0 : activeIdx, rate);
    }
  };

  const handleEngineSwitch = (nextEngine: VoiceEngine) => {
    if (nextEngine === engine) return;
    const wasActive = isPlaying || isLoadingAudio;
    stopAllPlayback();
    setErrorMsg(null);
    setEngine(nextEngine);
    if (wasActive) {
      playFromIndex(activeIdx, rate, nextEngine);
    }
  };

  const safeActiveIdx = Math.min(activeIdx, Math.max(0, allSteps.length - 1));

  useEffect(() => {
    if (!isOpen || !isPlaying) return;
    const activeEl = stepCardRefs.current[safeActiveIdx];
    activeEl?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [isOpen, isPlaying, safeActiveIdx]);

  return (
    <div className="space-y-3">
      {/* Compact Trigger Button */}
      <div className="flex flex-col items-stretch justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/60 dark:bg-amber-950/30 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center">
        <div className="flex min-w-0 flex-col items-stretch gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <button
            type="button"
            onClick={handleOpenAndPlay}
            aria-expanded={isOpen}
            className={`min-h-[40px] inline-flex w-full items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-center text-xs font-semibold transition-colors whitespace-normal sm:w-auto shrink-0 cursor-pointer ${
              isPlaying || isLoadingAudio
                ? 'bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700'
                : 'bg-amber-700 text-white hover:bg-amber-800'
            }`}
          >
            {isLoadingAudio ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Menyiapkan Suara...</span>
              </>
            ) : isPlaying ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Jeda Penjelasan Suara</span>
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4" aria-hidden="true" />
                <span>Dengarkan Penjelasan Langkah demi Langkah</span>
              </>
            )}
          </button>
          <span className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
            Membacakan alur simulasi yang sedang tampil di layar ({allSteps.length} langkah) dan
            membandingkannya dengan Bitcoin Core asli.
          </span>
        </div>

        {!isOpen ? (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            className="text-xs font-semibold text-amber-900 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Lihat transkrip saja →
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              stopAllPlayback();
              setIsOpen(false);
            }}
            aria-label="Tutup pemandu suara"
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tutup</span>
          </button>
        )}
      </div>

      {/* Expanded Step-by-Step Narration Panel */}
      {isOpen && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
            <div className="space-y-1">
              <div className="text-[11px] font-mono font-semibold text-amber-800 dark:text-amber-300">
                Pemandu Suara &amp; Transkrip · {moduleLabel}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Sumber suara:</span>
                <div
                  role="group"
                  aria-label="Pilih sumber suara"
                  className="inline-flex max-w-full flex-wrap rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-0.5"
                >
                  <button
                    type="button"
                    onClick={() => handleEngineSwitch('natural')}
                    className={`min-w-0 rounded-md px-2.5 py-1 text-[11px] leading-tight font-semibold transition-colors cursor-pointer ${
                      engine === 'natural'
                        ? 'bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Suara Natural (Indonesia)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleEngineSwitch('browser')}
                    className={`min-w-0 rounded-md px-2.5 py-1 text-[11px] leading-tight font-semibold transition-colors cursor-pointer ${
                      engine === 'browser'
                        ? 'bg-white dark:bg-slate-800 text-amber-900 dark:text-amber-200 shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                    }`}
                  >
                    Suara Browser
                  </button>
                </div>
                {engine === 'browser' && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {preferredBrowserVoice
                      ? hasIndonesianBrowserVoice
                        ? `(${preferredBrowserVoice.name})`
                        : `(Tidak ada suara Indonesia di browser; memakai ${preferredBrowserVoice.name})`
                      : '(Menggunakan suara default perangkat)'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={safeActiveIdx <= 0}
                onClick={() => playFromIndex(safeActiveIdx - 1, rate)}
                aria-label="Langkah sebelumnya"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (isPlaying || isLoadingAudio) {
                    stopAllPlayback();
                  } else {
                    playFromIndex(safeActiveIdx, rate);
                  }
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800 cursor-pointer"
              >
                {isLoadingAudio ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Memuat...</span>
                  </>
                ) : isPlaying ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Berhenti</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Putar Langkah {safeActiveIdx + 1}</span>
                  </>
                )}
              </button>

              {(isPlaying || isLoadingAudio) && (
                <button
                  type="button"
                  onClick={stopAllPlayback}
                  aria-label="Hentikan suara"
                  className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Square className="h-3.5 w-3.5" />
                </button>
              )}

              <button
                type="button"
                disabled={safeActiveIdx >= allSteps.length - 1}
                onClick={() => playFromIndex(safeActiveIdx + 1, rate)}
                aria-label="Langkah berikutnya"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>

              <select
                aria-label="Kecepatan suara"
                value={rate}
                onChange={(e) => {
                  const nextRate = Number(e.target.value);
                  setRate(nextRate);
                  if (engine === 'browser' && isPlaying) {
                    playBrowserFromIndex(safeActiveIdx, nextRate);
                  }
                }}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value={0.85}>0,85x Lambat</option>
                <option value={1.0}>1,0x Normal</option>
                <option value={1.15}>1,15x Cepat</option>
              </select>
            </div>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3.5 py-2.5 text-xs text-rose-900 dark:text-rose-200"
            >
              <div className="flex items-start gap-2">
                <AlertCircle
                  className="h-4 w-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <span>{errorMsg}</span>
              </div>
              {engine === 'natural' && speechSupported && (
                <button
                  type="button"
                  onClick={() => {
                    setEngine('browser');
                    playFromIndex(safeActiveIdx, rate, 'browser');
                  }}
                  className="rounded-md bg-rose-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-800 shrink-0 cursor-pointer"
                >
                  Coba Suara Browser
                </button>
              )}
            </div>
          )}

          <div className="space-y-2">
            {allSteps.map((step, idx) => {
              const isActive = idx === safeActiveIdx;
              const isComparison = step.id === 'bitcoin-real-comparison';

              return (
                <button
                  key={step.id}
                  ref={(el) => {
                    stepCardRefs.current[idx] = el;
                  }}
                  type="button"
                  onClick={() => playFromIndex(idx, rate)}
                  className={`w-full rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    isActive
                      ? isComparison
                        ? 'border-sky-600 dark:border-sky-500 bg-sky-50/70 dark:bg-sky-950/35'
                        : 'border-amber-600 dark:border-amber-500 bg-amber-50/70 dark:bg-amber-950/35'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 hover:bg-slate-100/70 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                      {isComparison ? (
                        <GitCompare
                          className="h-3.5 w-3.5 text-sky-700 dark:text-sky-400 shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[11px] ${
                            isActive
                              ? 'bg-amber-700 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      )}
                      <span>{step.title}</span>
                    </div>
                    <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300 shrink-0">
                      {isActive && isLoadingAudio
                        ? 'Menyiapkan...'
                        : isActive && isPlaying
                        ? 'Sedang dibacakan...'
                        : 'Klik untuk dengar'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {step.spokenText}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
