import React, { useRef, useEffect } from 'react';
import { Volume2 } from 'lucide-react';
import { API_BASE_URL } from '../../config';

const resolveAudioUrl = (url) => {
  if (!url || typeof url !== 'string') return '';
  if (url.startsWith('blob:')) return url;
  let fullUrl = url;
  if (!url.startsWith('http://') && !url.startsWith('https://')) {
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    fullUrl = `${API_BASE_URL}${cleanPath}`;
  }
  const token = localStorage.getItem('kavach_token');
  if (token && !fullUrl.includes('token=')) {
    fullUrl += `${fullUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`;
  }
  return fullUrl;
};

export const StickyAudioPlayer = ({ audioUrl, fileName, visible = true, isLoading = false }) => {
  const audioRef = useRef(null);
  const prevUrlRef = useRef(audioUrl);
  const savedStateRef = useRef({ time: 0, playing: false });
  const currentTimeRef = useRef(0);
  const isPlayingRef = useRef(false);

  const resolvedSrc = resolveAudioUrl(audioUrl);

  // Track playback position and status in real-time
  const handleTimeUpdate = () => {
    if (audioRef.current) {
      currentTimeRef.current = audioRef.current.currentTime;
      isPlayingRef.current = !audioRef.current.paused;
    }
  };

  const handlePlay = () => {
    isPlayingRef.current = true;
  };

  const handlePause = () => {
    isPlayingRef.current = false;
  };

  // Capture playback state before audioUrl changes
  useEffect(() => {
    if (prevUrlRef.current && prevUrlRef.current !== audioUrl && audioRef.current) {
      savedStateRef.current = {
        time: audioRef.current.currentTime || currentTimeRef.current || 0,
        playing: !audioRef.current.paused || isPlayingRef.current
      };
    }
    prevUrlRef.current = audioUrl;
  }, [audioUrl]);

  // Seamlessly auto-resume playback when loading overlay opens or closes
  useEffect(() => {
    if (audioRef.current && isPlayingRef.current) {
      const savedTime = currentTimeRef.current;
      const timer = setTimeout(() => {
        if (audioRef.current) {
          try {
            if (savedTime > 0) audioRef.current.currentTime = savedTime;
          } catch (e) {
            console.warn("Auto-resume seek note:", e);
          }
          audioRef.current.play().catch((err) => console.warn("Auto-resume play note:", err));
        }
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [isLoading]);

  // Restore playback state once new audio source is ready
  const handleCanPlay = () => {
    if (audioRef.current && savedStateRef.current.time > 0) {
      const { time, playing } = savedStateRef.current;
      try {
        audioRef.current.currentTime = time;
      } catch (e) {
        console.warn("Time seek note:", e);
      }
      if (playing) {
        audioRef.current.play().catch((err) => console.warn("Playback resume note:", err));
      }
      savedStateRef.current = { time: 0, playing: false };
    }
  };

  if (!visible || !audioUrl) return null;

  const displayName = fileName
    ? fileName.replace(/^cleaned_|^AUDIO_ENHANCED_|^ORIGINAL_/, '')
    : 'recorded_statement.mp3';

  return (
    <div
      className={`sticky-player-header-card ${isLoading ? 'is-loading' : ''}`}
      style={{
        background: '#ffffff',
        border: '1px solid var(--color-border)',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        marginBottom: '1.5rem',
        boxSizing: 'border-box'
      }}
    >
      {/* Section Header Title matching Complaint Registry */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: '28px', height: '28px', borderRadius: '6px',
            background: 'rgba(13,33,55,0.06)', color: 'var(--color-navy)',
            display: 'flex', alignItems: 'center', justifyContent: 'center'
          }}>
            <Volume2 size={16} />
          </div>
          <span style={{ fontSize: '13px', fontWeight: '800', color: 'var(--color-navy)', letterSpacing: '-0.01em' }}>
            OFFICIAL AUDIO STATEMENT RECORDING
          </span>
        </div>

        <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)', fontWeight: '600' }}>
          {displayName}
        </span>
      </div>

      {/* Native Audio Console Box matching Complaint Registry Case Details */}
      <div style={{
        background: '#f8fafc',
        padding: '12px 14px',
        borderRadius: '6px',
        border: '1px solid var(--color-border)'
      }}>
        <audio
          ref={audioRef}
          controls
          preload="metadata"
          key={resolvedSrc}
          src={resolvedSrc}
          onTimeUpdate={handleTimeUpdate}
          onPlay={handlePlay}
          onPause={handlePause}
          onCanPlay={handleCanPlay}
          onLoadedMetadata={handleCanPlay}
          style={{ width: '100%', outline: 'none', height: '40px' }}
        >
          <source src={resolvedSrc} type="audio/mpeg" />
          <source src={resolvedSrc} type="audio/wav" />
        </audio>
      </div>
    </div>
  );
};

export default StickyAudioPlayer;
