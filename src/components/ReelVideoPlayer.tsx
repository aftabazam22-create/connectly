import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  RotateCcw,
  AlertCircle,
  Loader2,
  Info,
} from 'lucide-react';

interface ReelVideoPlayerProps {
  id: string;
  src: string;
  poster?: string;
  contentType?: string;
  caption?: string;
  isActive: boolean;
  muted: boolean;
  volume: number;
  dataSaver: boolean;
  onActivate: (id: string) => void;
  onToggleMute: (id: string) => void;
  onVolumeChange: (val: number) => void;
  compact?: boolean;
}

type AudioTrackCheck = 'unknown' | 'detected' | 'missing' | 'unsupported';

interface ExtendedVideoElement extends HTMLVideoElement {
  mozHasAudio?: boolean;
  webkitAudioDecodedByteCount?: number;
  audioTracks?: { length: number };
}

export const ReelVideoPlayer: React.FC<ReelVideoPlayerProps> = ({
  id,
  src,
  poster,
  contentType = '',
  caption = '',
  isActive,
  muted,
  volume,
  dataSaver,
  onActivate,
  onToggleMute,
  onVolumeChange,
  compact = false,
}) => {
  const videoRef = useRef<ExtendedVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [canPlay, setCanPlay] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [audioStatus, setAudioStatus] = useState<AudioTrackCheck>('unknown');
  const [showDiag, setShowDiag] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);

  // Sync muted & volume reliably onto the real DOM element
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.defaultMuted = false;
    el.muted = muted;
    el.volume = Math.max(0, Math.min(1, volume));
  }, [muted, volume]);

  // Pause automatically when becoming inactive
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (!isActive && !el.paused) {
      el.pause();
      setIsPlaying(false);
    }
  }, [isActive]);

  // Pause when browser tab/app goes into background or component unmounts
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
        setIsPlaying(false);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (videoRef.current) {
        videoRef.current.pause();
      }
    };
  }, []);

  const inspectNativeAudio = (el: ExtendedVideoElement) => {
    // Only report native facts exposed by the browser — never guess
    if (typeof el.mozHasAudio === 'boolean') {
      setAudioStatus(el.mozHasAudio ? 'detected' : 'missing');
      return;
    }
    if (el.audioTracks && typeof el.audioTracks.length === 'number') {
      setAudioStatus(el.audioTracks.length > 0 ? 'detected' : 'missing');
      return;
    }
    if (typeof el.webkitAudioDecodedByteCount === 'number' && el.currentTime > 0.6) {
      setAudioStatus(el.webkitAudioDecodedByteCount > 0 ? 'detected' : 'missing');
      return;
    }
    setAudioStatus('unsupported');
  };

  const attemptPlay = async (userGesture: boolean, forceUnmute = false) => {
    const el = videoRef.current;
    if (!el) return;
    onActivate(id);
    setErrorText(null);
    setAutoplayBlocked(false);

    if (userGesture) {
      setHasInteracted(true);
      if (forceUnmute && muted) {
        onToggleMute(id);
        el.muted = false;
      } else {
        el.muted = muted;
      }
      el.volume = Math.max(0, Math.min(1, volume));
    }

    try {
      await el.play();
      setIsPlaying(true);
      window.setTimeout(() => inspectNativeAudio(el), 700);
    } catch (err) {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError') {
        setAutoplayBlocked(true);
        setIsPlaying(false);
      } else if (name === 'NotSupportedError') {
        setErrorText('This video format or codec is not supported by your browser.');
      } else if (name === 'AbortError') {
        // Interrupted by pause/scroll; ignore silently
      } else {
        setErrorText('Playback could not start. Tap retry or check your connection.');
      }
    }
  };

  const handleTogglePlay = () => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      void attemptPlay(true, false);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };

  const handleSoundButton = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    setHasInteracted(true);
    onActivate(id);
    const nextMuted = !muted;
    onToggleMute(id);
    if (el) {
      el.defaultMuted = false;
      el.muted = nextMuted;
      el.volume = Math.max(0, Math.min(1, volume === 0 && !nextMuted ? 0.8 : volume));
      if (!nextMuted && el.paused) {
        void attemptPlay(true, false);
      }
    }
  };

  const handleRetry = (e: React.MouseEvent) => {
    e.stopPropagation();
    const el = videoRef.current;
    if (!el) return;
    setErrorText(null);
    setIsBuffering(true);
    el.load();
    void attemptPlay(true, false);
  };

  const formatSecs = (s: number) => {
    if (!Number.isFinite(s) || s <= 0) return '0:00';
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const inferredMime =
    contentType ||
    (src.toLowerCase().includes('.webm')
      ? 'video/webm'
      : src.toLowerCase().includes('.mov')
      ? 'video/quicktime'
      : '');

  return (
    <div
      className={`relative w-full bg-black overflow-hidden select-none ${
        compact ? 'max-h-[480px] rounded-none' : 'aspect-[9/14] max-h-[680px] rounded-xl'
      }`}
    >
      <video
        ref={videoRef}
        poster={poster || undefined}
        playsInline
        loop
        preload={dataSaver && !isActive ? 'none' : isActive ? 'auto' : 'metadata'}
        aria-label={caption || 'CONNECTLY video player'}
        onClick={handleTogglePlay}
        onLoadStart={() => {
          if (isActive) setIsBuffering(true);
        }}
        onWaiting={() => setIsBuffering(true)}
        onCanPlay={() => {
          setCanPlay(true);
          setIsBuffering(false);
          if (videoRef.current) setDuration(videoRef.current.duration || 0);
        }}
        onPlaying={() => {
          setIsPlaying(true);
          setIsBuffering(false);
          setAutoplayBlocked(false);
          if (videoRef.current) inspectNativeAudio(videoRef.current);
        }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={() => {
          const el = videoRef.current;
          if (!el || !el.duration) return;
          setProgress((el.currentTime / el.duration) * 100);
          if (audioStatus === 'unknown' && el.currentTime > 0.7) {
            inspectNativeAudio(el);
          }
        }}
        onError={() => {
          setIsBuffering(false);
          const mediaErr = videoRef.current?.error;
          const reason =
            mediaErr?.code === 1
              ? 'Playback aborted.'
              : mediaErr?.code === 2
              ? 'Network error while loading video.'
              : mediaErr?.code === 3
              ? 'Video decoding failed (codec may be unsupported on this device).'
              : mediaErr?.code === 4
              ? 'Video source unavailable or format not supported.'
              : 'Could not load video.';
          setErrorText(reason);
        }}
        className={`w-full h-full object-contain cursor-pointer ${compact ? 'max-h-[480px]' : ''}`}
      >
        {inferredMime ? <source src={src} type={inferredMime} /> : null}
        <source src={src} />
        {caption && <track kind="captions" label="Video description" />}
      </video>

      {/* Buffering Spinner */}
      {isBuffering && !errorText && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25">
          <Loader2 className="h-9 w-9 text-sky-400 animate-spin" />
        </div>
      )}

      {/* Playback Error State */}
      {errorText && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/90 px-6 text-center gap-3 z-20">
          {poster && (
            <img
              src={poster}
              alt=""
              className="absolute inset-0 h-full w-full object-cover opacity-30 pointer-events-none"
            />
          )}
          <div className="relative z-10 flex flex-col items-center gap-3">
            <AlertCircle className="h-8 w-8 text-rose-400" />
            <p className="text-sm font-medium text-white">{errorText}</p>
            <button
              type="button"
              onClick={handleRetry}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry video
            </button>
          </div>
        </div>
      )}

      {/* Center Play Indicator when paused */}
      {!isPlaying && !isBuffering && !errorText && (
        <button
          type="button"
          onClick={handleTogglePlay}
          aria-label="Play video"
          className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors"
        >
          <span className="h-14 w-14 rounded-full bg-slate-950/75 border border-white/20 text-white flex items-center justify-center backdrop-blur-sm">
            <Play className="h-6 w-6 fill-current ml-0.5" />
          </span>
        </button>
      )}

      {/* First-play / autoplay-blocked prompt */}
      {autoplayBlocked && !errorText && (
        <button
          type="button"
          onClick={() => void attemptPlay(true, true)}
          className="absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-semibold shadow-lg"
        >
          <Volume2 className="h-3.5 w-3.5" />
          Tap to play with sound
        </button>
      )}

      {/* Honest no-audio notice (only when browser explicitly reports 0 audio streams) */}
      {audioStatus === 'missing' && !errorText && (
        <div className="absolute top-3 left-3 right-14 z-10 rounded-xl bg-slate-950/85 border border-amber-500/40 px-3 py-1.5 text-[11px] text-amber-200 backdrop-blur-sm">
          This video file appears to have no audio track.
        </div>
      )}

      {/* Top-right Sound & Diagnostics Controls */}
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setShowDiag((v) => !v);
          }}
          aria-label="Video audio diagnostics"
          title="Audio & playback diagnostics"
          className="h-9 w-9 rounded-full bg-slate-950/75 border border-white/15 text-slate-200 hover:bg-slate-900 flex items-center justify-center backdrop-blur-sm"
        >
          <Info className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={handleSoundButton}
          aria-label={muted ? 'Unmute video' : 'Mute video'}
          title={muted ? 'Unmute' : 'Mute'}
          className={`h-9 px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold backdrop-blur-sm transition-colors ${
            muted
              ? 'bg-slate-950/80 border-white/20 text-white hover:bg-sky-600'
              : 'bg-sky-600/90 border-sky-400/50 text-white hover:bg-sky-700'
          }`}
        >
          {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          <span>{muted ? (hasInteracted ? 'Muted' : 'Sound') : 'On'}</span>
        </button>
      </div>

      {/* Diagnostic Panel (honest read-only browser facts) */}
      {showDiag && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute top-14 right-3 z-20 w-64 rounded-xl border border-slate-700 bg-slate-950/95 p-3 text-[11px] text-slate-200 space-y-1 shadow-xl"
        >
          <p className="font-semibold text-sky-400 mb-1">Playback Diagnostics</p>
          <p>Can play: <span className="font-mono">{canPlay ? 'yes' : 'loading'}</span></p>
          <p>App muted: <span className="font-mono">{String(muted)}</span></p>
          <p>Volume: <span className="font-mono">{Math.round(volume * 100)}%</span></p>
          <p>Duration: <span className="font-mono">{formatSecs(duration)}</span></p>
          <p>
            Audio track:{' '}
            <span className="font-mono">
              {audioStatus === 'detected'
                ? 'present'
                : audioStatus === 'missing'
                ? 'none detected'
                : 'browser API unavailable'}
            </span>
          </p>
          <p className="text-[10px] text-slate-400 pt-1 leading-snug">
            Original video file is uploaded untouched. Guaranteed stream inspection across all codecs requires a backend media service (e.g. FFprobe Cloud Function).
          </p>
        </div>
      )}

      {/* Bottom Controls Bar */}
      <div
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-0 left-0 right-0 z-10 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-3 pt-6 pb-2.5 space-y-2"
      >
        {caption && (
          <p className="text-xs text-slate-100/95 line-clamp-2 drop-shadow-sm">{caption}</p>
        )}

        {/* Scrubber */}
        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={progress}
          aria-label="Seek video"
          onChange={(e) => {
            const pct = Number(e.target.value);
            const el = videoRef.current;
            if (el && el.duration) {
              el.currentTime = (pct / 100) * el.duration;
              setProgress(pct);
            }
          }}
          className="w-full h-1 accent-sky-500 cursor-pointer"
        />

        <div className="flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="p-1.5 rounded-lg hover:bg-white/15"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <span className="text-[11px] font-mono tabular-nums text-slate-200">
              {formatSecs(videoRef.current?.currentTime || 0)} / {formatSecs(duration)}
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2">
            <button
              type="button"
              onClick={handleSoundButton}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="p-1 rounded hover:bg-white/15"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => {
                const v = Number(e.target.value);
                onVolumeChange(v);
                if (v > 0 && muted) onToggleMute(id);
                if (videoRef.current) {
                  videoRef.current.volume = v;
                  if (v > 0) videoRef.current.muted = false;
                }
              }}
              className="w-20 h-1 accent-sky-500 cursor-pointer"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
