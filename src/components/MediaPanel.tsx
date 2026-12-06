import React, { useEffect, useRef, useState } from 'react';
import {
  Brain,
  CheckCircle2,
  CloudRain,
  CloudUpload,
  Expand,
  Film,
  HardDrive,
  Headphones,
  KeyRound,
  Link2,
  List,
  Loader2,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  SkipBack,
  SkipForward,
  Timer,
  Upload,
  X,
  XCircle,
} from 'lucide-react';
import { YT_KEY_STORAGE } from '../data/constants';
import type { PomodoroStats } from '../types';
import { apiFetch } from '../utils/api';
import type { MemeCategory, MemeEntry } from '../utils/memeStorage';

export interface MusicTrack {
  name: string;
  url: string;
}

export interface PlaylistTrackItem {
  youtubeId: string;
  title: string;
  duration?: string;
}

export interface ExternalYoutubePlay {
  id?: string;
  playlistId?: string;
  title?: string;
  tracks?: PlaylistTrackItem[];
  nonce: number;
}

interface MediaPanelProps {
  visible: boolean;
  onHide: () => void;
  currentMemeUrl: string;
  memeTitle: string;
  memeReaction?: 'right' | 'wrong' | null;
  memePlayNonce?: number;
  memesTotalCount: number;
  rightMemesCount: number;
  wrongMemesCount: number;
  cloudMemesCount?: number;
  localMemesCount?: number;
  r2Configured?: boolean;
  supabaseConfigured?: boolean;
  memesLoading?: boolean;
  memesNotice?: string;
  muted: boolean;
  isAdmin?: boolean;
  memeEntries?: MemeEntry[];
  onNextMeme: () => void;
  onRefreshCloudMemes?: () => Promise<void> | void;
  onUploadMemeToCloudflare?: (
    file: File,
    category: 'right' | 'wrong' | 'any',
    uploadSecret?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onUploadMemeToSupabase?: (
    file: File,
    category: MemeCategory
  ) => Promise<{ ok: boolean; error?: string }>;
  onAddMemeLink?: (
    url: string,
    title: string,
    category: MemeCategory
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteMemeEntry?: (entry: MemeEntry) => Promise<void> | void;
  onSelectMemeEntry?: (entry: MemeEntry) => void;
  onPickMemesFiles?: (files: FileList, category?: MemeCategory) => void;
  musicTracks: MusicTrack[];
  currentTrackIdx: number;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  externalYoutubePlay?: ExternalYoutubePlay | null;
  pomodoroStats?: PomodoroStats;
  onPomodoroSessionComplete?: (focusMinutes: number) => void;
  ytExpanded?: boolean;
  onToggleYtExpanded?: () => void;
  onMediaTabChange?: (tab: 'memes' | 'yt' | 'music' | 'pomodoro') => void;
}

interface YtResultItem {
  id: string;
  title: string;
  channel?: string;
  duration?: string;
  thumb: string;
}

const YT_QUICK_PRESETS: { label: string; id: string; title: string }[] = [
  { label: 'Lo-Fi Study', id: 'jfKfPfyJRdk', title: 'lofi hip hop radio - beats to relax/study to' },
  { label: 'Classical Focus', id: '4Tr0otuiQuU', title: 'Classical Music for Studying & Concentration' },
  { label: 'Rain Ambience', id: 'mPZkdNFkNps', title: 'Rain Sound on Window for Studying' },
];

const SPOTIFY_PRESETS: { label: string; embedUrl: string; title: string }[] = [
  {
    label: 'Lofi Study',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8Uebhn9wzrS?utm_source=generator',
    title: 'chill lofi study beats',
  },
  {
    label: 'Deep Focus',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DWZeKCadgRdKQ?utm_source=generator',
    title: 'Deep Focus',
  },
  {
    label: 'Peaceful Piano',
    embedUrl: 'https://open.spotify.com/embed/playlist/37i9dQZF1DX4sWSpwq3LiO?utm_source=generator',
    title: 'Peaceful Piano',
  },
];

export const MediaPanel: React.FC<MediaPanelProps> = ({
  visible,
  onHide,
  currentMemeUrl,
  memeTitle,
  memeReaction = null,
  memePlayNonce = 0,
  memesTotalCount,
  rightMemesCount,
  wrongMemesCount,
  cloudMemesCount = 0,
  localMemesCount = 0,
  r2Configured = false,
  supabaseConfigured = false,
  memesLoading = false,
  memesNotice,
  muted,
  isAdmin = false,
  memeEntries = [],
  onNextMeme,
  onRefreshCloudMemes,
  onUploadMemeToCloudflare,
  onUploadMemeToSupabase,
  onAddMemeLink,
  onDeleteMemeEntry,
  onSelectMemeEntry,
  onPickMemesFiles,
  musicTracks,
  currentTrackIdx,
  onPrevTrack,
  onNextTrack,
  externalYoutubePlay,
  pomodoroStats,
  onPomodoroSessionComplete,
  ytExpanded = false,
  onToggleYtExpanded,
  onMediaTabChange,
}) => {
  const [mediaTab, setMediaTab] = useState<'memes' | 'yt' | 'music' | 'pomodoro'>(() => {
    try {
      const saved = localStorage.getItem('ep_media_tab');
      if (saved === 'memes' || saved === 'yt' || saved === 'music' || saved === 'pomodoro') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'memes';
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_media_tab', mediaTab);
    } catch {
      // ignore
    }
  }, [mediaTab]);
  const [pomoMode, setPomoMode] = useState<'focus' | 'short' | 'long'>('focus');
  const [pomoFocusMin, setPomoFocusMin] = useState<number>(25);
  const [pomoSecondsLeft, setPomoSecondsLeft] = useState<number>(25 * 60);
  const [pomoRunning, setPomoRunning] = useState<boolean>(false);
  const [pomoNotice, setPomoNotice] = useState<string>('');
  const [showCloudUpload, setShowCloudUpload] = useState(false);
  const [uploadMode, setUploadMode] = useState<'supabase' | 'link' | 'idb' | 'r2'>(() =>
    supabaseConfigured ? 'supabase' : 'link'
  );
  const [uploadCat, setUploadCat] = useState<'any' | 'right' | 'wrong'>('right');
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadStatus, setUploadStatus] = useState('');
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkTitleInput, setLinkTitleInput] = useState('');
  const [showMemesList, setShowMemesList] = useState(false);
  const [ytQuery, setYtQuery] = useState('');
  const [ytApiKey, setYtApiKey] = useState(() => localStorage.getItem(YT_KEY_STORAGE) || '');
  const [showApiKeyBox, setShowApiKeyBox] = useState(false);
  const [ytStatus, setYtStatus] = useState('მოძებნე ვიდეო YouTube-ში ან ჩასვი ლინკი');
  const [ytResults, setYtResults] = useState<YtResultItem[]>([]);
  const [ytEmbedSrc, setYtEmbedSrc] = useState('');
  const [ytLoading, setYtLoading] = useState(false);
  const [ytPlaylistTracks, setYtPlaylistTracks] = useState<PlaylistTrackItem[]>([]);
  const [ytPlaylistId, setYtPlaylistId] = useState('');
  const [ytActiveTrackIdx, setYtActiveTrackIdx] = useState(0);

  const [spotifyInput, setSpotifyInput] = useState('');
  const [spotifySrc, setSpotifySrc] = useState(SPOTIFY_PRESETS[0].embedUrl);
  const [spotifyStatus, setSpotifyStatus] = useState(SPOTIFY_PRESETS[0].title);
  const [spotifyLoading, setSpotifyLoading] = useState(false);
  const [musicLoop, setMusicLoop] = useState(() => {
    try {
      return localStorage.getItem('ep_music_loop') !== '0';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('ep_music_loop', musicLoop ? '1' : '0');
    } catch {
      // ignore
    }
  }, [musicLoop]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const ytFrameRef = useRef<HTMLIFrameElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const prevMemeNonceRef = useRef<number>(memePlayNonce);

  useEffect(() => {
    if (memePlayNonce > prevMemeNonceRef.current) {
      prevMemeNonceRef.current = memePlayNonce;
      if (currentMemeUrl) {
        setMediaTab('memes');
      }
    }
  }, [memePlayNonce, currentMemeUrl]);

  useEffect(() => {
    if (!visible || mediaTab !== 'memes') return;
    const vid = videoRef.current;
    if (!vid || !currentMemeUrl) return;
    vid.muted = muted;
    if (memePlayNonce > 0) {
      try {
        vid.currentTime = 0;
      } catch {
        // ignore before metadata is loaded
      }
    }
    vid.play().catch(() => {});
  }, [currentMemeUrl, memePlayNonce, muted, visible, mediaTab]);

  useEffect(() => {
    onMediaTabChange?.(mediaTab);
    if (mediaTab !== 'memes' && videoRef.current) {
      videoRef.current.pause();
    }
    if (mediaTab !== 'music' && audioRef.current) {
      audioRef.current.pause();
    }
  }, [mediaTab, onMediaTabChange]);

  useEffect(() => {
    if (audioRef.current && currentTrackIdx >= 0 && musicTracks[currentTrackIdx]) {
      audioRef.current.src = musicTracks[currentTrackIdx].url;
      audioRef.current.loop = musicLoop;
      audioRef.current.play().catch(() => {});
    }
  }, [currentTrackIdx, musicTracks]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.loop = musicLoop;
    }
  }, [musicLoop]);

  const resolveAndPlayPlaylist = async (
    playlistId: string,
    seedVideoId?: string,
    label?: string
  ) => {
    setYtPlaylistId(playlistId);
    setYtResults([]);
    if (seedVideoId) {
      setYtEmbedSrc(
        `https://www.youtube.com/embed/${encodeURIComponent(
          seedVideoId
        )}?list=${encodeURIComponent(playlistId)}&autoplay=1&rel=0`
      );
    } else {
      setYtEmbedSrc(
        `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(
          playlistId
        )}&autoplay=1&rel=0`
      );
    }
    setYtLoading(true);
    setYtStatus('იტვირთება პლეილისტის ყველა ვიდეო...');
    try {
      const qs = new URLSearchParams({ list: playlistId });
      if (seedVideoId) qs.set('v', seedVideoId);
      const res = await apiFetch(`/api/media/yt-playlist?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          title?: string;
          items?: { youtubeId?: string; title?: string; duration?: string }[];
        };
        const tracks: PlaylistTrackItem[] = Array.isArray(data.items)
          ? data.items
              .filter((x) => x && typeof x.youtubeId === 'string' && x.youtubeId.trim())
              .map((x, idx) => ({
                youtubeId: String(x.youtubeId).trim(),
                title: String(x.title || `ვიდეო #${idx + 1}`).trim(),
                duration: x.duration,
              }))
          : [];
        if (tracks.length > 0) {
          setYtPlaylistTracks(tracks);
          const matchIdx = seedVideoId
            ? tracks.findIndex((t) => t.youtubeId === seedVideoId)
            : 0;
          const activeIdx = matchIdx >= 0 ? matchIdx : 0;
          setYtActiveTrackIdx(activeIdx);
          const active = tracks[activeIdx];
          setYtEmbedSrc(
            `https://www.youtube.com/embed/${encodeURIComponent(
              active.youtubeId
            )}?list=${encodeURIComponent(playlistId)}&autoplay=1&rel=0`
          );
          setYtStatus(
            `პლეილისტი (${tracks.length} ვიდეო): ${data.title || label || active.title}`
          );
          return;
        }
      }
      setYtPlaylistTracks([]);
      setYtStatus(`პლეილისტი: ${label || playlistId}`);
    } catch {
      setYtPlaylistTracks([]);
      setYtStatus(`პლეილისტი: ${label || playlistId}`);
    } finally {
      setYtLoading(false);
    }
  };

  useEffect(() => {
    if (!externalYoutubePlay) return;
    setMediaTab('yt');
    setYtResults([]);

    if (externalYoutubePlay.tracks && externalYoutubePlay.tracks.length > 0) {
      const tracks = externalYoutubePlay.tracks;
      const listId = externalYoutubePlay.playlistId || '';
      const matchIdx = externalYoutubePlay.id
        ? tracks.findIndex((t) => t.youtubeId === externalYoutubePlay.id)
        : 0;
      const activeIdx = matchIdx >= 0 ? matchIdx : 0;
      const active = tracks[activeIdx] || tracks[0];
      setYtPlaylistId(listId);
      setYtPlaylistTracks(tracks);
      setYtActiveTrackIdx(activeIdx);
      setYtEmbedSrc(
        `https://www.youtube.com/embed/${encodeURIComponent(active.youtubeId)}?autoplay=1&rel=0`
      );
      setYtStatus(
        `პლეილისტი (${tracks.length} ვიდეო): ${externalYoutubePlay.title || active.title}`
      );
      return;
    }

    if (externalYoutubePlay.playlistId) {
      void resolveAndPlayPlaylist(
        externalYoutubePlay.playlistId,
        externalYoutubePlay.id,
        externalYoutubePlay.title
      );
      return;
    }

    setYtPlaylistTracks([]);
    setYtPlaylistId('');
    setYtActiveTrackIdx(0);
    if (externalYoutubePlay.id) {
      setYtEmbedSrc(
        `https://www.youtube.com/embed/${encodeURIComponent(
          externalYoutubePlay.id
        )}?autoplay=1&rel=0`
      );
    }
    if (externalYoutubePlay.title) {
      setYtStatus(`ირთვება: ${externalYoutubePlay.title}`);
    }
  }, [externalYoutubePlay]);

  const playPomodoroChime = () => {
    if (muted || typeof window === 'undefined') return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.08, now + i * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + i * 0.14 + 0.36);
      });
    } catch {
      // ignore audio context errors
    }
  };

  useEffect(() => {
    if (!pomoRunning) return;
    const id = window.setInterval(() => {
      setPomoSecondsLeft((prev) => {
        if (prev <= 1) {
          setPomoRunning(false);
          playPomodoroChime();
          if (pomoMode === 'focus') {
            onPomodoroSessionComplete?.(pomoFocusMin);
            setPomoNotice(`${pomoFocusMin} წუთიანი ფოკუსი დასრულდა! დროა 5 წუთით შეისვენო.`);
            setPomoMode('short');
            return 5 * 60;
          } else {
            setPomoNotice('შესვენება დასრულდა! შეგიძლია დაიწყო ახალი ფოკუს-სესია.');
            setPomoMode('focus');
            return pomoFocusMin * 60;
          }
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pomoRunning, pomoMode, pomoFocusMin, muted, onPomodoroSessionComplete]);

  if (!visible) return null;

  const parseYtTarget = (str: string): { videoId?: string; playlistId?: string } | null => {
    const clean = str.trim();
    if (!clean) return null;
    const vidMatch = clean.match(
      /(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/
    );
    const listMatch = clean.match(/[?&]list=([A-Za-z0-9_-]+)/);
    if (vidMatch) {
      return { videoId: vidMatch[1], playlistId: listMatch?.[1] };
    }
    if (listMatch) {
      return { playlistId: listMatch[1] };
    }
    if (/^(PL|OLAK5|RD|UU|LL)[A-Za-z0-9_-]{8,}$/.test(clean)) {
      return { playlistId: clean };
    }
    if (/^[A-Za-z0-9_-]{11}$/.test(clean)) {
      return { videoId: clean };
    }
    return null;
  };

  const selectPlaylistTrack = (idx: number) => {
    const tr = ytPlaylistTracks[idx];
    if (!tr) return;
    setYtActiveTrackIdx(idx);
    setYtEmbedSrc(
      `https://www.youtube.com/embed/${encodeURIComponent(tr.youtubeId)}?autoplay=1&rel=0`
    );
    setYtStatus(`(${idx + 1}/${ytPlaylistTracks.length}) ${tr.title}`);
  };

  const playYtById = (videoId: string, title?: string, playlistId?: string) => {
    if (!playlistId) {
      setYtPlaylistTracks([]);
      setYtPlaylistId('');
      setYtActiveTrackIdx(0);
    }
    const listParam = playlistId ? `&list=${encodeURIComponent(playlistId)}` : '';
    setYtEmbedSrc(`https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0${listParam}`);
    if (title) setYtStatus(`ირთვება: ${title}`);
  };

  const runYtSearch = async () => {
    const q = ytQuery.trim();
    if (!q || ytLoading) return;

    const direct = parseYtTarget(q);
    if (direct?.playlistId) {
      await resolveAndPlayPlaylist(direct.playlistId, direct.videoId, 'YouTube პლეილისტი');
      return;
    }
    if (direct?.videoId) {
      playYtById(direct.videoId, 'YouTube ბმული');
      return;
    }

    setYtResults([]);
    setYtLoading(true);
    setYtStatus('მიმდინარეობს ძებნა YouTube-ში...');

    try {
      // Try built-in server YouTube search first (no API key required)
      const res = await apiFetch(`/api/media/yt-search?q=${encodeURIComponent(q)}`);
      if (res.ok) {
        const data = (await res.json()) as { items?: YtResultItem[] };
        if (Array.isArray(data.items) && data.items.length > 0) {
          setYtResults(data.items);
          setYtStatus(`ნაპოვნია ${data.items.length} ვიდეო — აირჩიე ჩასართავად:`);
          setYtLoading(false);
          return;
        }
      }

      // Optional user API Key fallback
      const key = ytApiKey.trim();
      if (key) {
        const apiUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&q=${encodeURIComponent(
          q
        )}&key=${encodeURIComponent(key)}`;
        const apiRes = await fetch(apiUrl);
        const apiData = await apiRes.json();
        if (apiRes.ok && Array.isArray(apiData.items) && apiData.items.length > 0) {
          const list: YtResultItem[] = apiData.items.map((x: any) => ({
            id: x.id.videoId,
            title: x.snippet.title,
            channel: x.snippet.channelTitle || '',
            thumb: x.snippet.thumbnails?.default?.url || '',
          }));
          setYtResults(list);
          setYtStatus(`ნაპოვნია ${list.length} ვიდეო:`);
          setYtLoading(false);
          return;
        }
      }

      setYtStatus('ვიდეო ვერ მოიძებნა. სცადე სხვა სიტყვა ან ჩასვი YouTube ლინკი.');
    } catch {
      setYtStatus('ძებნისას მოხდა შეცდომა. სცადე პირდაპირი ლინკის ჩასმა.');
    } finally {
      setYtLoading(false);
    }
  };

  const loadSpotify = async (rawOverride?: string) => {
    const s = (rawOverride ?? spotifyInput).trim();
    if (!s || spotifyLoading) return;

    const cleanMatch = s.match(
      /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|playlist|album|episode|show|artist)\/([A-Za-z0-9]+)/i
    );
    if (cleanMatch) {
      const embed = `https://open.spotify.com/embed/${cleanMatch[1].toLowerCase()}/${cleanMatch[2]}?utm_source=generator`;
      setSpotifySrc(embed);
      setSpotifyStatus('Spotify ფლეიერი ჩართულია');
      return;
    }

    const uriMatch = s.match(/spotify:(track|playlist|album|episode|show|artist):([A-Za-z0-9]+)/i);
    if (uriMatch) {
      const embed = `https://open.spotify.com/embed/${uriMatch[1].toLowerCase()}/${uriMatch[2]}?utm_source=generator`;
      setSpotifySrc(embed);
      setSpotifyStatus('Spotify ფლეიერი ჩართულია');
      return;
    }

    if (/spotify\.link|spoti\.fi|open\.spotify\.com/i.test(s)) {
      setSpotifyLoading(true);
      setSpotifyStatus('იტვირთება Spotify ბმული...');
      try {
        const res = await apiFetch(`/api/media/resolve-spotify?url=${encodeURIComponent(s)}`);
        const data = (await res.json()) as { embedUrl?: string; title?: string; error?: string };
        if (res.ok && data.embedUrl) {
          setSpotifySrc(data.embedUrl);
          setSpotifyStatus(data.title ? data.title : 'Spotify ფლეიერი ჩართულია');
        } else {
          setSpotifyStatus(data.error || 'Spotify ბმული ვერ ამოიცნო.');
        }
      } catch {
        setSpotifyStatus('Spotify ბმულის ჩატვირთვა ვერ მოხერხდა.');
      } finally {
        setSpotifyLoading(false);
      }
      return;
    }

    setSpotifyStatus('ჩასვი Spotify ბმული (მაგ: https://open.spotify.com/track/...)');
  };

  const activeTrack = currentTrackIdx >= 0 ? musicTracks[currentTrackIdx] : null;

  return (
    <div className="panel-box" id="memeCard">
      <div className="flex justify-between items-center gap-1.5 mb-2.5 flex-wrap">
        <div className="flex gap-1.5 flex-wrap">
          <button
            type="button"
            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${mediaTab === 'memes' ? 'active' : ''}`}
            onClick={() => setMediaTab('memes')}
          >
            <Film size={13} />
            <span>მიმები</span>
          </button>
          <button
            type="button"
            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${mediaTab === 'yt' ? 'active' : ''}`}
            onClick={() => setMediaTab('yt')}
          >
            <Play size={13} />
            <span>YouTube</span>
          </button>
          <button
            type="button"
            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1.5 ${mediaTab === 'music' ? 'active' : ''}`}
            onClick={() => setMediaTab('music')}
          >
            <Music size={13} />
            <span>მუსიკა / Spotify</span>
          </button>
          <button
            type="button"
            className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] tabular-nums inline-flex items-center gap-1.5 ${mediaTab === 'pomodoro' ? 'active' : ''}`}
            onClick={() => setMediaTab('pomodoro')}
          >
            <Timer size={13} />
            <span>
              {pomoRunning
                ? `${String(Math.floor(pomoSecondsLeft / 60)).padStart(2, '0')}:${String(pomoSecondsLeft % 60).padStart(2, '0')}`
                : 'ტაიმერი'}
            </span>
          </button>
        </div>
        <button
          type="button"
          onClick={() => {
            videoRef.current?.pause();
            onHide();
          }}
          aria-label="მედია პანელის დახურვა"
          className="ep-btn !py-1 !px-2 text-xs min-h-[34px] inline-flex items-center justify-center"
        >
          <X size={14} />
        </button>
      </div>

      {/* 1. Memes */}
      {mediaTab === 'memes' && (
        <div>
          <div className="flex justify-between items-center gap-2 mb-2 flex-wrap">
            <strong id="memeTitle" className="truncate inline-flex items-center gap-1.5">
              <Film size={14} style={{ color: 'var(--subj-accent)' }} />
              <span className="truncate">{memeTitle.replace(/^[^\p{L}\p{N}]+/u, '').trim() || 'მიმების ფლეიერი'}</span>
            </strong>
            <div className="flex items-center gap-1.5 flex-wrap">
              {onRefreshCloudMemes && (
                <button
                  type="button"
                  onClick={() => onRefreshCloudMemes()}
                  disabled={memesLoading}
                  title={isAdmin ? 'Cloudflare-დან მიმების განახლება' : 'ვიდეოების განახლება'}
                  aria-label="ვიდეოების განახლება"
                  className="ep-btn !py-1 !px-2 text-xs min-h-[34px] disabled:opacity-50 inline-flex items-center justify-center"
                >
                  <RefreshCw size={13} className={memesLoading ? 'animate-spin' : ''} />
                </button>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setShowCloudUpload((v) => !v);
                    setUploadStatus('');
                  }}
                  title="ვიდეოების ატვირთვა და დამატება"
                  className={`ep-btn !py-1 !px-2 text-xs min-h-[34px] inline-flex items-center gap-1 ${showCloudUpload ? 'active' : ''}`}
                >
                  <CloudUpload size={13} />
                  <span>ატვირთვა</span>
                </button>
              )}
              {isAdmin && memeEntries.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowMemesList((v) => !v)}
                  title="დამატებული მიმების სია"
                  className={`ep-btn !py-1 !px-2 text-xs min-h-[34px] inline-flex items-center gap-1 ${showMemesList ? 'active' : ''}`}
                >
                  <List size={13} />
                  <span>{memeEntries.length}</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNextMeme}
                disabled={memesTotalCount === 0}
                className="ep-btn !py-1 !px-2.5 text-xs min-h-[34px] disabled:opacity-50 inline-flex items-center gap-1"
              >
                <SkipForward size={13} />
                <span>შემდეგი</span>
              </button>
            </div>
          </div>

          {isAdmin && showCloudUpload && (
            <div
              className="mb-2.5 p-2.5 rounded-xl space-y-2 text-xs"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="font-bold flex items-center justify-between gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <Film size={14} />
                  <span>მიმ-ვიდეოს დამატება</span>
                </span>
                <select
                  value={uploadCat}
                  onChange={(e) => setUploadCat(e.target.value as 'any' | 'right' | 'wrong')}
                  className="ep-select !py-1 !px-2 text-[11px] min-h-[30px]"
                >
                  <option value="right">სწორი პასუხის მიმი</option>
                  <option value="wrong">არასწორი პასუხის მიმი</option>
                  <option value="any">ზოგადი მიმი</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-1">
                {onUploadMemeToSupabase && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadMode('supabase');
                      setUploadStatus('');
                    }}
                    className={`ep-btn !py-1 !px-2 text-[11px] min-h-[30px] inline-flex items-center gap-1 ${
                      uploadMode === 'supabase' ? 'active' : ''
                    }`}
                  >
                    <CloudUpload size={12} />
                    <span>Cloud</span>
                  </button>
                )}
                {onAddMemeLink && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadMode('link');
                      setUploadStatus('');
                    }}
                    className={`ep-btn !py-1 !px-2 text-[11px] min-h-[30px] inline-flex items-center gap-1 ${
                      uploadMode === 'link' ? 'active' : ''
                    }`}
                  >
                    <Link2 size={12} />
                    <span>HTTPS ბმული</span>
                  </button>
                )}
                {onPickMemesFiles && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadMode('idb');
                      setUploadStatus('');
                    }}
                    className={`ep-btn !py-1 !px-2 text-[11px] min-h-[30px] inline-flex items-center gap-1 ${
                      uploadMode === 'idb' ? 'active' : ''
                    }`}
                  >
                    <HardDrive size={12} />
                    <span>IndexedDB</span>
                  </button>
                )}
                {onUploadMemeToCloudflare && r2Configured && (
                  <button
                    type="button"
                    onClick={() => {
                      setUploadMode('r2');
                      setUploadStatus('');
                    }}
                    className={`ep-btn !py-1 !px-2 text-[11px] min-h-[30px] ${
                      uploadMode === 'r2' ? 'active' : ''
                    }`}
                  >
                    R2
                  </button>
                )}
              </div>

              {uploadMode === 'supabase' && onUploadMemeToSupabase && (
                <div className="space-y-1.5">
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    იტვირთება უფასოდ Supabase საცავში (≤ 45MB) — ჩანს ყველასთან.
                  </div>
                  <label className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[34px] cursor-pointer inline-flex items-center gap-1.5">
                    <Upload size={13} />
                    <span>{uploadBusy ? 'იტვირთება...' : 'ვიდეოს არჩევა და ატვირთვა'}</span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploadBusy}
                      accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.gif"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadBusy(true);
                        setUploadStatus('იტვირთება უფასო Cloud-ში...');
                        const res = await onUploadMemeToSupabase(f, uploadCat);
                        setUploadBusy(false);
                        setUploadStatus(
                          res.ok
                            ? 'აიტვირთა უფასოდ Cloud-ში და დაემატა ფლეიერში.'
                            : res.error || 'ატვირთვა ვერ მოხერხდა.'
                        );
                      }}
                    />
                  </label>
                </div>
              )}

              {uploadMode === 'link' && onAddMemeLink && (
                <div className="space-y-1.5">
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    ჩასვი უფასო პირდაპირი HTTPS ვიდეო ბმული (Catbox.moe, GitHub Raw, Dropbox ?raw=1, .mp4/.webm):
                  </div>
                  <input
                    type="url"
                    value={linkUrlInput}
                    onChange={(e) => setLinkUrlInput(e.target.value)}
                    placeholder="https://files.catbox.moe/example.mp4"
                    className="ep-input w-full !py-1.5 !px-2 text-xs min-h-[34px]"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={linkTitleInput}
                      onChange={(e) => setLinkTitleInput(e.target.value)}
                      placeholder="სათაური (არასავალდებულო)"
                      className="ep-input flex-1 !py-1.5 !px-2 text-xs min-h-[34px]"
                    />
                    <button
                      type="button"
                      disabled={uploadBusy || !linkUrlInput.trim()}
                      onClick={async () => {
                        setUploadBusy(true);
                        setUploadStatus('ინახება ბმული...');
                        const res = await onAddMemeLink(linkUrlInput, linkTitleInput, uploadCat);
                        setUploadBusy(false);
                        if (res.ok) {
                          setLinkUrlInput('');
                          setLinkTitleInput('');
                          setUploadStatus('ბმული დაემატა.');
                        } else {
                          setUploadStatus(res.error || 'შეცდომა.');
                        }
                      }}
                      className="ep-btn primary ep-oct-btn !py-1.5 !px-3.5 text-xs min-h-[34px] disabled:opacity-50"
                    >
                      დამატება
                    </button>
                  </div>
                </div>
              )}

              {uploadMode === 'idb' && onPickMemesFiles && (
                <div className="space-y-1.5">
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    ინახება მუდმივად შენს ბრაუზერში (IndexedDB) — რჩება გვერდის განახლების შემდეგაც.
                  </div>
                  <label className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[34px] cursor-pointer inline-flex items-center gap-1.5">
                    <Save size={13} />
                    <span>ვიდეო ფაილების არჩევა</span>
                    <input
                      type="file"
                      className="hidden"
                      multiple
                      accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.gif"
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          onPickMemesFiles(e.target.files, uploadCat);
                          setUploadStatus('ვიდეოები მუდმივად შეინახა ბრაუზერში.');
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
              )}

              {uploadMode === 'r2' && onUploadMemeToCloudflare && (
                <div className="space-y-1.5">
                  <label className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[34px] cursor-pointer inline-flex items-center gap-1.5">
                    {uploadBusy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
                    <span>{uploadBusy ? 'იტვირთება...' : 'R2 ფაილის არჩევა'}</span>
                    <input
                      type="file"
                      className="hidden"
                      disabled={uploadBusy}
                      accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.gif"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (!f) return;
                        setUploadBusy(true);
                        setUploadStatus('იტვირთება Cloudflare-ზე...');
                        const res = await onUploadMemeToCloudflare(f, uploadCat);
                        setUploadBusy(false);
                        setUploadStatus(
                          res.ok
                            ? 'აიტვირთა Cloudflare-ზე.'
                            : res.error || 'ატვირთვა ვერ მოხერხდა.'
                        );
                      }}
                    />
                  </label>
                </div>
              )}

              {uploadStatus && (
                <div className="text-[11px] font-semibold" style={{ color: 'var(--subj-text)' }}>
                  {uploadStatus}
                </div>
              )}
            </div>
          )}

          {isAdmin && showMemesList && memeEntries.length > 0 && (
            <div
              className="mb-2.5 p-2 rounded-xl max-h-[150px] overflow-y-auto nice-scroll space-y-1 text-xs"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              {memeEntries.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg"
                  style={{ background: 'var(--card)' }}
                >
                  <button
                    type="button"
                    onClick={() => onSelectMemeEntry?.(m)}
                    className="flex-1 min-w-0 text-left truncate cursor-pointer bg-transparent border-0 p-0 text-inherit inline-flex items-center gap-1.5"
                  >
                    {m.category === 'right' ? (
                      <CheckCircle2 size={12} style={{ color: 'var(--ok)' }} className="shrink-0" />
                    ) : m.category === 'wrong' ? (
                      <XCircle size={12} style={{ color: 'var(--bad)' }} className="shrink-0" />
                    ) : (
                      <Film size={12} style={{ color: 'var(--subj-accent)' }} className="shrink-0" />
                    )}
                    <span className="truncate">{m.name}</span>
                    <span className="opacity-60 text-[10px] shrink-0">
                      ({m.source === 'supabase' ? 'Cloud' : m.source === 'link' ? 'ბმული' : 'IDB'})
                    </span>
                  </button>
                  {onDeleteMemeEntry && (
                    <button
                      type="button"
                      onClick={() => onDeleteMemeEntry(m)}
                      className="bg-transparent border-0 p-1 cursor-pointer inline-flex items-center justify-center"
                      style={{ color: 'var(--bad)' }}
                      title="წაშლა"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {currentMemeUrl ? (
            <div
              className={`meme-stage-wrap ${
                memeReaction === 'right'
                  ? 'meme-reaction-right'
                  : memeReaction === 'wrong'
                  ? 'meme-reaction-wrong'
                  : ''
              }`}
            >
              <video
                ref={videoRef}
                src={currentMemeUrl}
                controls
                autoPlay
                playsInline
                muted={muted}
                onLoadedData={() => {
                  if (videoRef.current) {
                    videoRef.current.muted = muted;
                    videoRef.current.play().catch(() => {});
                  }
                }}
                className="meme-video"
              />
            </div>
          ) : memesTotalCount > 0 ? (
            <div className="meme-empty space-y-2.5">
              <div className="inline-flex items-center gap-1.5 justify-center">
                <CloudUpload size={15} style={{ color: 'var(--subj-accent)' }} />
                <span>
                  Cloudflare-დან მზადაა <b>{memesTotalCount}</b> ვიდეო!
                </span>
              </div>
              <div className="text-xs opacity-80">
                უპასუხე კითხვას ავტომატური რეაქციისთვის ან ჩართე ხელით.
              </div>
              <button
                type="button"
                onClick={onNextMeme}
                className="ep-btn primary ep-oct-btn !py-1.5 !px-4 text-xs min-h-[34px] inline-flex items-center gap-1.5"
              >
                <Play size={13} />
                <span>ვიდეოს ჩართვა</span>
              </button>
            </div>
          ) : (
            <div className="meme-empty space-y-2.5">
              <div>
                {memesNotice ||
                  (isAdmin ? (
                    <>
                      მიმ-ვიდეოები ჯერ არ დამატებულა.
                      <br />
                      გამოიყენე <b>ატვირთვა</b> ღილაკი (Supabase Cloud, HTTPS ბმული ან IndexedDB).
                    </>
                  ) : (
                    'მიმების ვიდეოებს ამატებს მხოლოდ დეველოპერი. ჩართვის შემდეგ ყველა ვიდეო ავტომატურად აისახება.'
                  ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {onRefreshCloudMemes && (
                  <button
                    type="button"
                    onClick={() => onRefreshCloudMemes()}
                    disabled={memesLoading}
                    className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
                  >
                    <RefreshCw size={13} className={memesLoading ? 'animate-spin' : ''} />
                    <span>განახლება</span>
                  </button>
                )}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setShowCloudUpload(true)}
                    className="ep-btn primary !py-1.5 !px-3 text-xs min-h-[34px] inline-flex items-center gap-1.5"
                  >
                    <CloudUpload size={13} />
                    <span>უფასო ატვირთვა / ბმული</span>
                  </button>
                )}
                {isAdmin && onPickMemesFiles && (
                  <label className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] cursor-pointer inline-flex items-center gap-1.5">
                    <HardDrive size={13} />
                    <span>ლოკალური (IndexedDB)</span>
                    <input
                      type="file"
                      className="hidden"
                      multiple
                      accept="video/*,.mp4,.webm,.mov,.m4v,.mkv,.gif"
                      onChange={(e) => {
                        if (e.target.files?.length) onPickMemesFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
            </div>
          )}
          <div className="mt-1.5 text-xs flex flex-wrap items-center gap-2" style={{ color: 'var(--muted)' }}>
            {memesTotalCount > 0 ? (
              <>
                <span className="inline-flex items-center gap-1">
                  <CloudUpload size={12} /> Cloud / ბმული: {cloudMemesCount}
                </span>
                <span>·</span>
                <span className="inline-flex items-center gap-1">
                  <HardDrive size={12} /> IndexedDB: {localMemesCount} (სწორი: {rightMemesCount}, არასწორი: {wrongMemesCount})
                </span>
              </>
            ) : (
              'ჩატვირთული ვიდეოები: 0'
            )}
          </div>
        </div>
      )}

      {/* 2. YouTube */}
      {mediaTab === 'yt' && (
        <div>
          <div className="flex gap-1.5 mb-2">
            <input
              type="text"
              placeholder="მოძებნე YouTube-ში ან ჩასვი ლინკი..."
              value={ytQuery}
              onChange={(e) => setYtQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') runYtSearch();
              }}
              className="ep-input flex-1 min-w-0 !py-1.5 !px-2.5 text-xs min-h-[36px]"
            />
            <button
              type="button"
              disabled={ytLoading}
              onClick={runYtSearch}
              aria-label="ძებნა"
              className="ep-btn primary !py-1.5 !px-2.5 text-xs min-h-[36px] disabled:opacity-50 inline-flex items-center justify-center"
            >
              {ytLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            </button>
            {onToggleYtExpanded && (
              <button
                type="button"
                title={ytExpanded ? 'ჩვეულებრივი ზომა' : 'ფლეიერის გაფართოება (თეატრალური რეჟიმი)'}
                aria-label={ytExpanded ? 'ჩვეულებრივი ზომა' : 'ფლეიერის გაფართოება'}
                onClick={onToggleYtExpanded}
                className={`ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center justify-center ${ytExpanded ? 'active' : ''}`}
              >
                {ytExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              </button>
            )}
            <button
              type="button"
              title="სრულ ეკრანზე გატანა"
              aria-label="სრულ ეკრანზე გატანა"
              onClick={() => {
                if (!ytFrameRef.current || !ytEmbedSrc) return;
                ytFrameRef.current.requestFullscreen?.().catch(() => {});
              }}
              className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[36px] inline-flex items-center justify-center"
            >
              <Expand size={14} />
            </button>
            <button
              type="button"
              title="სურვილისამებრ: API Key"
              aria-label="YouTube API Key"
              onClick={() => setShowApiKeyBox((v) => !v)}
              className={`ep-btn !py-1.5 !px-2 text-xs min-h-[36px] inline-flex items-center justify-center ${showApiKeyBox ? 'active' : ''}`}
            >
              <KeyRound size={14} />
            </button>
          </div>

          {/* Quick presets */}
          <div className="flex gap-1.5 flex-wrap mb-2">
            {YT_QUICK_PRESETS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => playYtById(p.id, p.title)}
                className="ep-btn !py-1 !px-2 text-[11px] min-h-[30px] inline-flex items-center gap-1"
              >
                {idx === 0 ? <Headphones size={12} /> : idx === 1 ? <Music size={12} /> : <CloudRain size={12} />}
                <span>{p.label}</span>
              </button>
            ))}
          </div>

          {showApiKeyBox && (
            <div className="flex gap-1.5 mb-2">
              <input
                type="password"
                placeholder="YouTube Data API v3 Key (არასავალდებულო)"
                value={ytApiKey}
                onChange={(e) => setYtApiKey(e.target.value)}
                className="ep-input flex-1 min-w-0 !py-1.5 !px-2.5 text-xs min-h-[34px]"
              />
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem(YT_KEY_STORAGE, ytApiKey.trim());
                  setYtStatus('API Key შენახულია.');
                  setShowApiKeyBox(false);
                }}
                aria-label="შენახვა"
                className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center justify-center"
              >
                <Save size={14} />
              </button>
            </div>
          )}

          <div className="text-xs mb-1.5 truncate" style={{ color: 'var(--muted)' }}>
            {ytStatus}
          </div>

          {ytResults.length > 0 && (
            <div className="max-h-[175px] overflow-y-auto nice-scroll flex flex-col gap-1.5 mb-2">
              {ytResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => playYtById(item.id, item.title)}
                  className="ep-btn flex items-center gap-2 text-left !p-1.5 text-xs min-h-[46px]"
                >
                  {item.thumb ? (
                    <img
                      src={item.thumb}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-[56px] h-[36px] object-cover rounded shrink-0"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="leading-tight line-clamp-2 font-semibold">{item.title}</div>
                    {(item.channel || item.duration) && (
                      <div className="text-[10px] truncate mt-0.5" style={{ color: 'var(--muted)' }}>
                        {[item.channel, item.duration].filter(Boolean).join(' • ')}
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          )}

          {ytEmbedSrc ? (
            <iframe
              ref={ytFrameRef}
              className={`yt-frame ${
                ytExpanded
                  ? 'h-[280px] sm:h-[360px] lg:h-[460px]'
                  : 'h-[240px] sm:h-[290px] lg:h-[340px]'
              }`}
              src={ytEmbedSrc}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              title="YouTube Player"
            />
          ) : (
            <div
              className={`yt-frame flex flex-col items-center justify-center gap-2 text-xs text-center px-4 ${
                ytExpanded
                  ? 'h-[280px] sm:h-[360px] lg:h-[460px]'
                  : 'h-[240px] sm:h-[290px] lg:h-[340px]'
              }`}
              style={{ color: 'var(--muted)', background: 'var(--card-2)' }}
            >
              <Play size={22} style={{ color: 'var(--subj-accent)' }} />
              <span>მოძებნე ვიდეო, აირჩიე სწრაფი არხი ან ჩასვი YouTube ვიდეოს / პლეილისტის ბმული</span>
            </div>
          )}

          {ytPlaylistTracks.length > 0 && (
            <div
              className="mt-2 rounded-xl p-2.5 space-y-2"
              style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold" style={{ color: 'var(--subj-text)' }}>
                  პლეილისტის სია · {ytActiveTrackIdx + 1}/{ytPlaylistTracks.length}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={ytPlaylistTracks.length <= 1}
                    onClick={() =>
                      selectPlaylistTrack(
                        (ytActiveTrackIdx - 1 + ytPlaylistTracks.length) % ytPlaylistTracks.length
                      )
                    }
                    className="ep-btn !py-1 !px-2 text-[11px] min-h-[28px] disabled:opacity-45 inline-flex items-center gap-1"
                  >
                    <SkipBack size={12} />
                    <span>წინა</span>
                  </button>
                  <button
                    type="button"
                    disabled={ytPlaylistTracks.length <= 1}
                    onClick={() =>
                      selectPlaylistTrack((ytActiveTrackIdx + 1) % ytPlaylistTracks.length)
                    }
                    className="ep-btn !py-1 !px-2 text-[11px] min-h-[28px] disabled:opacity-45 inline-flex items-center gap-1"
                  >
                    <span>შემდეგი</span>
                    <SkipForward size={12} />
                  </button>
                </div>
              </div>
              <div className="max-h-[165px] overflow-y-auto nice-scroll space-y-1 pr-0.5">
                {ytPlaylistTracks.map((tr, idx) => {
                  const active = idx === ytActiveTrackIdx;
                  return (
                    <button
                      key={`${tr.youtubeId}-${idx}`}
                      type="button"
                      onClick={() => selectPlaylistTrack(idx)}
                      className={`w-full text-left rounded-lg px-2.5 py-1.5 text-xs flex items-center gap-2 cursor-pointer transition-colors ${
                        active ? 'font-bold' : ''
                      }`}
                      style={{
                        background: active ? 'var(--subj-soft)' : 'var(--card)',
                        border: `1px solid ${active ? 'var(--subj-accent)' : 'var(--border)'}`,
                        color: active ? 'var(--subj-text)' : 'var(--text)',
                      }}
                    >
                      <span className="tabular-nums text-[11px] opacity-70 w-5 shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="truncate flex-1">{tr.title}</span>
                      {tr.duration && (
                        <span className="text-[10px] shrink-0 opacity-70">{tr.duration}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3. Music & Spotify */}
      {mediaTab === 'music' && (
        <div>
          <div className="flex justify-between items-center gap-1.5 mb-1.5 flex-wrap">
            <strong className="inline-flex items-center gap-1.5">
              <Music size={14} style={{ color: 'var(--subj-accent)' }} />
              <span>ლოკალური აუდიო</span>
            </strong>
            <label className="inline-flex items-center gap-1 text-xs cursor-pointer" style={{ color: 'var(--muted)' }}>
              <input
                type="checkbox"
                checked={musicLoop}
                onChange={(e) => setMusicLoop(e.target.checked)}
              />
              გამეორება
            </label>
          </div>
          <div className="text-xs font-bold truncate" style={{ color: 'var(--subj-text)' }}>
            {activeTrack
              ? `(${currentTrackIdx + 1}/${musicTracks.length}) ${activeTrack.name}`
              : 'ტრეკი არ არის არჩეული — აირჩიე „პარამეტრები“ -> „მუსიკის ფაილები“'}
          </div>
          <audio ref={audioRef} controls className="music-audio" />
          <div className="flex gap-1.5 mt-1.5 mb-2.5">
            <button
              type="button"
              onClick={onPrevTrack}
              className="ep-btn flex-1 !py-1.5 !px-2 text-xs min-h-[36px] inline-flex items-center justify-center gap-1"
            >
              <SkipBack size={13} />
              <span>წინა</span>
            </button>
            <button
              type="button"
              onClick={onNextTrack}
              className="ep-btn flex-1 !py-1.5 !px-2 text-xs min-h-[36px] inline-flex items-center justify-center gap-1"
            >
              <span>შემდეგი</span>
              <SkipForward size={13} />
            </button>
          </div>

          <div className="pt-2.5" style={{ borderTop: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <strong className="text-sm inline-flex items-center gap-1.5">
                <Radio size={14} style={{ color: 'var(--ok)' }} />
                <span>Spotify ფლეიერი</span>
              </strong>
              <span className="text-[11px] truncate max-w-[170px]" style={{ color: 'var(--muted)' }}>
                {spotifyStatus}
              </span>
            </div>

            <div className="flex gap-1.5 flex-wrap mb-2">
              {SPOTIFY_PRESETS.map((sp, idx) => (
                <button
                  key={sp.embedUrl}
                  type="button"
                  onClick={() => {
                    setSpotifySrc(sp.embedUrl);
                    setSpotifyStatus(sp.title);
                  }}
                  className={`ep-btn !py-1 !px-2 text-[11px] min-h-[30px] inline-flex items-center gap-1 ${
                    spotifySrc === sp.embedUrl ? 'active' : ''
                  }`}
                >
                  {idx === 0 ? <Headphones size={12} /> : idx === 1 ? <Brain size={12} /> : <Music size={12} />}
                  <span>{sp.label}</span>
                </button>
              ))}
            </div>

            <div className="flex gap-1.5 mb-2">
              <input
                type="text"
                placeholder="ჩასვი Spotify ლინკი (track / playlist / spotify.link)..."
                value={spotifyInput}
                onChange={(e) => setSpotifyInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') loadSpotify();
                }}
                className="ep-input flex-1 min-w-0 !py-1.5 !px-2 text-xs min-h-[36px]"
              />
              <button
                type="button"
                disabled={spotifyLoading}
                onClick={() => loadSpotify()}
                className="ep-btn primary !py-1.5 !px-2.5 text-xs min-h-[36px] disabled:opacity-50 inline-flex items-center gap-1"
              >
                {spotifyLoading ? <Loader2 size={13} className="animate-spin" /> : <Play size={13} />}
                <span>{spotifyLoading ? 'იტვირთება...' : 'ჩართვა'}</span>
              </button>
            </div>
            {spotifySrc ? (
              <iframe
                key={spotifySrc}
                style={{
                  width: '100%',
                  height: '152px',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  background: '#121212',
                }}
                src={spotifySrc}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                title="Spotify Player"
              />
            ) : (
              <div
                className="flex items-center justify-center text-xs text-center px-4"
                style={{
                  width: '100%',
                  height: '152px',
                  border: '1px solid var(--border)',
                  borderRadius: '12px',
                  background: 'var(--card-2)',
                  color: 'var(--muted)',
                }}
              >
                აირჩიე ფლეილისტი ან ჩასვი Spotify ბმული ჩასართავად
              </div>
            )}
          </div>
        </div>
      )}

      {/* 4. Pomodoro 25/5 Focus Timer */}
      {mediaTab === 'pomodoro' && (() => {
        const totalForMode =
          pomoMode === 'focus' ? pomoFocusMin * 60 : pomoMode === 'short' ? 5 * 60 : 15 * 60;
        const pct = Math.max(0, Math.min(100, Math.round(((totalForMode - pomoSecondsLeft) / totalForMode) * 100)));
        const mins = String(Math.floor(pomoSecondsLeft / 60)).padStart(2, '0');
        const secs = String(pomoSecondsLeft % 60).padStart(2, '0');

        const switchMode = (m: 'focus' | 'short' | 'long', focusLen = pomoFocusMin) => {
          setPomoRunning(false);
          setPomoMode(m);
          setPomoNotice('');
          setPomoSecondsLeft(m === 'focus' ? focusLen * 60 : m === 'short' ? 5 * 60 : 15 * 60);
        };

        return (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="text-sm inline-flex items-center gap-1.5">
                <Timer size={14} style={{ color: 'var(--subj-accent)' }} />
                <span>Pomodoro ფოკუს-ტაიმერი</span>
              </strong>
              <span className="text-[11px] font-semibold tabular-nums" style={{ color: 'var(--muted)' }}>
                {pomodoroStats?.completedSessions || 0} სესია · {pomodoroStats?.totalFocusMinutes || 0} წთ
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => switchMode('focus')}
                className={`ep-btn !py-1.5 !px-2 text-xs ${pomoMode === 'focus' ? 'active' : ''}`}
              >
                ფოკუსი ({pomoFocusMin}წთ)
              </button>
              <button
                type="button"
                onClick={() => switchMode('short')}
                className={`ep-btn !py-1.5 !px-2 text-xs ${pomoMode === 'short' ? 'active' : ''}`}
              >
                შესვენება (5წთ)
              </button>
              <button
                type="button"
                onClick={() => switchMode('long')}
                className={`ep-btn !py-1.5 !px-2 text-xs ${pomoMode === 'long' ? 'active' : ''}`}
              >
                დიდი (15წთ)
              </button>
            </div>

            <div
              className="rounded-xl p-4 text-center space-y-2.5"
              style={{
                background: 'var(--card-2)',
                border: '1px solid var(--border)',
              }}
            >
              <div
                className="text-4xl font-black tracking-tight tabular-nums"
                style={{ color: pomoRunning ? 'var(--subj-text)' : 'var(--text)' }}
              >
                {mins}:{secs}
              </div>
              <div
                className="w-full h-2 rounded-full overflow-hidden"
                style={{ background: 'var(--surface)' }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${pct}%`,
                    background: pomoMode === 'focus' ? 'var(--subj-accent)' : 'var(--ok)',
                  }}
                />
              </div>
              <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                {pomoMode === 'focus'
                  ? 'კონცენტრაციის დრო — უპასუხე ტესტებს უწყვეტად'
                  : 'მოკლე პაუზა გონების დასასვენებლად'}
              </div>
            </div>

            {pomoNotice && (
              <div
                className="text-xs font-bold px-3 py-2 rounded-lg"
                style={{
                  background: 'var(--card-2)',
                  border: '1px solid var(--ok)',
                  color: 'var(--ok)',
                }}
              >
                {pomoNotice}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPomoNotice('');
                  setPomoRunning((r) => !r);
                }}
                className="ep-btn primary flex-1 !py-2 text-xs font-bold min-h-[38px] inline-flex items-center justify-center gap-1.5"
              >
                {pomoRunning ? <Pause size={13} /> : <Play size={13} />}
                <span>{pomoRunning ? 'პაუზა' : 'დაწყება'}</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode(pomoMode)}
                className="ep-btn !py-2 !px-3 text-xs min-h-[38px] inline-flex items-center gap-1.5"
              >
                <RotateCcw size={13} />
                <span>თავიდან</span>
              </button>
            </div>

            {pomoMode === 'focus' && (
              <div className="flex items-center justify-between gap-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                <span>ფოკუსის ხანგრძლივობა:</span>
                <div className="flex gap-1">
                  {[15, 25, 45, 50].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setPomoFocusMin(m);
                        if (!pomoRunning) setPomoSecondsLeft(m * 60);
                      }}
                      className={`ep-btn !py-1 !px-2 text-[11px] tabular-nums ${
                        pomoFocusMin === m ? 'active' : ''
                      }`}
                    >
                      {m}წთ
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}
    </div>
  );
};
