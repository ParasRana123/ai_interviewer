import { useCallback, useEffect, useRef, useState } from "react";

export type MicPermissionStatus = "idle" | "requesting" | "granted" | "denied" | "unsupported";

export interface AudioDeviceOption {
  deviceId: string;
  label: string;
}

export function useAudioPrecheck() {
  const [micStatus, setMicStatus] = useState<MicPermissionStatus>("idle");
  const [micError, setMicError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0);
  const [devices, setDevices] = useState<AudioDeviceOption[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>("");

  const [speakerTesting, setSpeakerTesting] = useState(false);
  const [speakerChecked, setSpeakerChecked] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  const stopMicrophone = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const inputs = list
        .filter((d) => d.kind === "audioinput")
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microphone ${idx + 1}`,
        }));
      setDevices(inputs);
      if (inputs.length > 0) {
        setSelectedDeviceId((prev) => prev || inputs[0]!.deviceId);
      }
    } catch {
      // Ignore device enumeration errors
    }
  }, []);

  const requestMicrophone = useCallback(
    async (deviceIdOverride?: string) => {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices ||
        typeof navigator.mediaDevices.getUserMedia !== "function"
      ) {
        setMicStatus("unsupported");
        setMicError("Microphone capture is not supported in this browser.");
        return;
      }

      stopMicrophone();
      setMicStatus("requesting");
      setMicError(null);

      const targetDevice = deviceIdOverride ?? selectedDeviceId;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: targetDevice ? { deviceId: { exact: targetDevice } } : true,
        });
        streamRef.current = stream;
        setMicStatus("granted");

        const activeTrack = stream.getAudioTracks()[0];
        const trackDeviceId = activeTrack?.getSettings?.().deviceId;
        if (trackDeviceId) {
          setSelectedDeviceId(trackDeviceId);
        }

        await refreshDevices();

        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          audioCtxRef.current = ctx;
          if (ctx.state === "suspended") {
            await ctx.resume().catch(() => {});
          }
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 128;
          analyser.smoothingTimeConstant = 0.7;
          source.connect(analyser);

          const buffer = new Uint8Array(analyser.frequencyBinCount);
          const updateMeter = () => {
            if (!streamRef.current) return;
            analyser.getByteFrequencyData(buffer);
            let sum = 0;
            for (let i = 0; i < buffer.length; i++) {
              sum += buffer[i] ?? 0;
            }
            const avg = buffer.length > 0 ? sum / buffer.length : 0;
            setMicLevel(Math.min(100, Math.round((avg / 140) * 100)));
            rafRef.current = requestAnimationFrame(updateMeter);
          };
          updateMeter();
        }
      } catch (err: any) {
        setMicStatus("denied");
        if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
          setMicError(
            "Microphone permission was denied. Allow access in your browser address bar, or continue with text chat during the interview."
          );
        } else if (err?.name === "NotFoundError") {
          setMicError("No microphone was found on this device.");
        } else {
          setMicError(err?.message || "Could not initialize microphone.");
        }
      }
    },
    [refreshDevices, selectedDeviceId, stopMicrophone]
  );

  const playTestSound = useCallback(async () => {
    if (typeof window === "undefined") return;
    setSpeakerTesting(true);

    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        if (ctx.state === "suspended") {
          await ctx.resume().catch(() => {});
        }
        const now = ctx.currentTime;
        const notes = [523.25, 659.25]; // C5 -> E5 gentle chime

        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.16);
          gain.gain.setValueAtTime(0.0001, now + idx * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.28);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.16);
          osc.stop(now + idx * 0.16 + 0.3);
        });

        setTimeout(() => {
          ctx.close().catch(() => {});
        }, 700);
      }

      if ("speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
          const utterance = new SpeechSynthesisUtterance("Audio check ready.");
          utterance.rate = 1.05;
          utterance.volume = 0.85;
          window.speechSynthesis.speak(utterance);
        } catch {
          // Ignore speechSynthesis notice if chime already played
        }
      }

      setSpeakerChecked(true);
    } finally {
      setTimeout(() => setSpeakerTesting(false), 650);
    }
  }, []);

  useEffect(() => {
    return () => {
      stopMicrophone();
    };
  }, [stopMicrophone]);

  return {
    micStatus,
    micError,
    micLevel,
    devices,
    selectedDeviceId,
    setSelectedDeviceId,
    requestMicrophone,
    stopMicrophone,
    speakerTesting,
    speakerChecked,
    playTestSound,
  };
}
