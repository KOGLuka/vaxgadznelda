import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Film,
  FolderCog,
  Globe,
  HardDrive,
  ListVideo,
  Lock,
  LogOut,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { LibraryItem, LibraryPlaylistEntry, PdfEntry, SubjectMeta } from '../types';
import { apiFetch, apiUrl } from '../utils/api';
import {
  extractGoogleDriveFileId,
  getDriveAccessToken,
  LIBRARY_DRIVE_FOLDER,
  listAppDrivePdfs,
  makeDriveFilePublicReader,
  type DriveAuthState,
  type DriveListedFile,
} from '../utils/googleDrive';
import { ConfirmModal } from './ConfirmModal';
import { DrivePdfFrame } from './DriveMedia';
import { GoogleSignInButton } from './GoogleSignInButton';

interface LibraryViewProps {
  items: LibraryItem[];
  pdfs: PdfEntry[];
  allSubjects: SubjectMeta[];
  currentUid: string;
  isAdmin?: boolean;
  driveAuth?: DriveAuthState;
  onConnectDrive?: () => Promise<DriveAuthState>;
  onDisconnectDrive?: () => Promise<void>;
  syncBusy?: boolean;
  syncNotice?: string;
  onSyncLibrary?: () => Promise<void> | void;
  onAddItem: (item: Omit<LibraryItem, 'id' | 'createdAt'>) => Promise<void> | void;
  onUpdateItem?: (id: string, patch: Partial<LibraryItem>) => Promise<void> | void;
  onToggleVisibility?: (id: string, nextVisibility: 'personal' | 'public') => Promise<void> | void;
  onDeleteItem: (id: string) => Promise<void> | void;
  onUploadLibraryPdf: (
    file: File,
    category: string,
    options?: { targetStorage?: 'drive' | 'server'; folderName?: string }
  ) => Promise<{
    pdfId: string;
    pdfUrl: string;
    driveFileId?: string;
    driveWebViewLink?: string;
    drivePreviewUrl?: string;
    storageSource?: 'drive' | 'server' | 'local';
  }>;
  onPlayInMediaPanel: (opts: {
    id?: string;
    playlistId?: string;
    title?: string;
    tracks?: LibraryPlaylistEntry[];
  }) => void;
  onOpenAiGenerator: (pdfItem?: LibraryItem) => void;
}

function extractYtIds(rawUrl: string): { videoId?: string; playlistId?: string } {
  const clean = rawUrl.trim();
  const vidMatch = clean.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{11})/);
  const listMatch = clean.match(/[?&]list=([A-Za-z0-9_-]+)/);
  if (!vidMatch && !listMatch && /^(PL|OLAK5|RD|UU|LL)[A-Za-z0-9_-]{8,}$/.test(clean)) {
    return { playlistId: clean };
  }
  if (!vidMatch && /^[A-Za-z0-9_-]{11}$/.test(clean)) {
    return { videoId: clean, playlistId: listMatch?.[1] };
  }
  return {
    videoId: vidMatch?.[1],
    playlistId: listMatch?.[1],
  };
}

const COVER_FALLBACK_COLORS = [
  '#3b6fd8',
  '#5c55b8',
  '#2a8567',
  '#b8762c',
  '#a8446c',
  '#2b7a94',
  '#4c5bb5',
];

function resolveSubjectCoverMeta(
  category: string,
  allSubjects: SubjectMeta[]
): { color: string; icon: string } {
  const clean = (category || '').trim().toLowerCase();
  const found = allSubjects.find(
    (s) => s.name.toLowerCase() === clean || s.key.toLowerCase() === clean
  );
  if (found) {
    return {
      color: found.color || '#3b6fd8',
      icon: found.icon || 'book',
    };
  }
  let hash = 0;
  for (let i = 0; i < clean.length; i += 1) {
    hash = (hash * 31 + clean.charCodeAt(i)) >>> 0;
  }
  return {
    color: COVER_FALLBACK_COLORS[hash % COVER_FALLBACK_COLORS.length],
    icon: 'book',
  };
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  items,
  pdfs,
  allSubjects,
  currentUid,
  isAdmin = false,
  driveAuth,
  onConnectDrive,
  onDisconnectDrive,
  syncBusy = false,
  syncNotice = '',
  onSyncLibrary,
  onAddItem,
  onUpdateItem,
  onToggleVisibility,
  onDeleteItem,
  onUploadLibraryPdf,
  onPlayInMediaPanel,
  onOpenAiGenerator,
}) => {
  const [addKind, setAddKind] = useState<'youtube' | 'book'>('youtube');
  const [videoMode, setVideoMode] = useState<'single' | 'playlist'>('single');
  const [visibility, setVisibility] = useState<'public' | 'personal'>('public');
  const [formOpen, setFormOpen] = useState(false);
  const [filterKind, setFilterKind] = useState<'all' | 'youtube' | 'book'>('all');
  const [filterScope, setFilterScope] = useState<'all' | 'mine' | 'public'>('all');
  const [filterCat, setFilterCat] = useState('__ALL__');
  const [search, setSearch] = useState('');
  const [pendingDeleteItem, setPendingDeleteItem] = useState<LibraryItem | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [driveConnectBusy, setDriveConnectBusy] = useState(false);

  // Google Drive settings & browser modal state
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveStoragePref, setDriveStoragePref] = useState<'drive' | 'server'>(() => {
    try {
      return localStorage.getItem('ep_lib_storage_pref') === 'server' ? 'server' : 'drive';
    } catch {
      return 'drive';
    }
  });
  const [driveFolderName, setDriveFolderName] = useState(() => {
    try {
      return localStorage.getItem('ep_lib_drive_folder') || LIBRARY_DRIVE_FOLDER;
    } catch {
      return LIBRARY_DRIVE_FOLDER;
    }
  });
  const [driveFiles, setDriveFiles] = useState<DriveListedFile[]>([]);
  const [driveFilesLoading, setDriveFilesLoading] = useState(false);
  const [driveModalMsg, setDriveModalMsg] = useState('');
  const [attachedDriveFile, setAttachedDriveFile] = useState<DriveListedFile | null>(null);

  // Edit existing item modal state
  const [editingItem, setEditingItem] = useState<LibraryItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editAuthor, setEditAuthor] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editVisibility, setEditVisibility] = useState<'public' | 'personal'>('public');
  const [editNotes, setEditNotes] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  // Form fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(allSubjects[0]?.name || 'ზოგადი');
  const [authorOrChannel, setAuthorOrChannel] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [resolvedPlaylistTracks, setResolvedPlaylistTracks] = useState<LibraryPlaylistEntry[]>([]);
  const [playlistResolving, setPlaylistResolving] = useState(false);
  const [resolvedForListId, setResolvedForListId] = useState('');
  const [playlistRows, setPlaylistRows] = useState<{ title: string; url: string }[]>([
    { title: '', url: '' },
    { title: '', url: '' },
  ]);
  const [notes, setNotes] = useState('');
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState('');

  // Inline viewer states
  const [activeVideo, setActiveVideo] = useState<LibraryItem | null>(null);
  const [activePlaylistIdx, setActivePlaylistIdx] = useState(0);
  const [lazyResolvedActiveTracks, setLazyResolvedActiveTracks] = useState<LibraryPlaylistEntry[]>([]);
  const [activeBookPdf, setActiveBookPdf] = useState<{
    title: string;
    url: string;
    driveFileId?: string;
    drivePreviewUrl?: string;
    driveWebViewLink?: string;
    storageSource?: 'drive' | 'server' | 'local';
  } | null>(null);

  const saveDrivePreferences = (pref: 'drive' | 'server', folder: string) => {
    setDriveStoragePref(pref);
    setDriveFolderName(folder);
    try {
      localStorage.setItem('ep_lib_storage_pref', pref);
      if (folder.trim()) localStorage.setItem('ep_lib_drive_folder', folder.trim());
    } catch {
      // ignore
    }
  };

  const fetchYtPlaylistTracks = async (
    playlistId: string,
    seedVideoId?: string
  ): Promise<{ title?: string; channel?: string; items: LibraryPlaylistEntry[] }> => {
    try {
      const qs = new URLSearchParams({ list: playlistId });
      if (seedVideoId) qs.set('v', seedVideoId);
      const res = await apiFetch(`/api/media/yt-playlist?${qs.toString()}`);
      if (!res.ok) return { items: [] };
      const data = (await res.json()) as {
        title?: string;
        channel?: string;
        items?: { title?: string; youtubeId?: string; duration?: string }[];
      };
      const items: LibraryPlaylistEntry[] = Array.isArray(data.items)
        ? data.items
            .filter((x) => x && typeof x.youtubeId === 'string' && x.youtubeId.trim())
            .map((x, idx) => ({
              youtubeId: String(x.youtubeId).trim(),
              title: String(x.title || `ვიდეო #${idx + 1}`).trim(),
              duration: x.duration,
            }))
        : [];
      return { title: data.title, channel: data.channel, items };
    } catch {
      return { items: [] };
    }
  };

  const triggerPlaylistImport = async (urlVal: string) => {
    const { playlistId, videoId } = extractYtIds(urlVal);
    if (!playlistId) {
      setResolvedPlaylistTracks([]);
      setResolvedForListId('');
      return;
    }
    setPlaylistResolving(true);
    const res = await fetchYtPlaylistTracks(playlistId, videoId);
    setPlaylistResolving(false);
    setResolvedForListId(playlistId);
    setResolvedPlaylistTracks(res.items);
    if (res.items.length > 0 && videoMode === 'playlist') {
      setPlaylistRows(
        res.items.map((it) => ({
          title: it.title,
          url: `https://www.youtube.com/watch?v=${it.youtubeId}`,
        }))
      );
    }
    if (res.title) setTitle((prev) => (prev.trim() ? prev : res.title || ''));
    if (res.channel) setAuthorOrChannel((prev) => (prev.trim() ? prev : res.channel || ''));
  };

  useEffect(() => {
    if (addKind !== 'youtube') return;
    const { playlistId, videoId } = extractYtIds(urlInput);
    if (!playlistId) {
      setResolvedPlaylistTracks([]);
      setResolvedForListId('');
      return;
    }
    if (playlistId === resolvedForListId) return;
    let cancelled = false;
    setPlaylistResolving(true);
    fetchYtPlaylistTracks(playlistId, videoId).then((res) => {
      if (cancelled) return;
      setPlaylistResolving(false);
      setResolvedForListId(playlistId);
      setResolvedPlaylistTracks(res.items);
      if (res.items.length > 0 && videoMode === 'playlist') {
        setPlaylistRows(
          res.items.map((it) => ({
            title: it.title,
            url: `https://www.youtube.com/watch?v=${it.youtubeId}`,
          }))
        );
      }
      if (res.title) setTitle((prev) => (prev.trim() ? prev : res.title || ''));
      if (res.channel) setAuthorOrChannel((prev) => (prev.trim() ? prev : res.channel || ''));
    });
    return () => {
      cancelled = true;
    };
  }, [urlInput, addKind, videoMode, resolvedForListId]);

  useEffect(() => {
    setLazyResolvedActiveTracks([]);
    if (!activeVideo || (activeVideo.playlistItems && activeVideo.playlistItems.length > 0)) return;
    if (!activeVideo.youtubePlaylistId) return;
    let cancelled = false;
    fetchYtPlaylistTracks(activeVideo.youtubePlaylistId, activeVideo.youtubeId).then((res) => {
      if (!cancelled && res.items.length > 0) {
        setLazyResolvedActiveTracks(res.items);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeVideo]);

  const handleLoadDriveFiles = async () => {
    const token = getDriveAccessToken();
    if (!token) {
      setDriveModalMsg('ჯერ დააკავშირე Google Drive ანგარიში.');
      return;
    }
    setDriveFilesLoading(true);
    setDriveModalMsg('');
    try {
      const files = await listAppDrivePdfs(token, driveFolderName.trim() || LIBRARY_DRIVE_FOLDER);
      setDriveFiles(files);
      if (files.length === 0) {
        setDriveModalMsg('საქაღალდეში PDF ფაილები ჯერ არ მოიძებნა.');
      }
    } catch (err: unknown) {
      setDriveModalMsg(err instanceof Error ? err.message : 'Drive ფაილების წაკითხვა ვერ მოხერხდა.');
    } finally {
      setDriveFilesLoading(false);
    }
  };

  const openEditItem = (it: LibraryItem) => {
    setEditingItem(it);
    setEditTitle(it.title);
    setEditCategory(it.category || 'ზოგადი');
    setEditAuthor(it.authorOrChannel || '');
    setEditUrl(it.url || '');
    setEditVisibility(it.visibility || 'public');
    setEditNotes(it.notes || '');
  };

  const handleSaveEditItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !onUpdateItem || !editTitle.trim() || editSaving) return;
    setEditSaving(true);
    try {
      const patch: Partial<LibraryItem> = {
        title: editTitle.trim(),
        category: editCategory.trim() || 'ზოგადი',
        authorOrChannel: editAuthor.trim() || undefined,
        url: editUrl.trim() || undefined,
        visibility: editVisibility,
        notes: editNotes.trim() || undefined,
      };
      if (editingItem.kind === 'youtube' && editUrl.trim()) {
        const parsed = extractYtIds(editUrl.trim());
        if (parsed.videoId) patch.youtubeId = parsed.videoId;
        if (parsed.playlistId) {
          patch.youtubePlaylistId = parsed.playlistId;
          const resolved = await fetchYtPlaylistTracks(parsed.playlistId);
          if (resolved.items.length > 0) {
            patch.playlistItems = resolved.items;
            if (!patch.youtubeId) patch.youtubeId = resolved.items[0].youtubeId;
          }
        }
      } else if (editingItem.kind === 'book' && editUrl.trim()) {
        const driveId = extractGoogleDriveFileId(editUrl.trim());
        if (driveId) {
          patch.driveFileId = driveId;
          patch.drivePreviewUrl = `https://drive.google.com/file/d/${driveId}/preview`;
          patch.driveWebViewLink = `https://drive.google.com/file/d/${driveId}/view`;
          patch.storageSource = 'drive';
        }
      }
      await onUpdateItem(editingItem.id, patch);
      setEditingItem(null);
    } finally {
      setEditSaving(false);
    }
  };

  const categories = useMemo(() => {
    const set = new Set<string>(['ზოგადი']);
    allSubjects.forEach((s) => set.add(s.name));
    items.forEach((it) => {
      if (it.category) set.add(it.category);
    });
    return Array.from(set);
  }, [allSubjects, items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (filterKind !== 'all' && it.kind !== filterKind) return false;
      if (filterScope === 'mine' && it.ownerUid && it.ownerUid !== currentUid) return false;
      if (filterScope === 'public' && it.visibility !== 'public') return false;
      if (filterCat !== '__ALL__' && it.category !== filterCat) return false;
      if (!q) return true;
      return (
        it.title.toLowerCase().includes(q) ||
        it.category.toLowerCase().includes(q) ||
        (it.authorOrChannel || '').toLowerCase().includes(q) ||
        (it.ownerName || '').toLowerCase().includes(q) ||
        (it.notes || '').toLowerCase().includes(q) ||
        (it.playlistItems || []).some((p) => p.title.toLowerCase().includes(q))
      );
    });
  }, [items, filterKind, filterScope, filterCat, search, currentUid]);

  const openVideoPlayer = (item: LibraryItem, startIdx = 0) => {
    setActiveVideo(item);
    setActivePlaylistIdx(startIdx);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || submitting) return;
    setFormMsg('');

    const cleanTitle = title.trim();
    const cleanCat = category.trim() || 'ზოგადი';

    if (addKind === 'youtube') {
      if (videoMode === 'playlist') {
        const parsedTracks: LibraryPlaylistEntry[] = [];
        playlistRows.forEach((row, idx) => {
          const { videoId } = extractYtIds(row.url);
          if (videoId) {
            parsedTracks.push({
              title: row.title.trim() || `ვიდეო #${idx + 1}`,
              youtubeId: videoId,
            });
          }
        });
        const extList = urlInput.trim() ? extractYtIds(urlInput) : {};

        if (parsedTracks.length === 0 && !extList.playlistId) {
          setFormMsg('შეცდომა: დაამატე მინიმუმ ერთი სწორი YouTube ვიდეოს ბმული პლეილისტში.');
          return;
        }

        setSubmitting(true);
        try {
          let finalTracks = parsedTracks;
          let resolvedTitle = cleanTitle;
          let resolvedChannel = authorOrChannel.trim();
          if (finalTracks.length === 0 && extList.playlistId) {
            const fetched = await fetchYtPlaylistTracks(extList.playlistId, extList.videoId);
            finalTracks = fetched.items;
            if (!resolvedTitle && fetched.title) resolvedTitle = fetched.title;
            if (!resolvedChannel && fetched.channel) resolvedChannel = fetched.channel;
          }
          await onAddItem({
            kind: 'youtube',
            visibility,
            title: resolvedTitle || 'YouTube სასწავლო პლეილისტი',
            category: cleanCat,
            authorOrChannel: resolvedChannel || undefined,
            url:
              urlInput.trim() ||
              (finalTracks[0]
                ? `https://www.youtube.com/watch?v=${finalTracks[0].youtubeId}`
                : undefined),
            youtubeId: finalTracks[0]?.youtubeId || extList.videoId,
            youtubePlaylistId: extList.playlistId,
            playlistItems: finalTracks.length > 0 ? finalTracks : undefined,
            notes: notes.trim() || undefined,
          });
          setTitle('');
          setAuthorOrChannel('');
          setUrlInput('');
          setResolvedPlaylistTracks([]);
          setResolvedForListId('');
          setPlaylistRows([
            { title: '', url: '' },
            { title: '', url: '' },
          ]);
          setNotes('');
          setFormMsg(
            finalTracks.length > 0
              ? `YouTube პლეილისტი (${finalTracks.length} ვიდეო) დაემატა და სინქრონიზდა!`
              : 'YouTube პლეილისტი დაემატა და სინქრონიზდა!'
          );
        } finally {
          setSubmitting(false);
        }
        return;
      }

      const cleanUrl = urlInput.trim();
      const { videoId, playlistId } = extractYtIds(cleanUrl);
      if (!videoId && !playlistId) {
        setFormMsg('შეცდომა: გთხოვ ჩასვი სწორი YouTube ვიდეოს ან პლეილისტის ბმული.');
        return;
      }
      setSubmitting(true);
      try {
        let finalPlaylistTracks = resolvedPlaylistTracks;
        let finalTitle = cleanTitle;
        let finalAuthor = authorOrChannel.trim();
        if (playlistId && finalPlaylistTracks.length === 0) {
          const fetched = await fetchYtPlaylistTracks(playlistId);
          finalPlaylistTracks = fetched.items;
          if (!finalTitle && fetched.title) finalTitle = fetched.title;
          if (!finalAuthor && fetched.channel) finalAuthor = fetched.channel;
        }
        const firstVid = videoId || finalPlaylistTracks[0]?.youtubeId;

        await onAddItem({
          kind: 'youtube',
          visibility,
          title:
            finalTitle ||
            (playlistId ? 'YouTube სასწავლო პლეილისტი' : 'YouTube სასწავლო მასალა'),
          category: cleanCat,
          authorOrChannel: finalAuthor || undefined,
          url: cleanUrl,
          youtubeId: firstVid,
          youtubePlaylistId: playlistId,
          playlistItems: finalPlaylistTracks.length > 0 ? finalPlaylistTracks : undefined,
          notes: notes.trim() || undefined,
        });
        setTitle('');
        setAuthorOrChannel('');
        setUrlInput('');
        setResolvedPlaylistTracks([]);
        setResolvedForListId('');
        setNotes('');
        setFormMsg(
          playlistId
            ? `YouTube პლეილისტი (${finalPlaylistTracks.length || ''} ვიდეო) დაემატა!`
            : 'YouTube მასალა დაემატა და სინქრონიზდა!'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const pastedDriveId = extractGoogleDriveFileId(urlInput.trim());
    if (!cleanTitle && !selectedPdfFile && !attachedDriveFile && !pastedDriveId) {
      setFormMsg('შეცდომა: შეიყვანე წიგნის სათაური, აირჩიე PDF ან ჩასვი Google Drive ბმული.');
      return;
    }

    setSubmitting(true);
    try {
      let pdfId: string | undefined;
      let pdfUrl: string | undefined;
      let driveFileId: string | undefined = attachedDriveFile?.fileId || pastedDriveId || undefined;
      let driveWebViewLink: string | undefined =
        attachedDriveFile?.webViewLink ||
        (pastedDriveId ? `https://drive.google.com/file/d/${pastedDriveId}/view` : undefined);
      let drivePreviewUrl: string | undefined =
        attachedDriveFile?.previewUrl ||
        (pastedDriveId ? `https://drive.google.com/file/d/${pastedDriveId}/preview` : undefined);
      let storageSource: 'drive' | 'server' | 'local' | undefined = driveFileId ? 'drive' : undefined;

      if (selectedPdfFile) {
        const up = await onUploadLibraryPdf(selectedPdfFile, cleanCat, {
          targetStorage: driveStoragePref,
          folderName: driveFolderName.trim() || LIBRARY_DRIVE_FOLDER,
        });
        pdfId = up.pdfId;
        pdfUrl = up.pdfUrl;
        driveFileId = up.driveFileId;
        driveWebViewLink = up.driveWebViewLink;
        drivePreviewUrl = up.drivePreviewUrl;
        storageSource = up.storageSource;
      } else if (attachedDriveFile) {
        const token = getDriveAccessToken();
        if (token) {
          await makeDriveFilePublicReader(token, attachedDriveFile.fileId);
        }
        pdfUrl = attachedDriveFile.previewUrl;
      } else if (pastedDriveId) {
        pdfUrl = `https://drive.google.com/file/d/${pastedDriveId}/preview`;
      }

      await onAddItem({
        kind: 'book',
        visibility,
        title:
          cleanTitle ||
          selectedPdfFile?.name.replace(/\.pdf$/i, '') ||
          attachedDriveFile?.name.replace(/\.pdf$/i, '') ||
          'სასწავლო წიგნი',
        category: cleanCat,
        authorOrChannel: authorOrChannel.trim() || undefined,
        url: urlInput.trim() || driveWebViewLink || undefined,
        pdfId,
        pdfUrl,
        driveFileId,
        driveWebViewLink,
        drivePreviewUrl,
        storageSource,
        notes: notes.trim() || undefined,
      });

      setTitle('');
      setAuthorOrChannel('');
      setUrlInput('');
      setNotes('');
      setSelectedPdfFile(null);
      setAttachedDriveFile(null);
      setFormMsg(
        storageSource === 'drive'
          ? 'წიგნი შენახულია Google Drive-ზე და დაემატა ბიბლიოთეკაში!'
          : 'წიგნი აიტვირთა ბიბლიოთეკაში!'
      );
    } catch {
      setFormMsg('შეცდომა: მასალის შენახვა ვერ მოხერხდა.');
    } finally {
      setSubmitting(false);
    }
  };

  // Compute active iframe URL for activeVideo (playlist-aware)
  const activePlaylistTracks =
    activeVideo?.playlistItems && activeVideo.playlistItems.length > 0
      ? activeVideo.playlistItems
      : lazyResolvedActiveTracks;
  const safeTrackIdx =
    activePlaylistTracks.length > 0
      ? Math.min(Math.max(0, activePlaylistIdx), activePlaylistTracks.length - 1)
      : 0;
  const activeTrack =
    activePlaylistTracks.length > 0 ? activePlaylistTracks[safeTrackIdx] : null;
  const activeVideoEmbedSrc = useMemo(() => {
    if (!activeVideo) return '';
    if (activeTrack?.youtubeId) {
      return `https://www.youtube.com/embed/${encodeURIComponent(
        activeTrack.youtubeId
      )}?autoplay=1&rel=0`;
    }
    if (activeVideo.youtubePlaylistId && !activeVideo.youtubeId) {
      return `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(
        activeVideo.youtubePlaylistId
      )}&autoplay=1&rel=0`;
    }
    if (activeVideo.youtubeId && activeVideo.youtubePlaylistId) {
      return `https://www.youtube.com/embed/${encodeURIComponent(
        activeVideo.youtubeId
      )}?list=${encodeURIComponent(activeVideo.youtubePlaylistId)}&autoplay=1&rel=0`;
    }
    return `https://www.youtube.com/embed/${encodeURIComponent(
      activeVideo.youtubeId || ''
    )}?autoplay=1&rel=0`;
  }, [activeVideo, activeTrack]);

  return (
    <div id="view-library" className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h2 className="m-0 text-lg sm:text-xl font-extrabold">სასწავლო ბიბლიოთეკა</h2>
          <div className="sub">
            ვიზუალური წიგნები, PDF სახელმძღვანელოები და YouTube ვიდეო პლეილისტები
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onSyncLibrary && (
            <button
              type="button"
              disabled={syncBusy}
              onClick={() => onSyncLibrary()}
              className="ep-btn !py-1.5 !px-3 text-xs sm:text-sm min-h-[38px] inline-flex items-center gap-1.5 disabled:opacity-50"
              title="ყველა ატვირთული მასალის სინქრონიზაცია და განახლება ყველასთან"
            >
              <RefreshCw size={14} className={syncBusy ? 'animate-spin' : ''} />
              <span>{syncBusy ? 'სინქრონიზდება...' : 'სინქრონიზაცია ყველასთან'}</span>
            </button>
          )}

          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setDriveModalOpen(true)}
                className="ep-btn !py-1.5 !px-3 text-xs sm:text-sm min-h-[38px] inline-flex items-center gap-1.5"
                title="Google Drive საცავის და საქაღალდის მართვა"
              >
                <HardDrive size={14} style={{ color: driveAuth?.hasToken ? 'var(--ok)' : 'var(--subj-accent)' }} />
                <span>Google Drive მართვა</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAiGenerator()}
                className="ep-btn !py-1.5 !px-3 text-xs sm:text-sm min-h-[38px] inline-flex items-center gap-1.5"
                style={{ borderColor: 'var(--subj-accent)', color: 'var(--subj-text)' }}
              >
                <Sparkles size={15} />
                <span>PDF-დან ტესტის გენერაცია</span>
              </button>
              <button
                type="button"
                onClick={() => setFormOpen((v) => !v)}
                className={`ep-btn flex items-center gap-1.5 text-xs sm:text-sm min-h-[38px] ${
                  formOpen ? 'active' : 'primary'
                }`}
              >
                <Plus size={16} />
                <span>{formOpen ? 'ფორმის ჩაკეცვა' : 'ახალი მასალა'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {syncNotice && (
        <div
          className="rounded-xl px-3.5 py-2 text-xs font-bold"
          style={{
            background: 'var(--subj-soft)',
            border: '1px solid var(--subj-accent)',
            color: 'var(--subj-text)',
          }}
        >
          {syncNotice}
        </div>
      )}

      {/* Add / Upload Panel (Admin Only) */}
      {isAdmin && formOpen && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl p-4 space-y-3"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setAddKind('youtube');
                  setFormMsg('');
                }}
                className={`ep-btn flex items-center gap-1.5 text-xs sm:text-sm ${
                  addKind === 'youtube' ? 'active' : ''
                }`}
              >
                <Film size={15} />
                <span>YouTube ვიდეო / პლეილისტი</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddKind('book');
                  setFormMsg('');
                }}
                className={`ep-btn flex items-center gap-1.5 text-xs sm:text-sm ${
                  addKind === 'book' ? 'active' : ''
                }`}
              >
                <BookOpen size={15} />
                <span>წიგნი / PDF ფაილი</span>
              </button>
            </div>

            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`ep-btn !py-1 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 ${
                  visibility === 'public' ? 'active' : ''
                }`}
              >
                <Globe size={13} />
                <span>ყველასთან ჩანს</span>
              </button>
              <button
                type="button"
                onClick={() => setVisibility('personal')}
                className={`ep-btn !py-1 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 ${
                  visibility === 'personal' ? 'active' : ''
                }`}
              >
                <Lock size={13} />
                <span>დამალული (პირადი)</span>
              </button>
            </div>
          </div>

          {addKind === 'youtube' && (
            <div className="flex gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setVideoMode('single')}
                className={`ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1 ${
                  videoMode === 'single' ? 'active' : ''
                }`}
              >
                <Play size={12} />
                <span>ერთი ვიდეო / YouTube პლეილისტის ბმული</span>
              </button>
              <button
                type="button"
                onClick={() => setVideoMode('playlist')}
                className={`ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1 ${
                  videoMode === 'playlist' ? 'active' : ''
                }`}
              >
                <ListVideo size={12} />
                <span>რამდენიმე ვიდეოს პლეილისტის შექმნა</span>
              </button>
            </div>
          )}

          <div className="form-grid-2">
            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                {addKind === 'youtube'
                  ? videoMode === 'playlist'
                    ? 'პლეილისტის სათაური'
                    : 'ვიდეოს / ლექციის სათაური'
                  : 'წიგნის დასახელება'}
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  addKind === 'youtube'
                    ? videoMode === 'playlist'
                      ? 'მაგ: ფიზიკის სრული კურსი (ლექციები 1-10)'
                      : 'მაგ: მექანიკა — სრული ვიდეო ლექცია'
                    : 'მაგ: ფიზიკის სრული კურსი (PDF)'
                }
                className="ep-input w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                საგანი / კატეგორია
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ep-select w-full"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {!(addKind === 'youtube' && videoMode === 'playlist') && (
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  {addKind === 'youtube'
                    ? 'YouTube ბმული (ვიდეო ან პლეილისტი) *'
                    : 'წიგნის ბმული (სურვილისამებრ)'}
                </label>
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder={
                    addKind === 'youtube'
                      ? 'https://www.youtube.com/watch?v=... ან list=...'
                      : 'https://... (Drive / ვებ-წიგნი)'
                  }
                  className="ep-input w-full"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                {addKind === 'youtube' ? 'არხი / ლექტორი' : 'ავტორი'}
              </label>
              <input
                type="text"
                value={authorOrChannel}
                onChange={(e) => setAuthorOrChannel(e.target.value)}
                placeholder={addKind === 'youtube' ? 'მაგ: Khan Academy' : 'მაგ: ივანე ჯავახიშვილი'}
                className="ep-input w-full"
              />
            </div>
          </div>

          {/* Multi-Video Playlist Builder */}
          {addKind === 'youtube' && videoMode === 'playlist' && (
            <div
              className="rounded-xl p-3 space-y-2.5"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--muted)' }}>
                  1 ბმულით მთლიანი YouTube პლეილისტის იმპორტი (სურვილისამებრ)
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://www.youtube.com/playlist?list=PL... ან watch?v=...&list=..."
                    className="ep-input flex-1 !py-1.5 text-xs min-h-[34px]"
                  />
                  <button
                    type="button"
                    disabled={playlistResolving || !extractYtIds(urlInput).playlistId}
                    onClick={() => void triggerPlaylistImport(urlInput)}
                    className="ep-btn primary !py-1 !px-2.5 text-xs shrink-0 inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <RefreshCw size={12} className={playlistResolving ? 'animate-spin' : ''} />
                    <span>{playlistResolving ? 'იტვირთება...' : 'პლეილისტის იმპორტი'}</span>
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold flex items-center gap-1.5">
                  <ListVideo size={14} style={{ color: 'var(--subj-accent)' }} />
                  <span>პლეილისტის ვიდეოები ({playlistRows.length})</span>
                </span>
                <button
                  type="button"
                  onClick={() => setPlaylistRows((prev) => [...prev, { title: '', url: '' }])}
                  className="ep-btn !py-1 !px-2.5 text-xs inline-flex items-center gap-1"
                >
                  <Plus size={12} />
                  <span>ვიდეოს დამატება</span>
                </button>
              </div>

              <div className="space-y-1.5 max-h-[240px] overflow-y-auto nice-scroll pr-1">
                {playlistRows.map((row, idx) => (
                  <div key={idx} className="flex flex-col sm:flex-row gap-1.5 items-stretch sm:items-center">
                    <span className="text-[11px] font-bold tabular-nums w-6 shrink-0" style={{ color: 'var(--muted)' }}>
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={row.title}
                      onChange={(e) =>
                        setPlaylistRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, title: e.target.value } : r))
                        )
                      }
                      placeholder={`ლექცია ${idx + 1} სათაური`}
                      className="ep-input flex-1 !py-1.5 text-xs min-h-[34px]"
                    />
                    <input
                      type="text"
                      value={row.url}
                      onChange={(e) =>
                        setPlaylistRows((prev) =>
                          prev.map((r, i) => (i === idx ? { ...r, url: e.target.value } : r))
                        )
                      }
                      placeholder="https://youtube.com/watch?v=..."
                      className="ep-input flex-1 !py-1.5 text-xs min-h-[34px]"
                    />
                    {playlistRows.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPlaylistRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="ep-btn danger-btn !p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center shrink-0"
                        title="ამ ვიდეოს ამოშლა"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {addKind === 'youtube' && videoMode === 'single' && (playlistResolving || resolvedPlaylistTracks.length > 0) && (
            <div
              className="rounded-xl p-3 space-y-2"
              style={{ background: 'var(--card)', border: '1px solid var(--subj-accent)' }}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5">
                  <ListVideo size={14} style={{ color: 'var(--subj-accent)' }} />
                  <span>
                    {playlistResolving
                      ? 'იტვირთება YouTube პლეილისტის ვიდეოები...'
                      : `ამოცნობილია YouTube პლეილისტი: ${resolvedPlaylistTracks.length} ვიდეო`}
                  </span>
                </span>
              </div>
              {resolvedPlaylistTracks.length > 0 && (
                <div className="max-h-36 overflow-y-auto nice-scroll space-y-1">
                  {resolvedPlaylistTracks.map((tr, i) => (
                    <div
                      key={`${tr.youtubeId}-${i}`}
                      className="flex items-center gap-2 text-[11px] px-2 py-1 rounded-md"
                      style={{ background: 'var(--card-2)' }}
                    >
                      <span className="font-bold tabular-nums w-5" style={{ color: 'var(--muted)' }}>
                        {i + 1}.
                      </span>
                      <span className="truncate flex-1">{tr.title}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {addKind === 'book' && (
            <div className="space-y-2.5">
              <div
                className="rounded-lg p-3 flex flex-wrap items-center justify-between gap-2.5"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold">
                    {driveAuth?.hasToken
                      ? `Google Drive (${driveStoragePref === 'drive' ? 'აქტიური საცავი' : 'გათიშულია — სერვერი'})${
                          driveAuth.email ? ` · ${driveAuth.email}` : ''
                        }`
                      : 'Google Drive ბიბლიოთეკის საცავი'}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                    {driveAuth?.hasToken
                      ? `საქაღალდე: „${driveFolderName}“ · ან ჩასვი drive.google.com ბმული`
                      : 'დააკავშირეთ Google Drive, რომ PDF წიგნები შეინახოს Drive-ზე და არ დატვირთოს სერვერი'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setDriveModalOpen(true)}
                    className="ep-btn !py-1.5 !px-2.5 text-xs inline-flex items-center gap-1"
                  >
                    <FolderCog size={13} />
                    <span>Drive მართვა / არჩევა</span>
                  </button>
                  {onConnectDrive && !driveAuth?.hasToken && (
                    <GoogleSignInButton
                      loading={driveConnectBusy}
                      label="შესვლა"
                      onClick={async () => {
                        if (driveConnectBusy) return;
                        setDriveConnectBusy(true);
                        try {
                          await onConnectDrive();
                        } catch {
                          // user cancelled
                        } finally {
                          setDriveConnectBusy(false);
                        }
                      }}
                    />
                  )}
                </div>
              </div>

              {attachedDriveFile && (
                <div
                  className="rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  style={{ background: 'var(--subj-soft)', border: '1px solid var(--subj-accent)' }}
                >
                  <span className="truncate font-semibold">
                    Drive ფაილი არჩეულია: {attachedDriveFile.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttachedDriveFile(null)}
                    className="ep-btn !py-0.5 !px-2 text-[11px]"
                  >
                    მოხსნა
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <label
                  className="ep-btn flex items-center gap-2 text-xs sm:text-sm cursor-pointer"
                  style={{ background: 'var(--card)' }}
                >
                  <Upload size={15} style={{ color: 'var(--subj-text)' }} />
                  <span className="inline-flex items-center gap-1.5">
                    {selectedPdfFile ? (
                      <>
                        <FileText size={13} />
                        <span>{selectedPdfFile.name}</span>
                      </>
                    ) : driveAuth?.hasToken && driveStoragePref === 'drive' ? (
                      'PDF წიგნის ატვირთვა (Google Drive)'
                    ) : (
                      'PDF წიგნის ატვირთვა'
                    )}
                  </span>
                  <input
                    type="file"
                    accept="application/pdf,.pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0] || null;
                      setSelectedPdfFile(f);
                      setAttachedDriveFile(null);
                      if (f && !title.trim()) {
                        setTitle(f.name.replace(/\.pdf$/i, ''));
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                {selectedPdfFile && (
                  <button
                    type="button"
                    onClick={() => setSelectedPdfFile(null)}
                    className="ep-btn !py-1.5 !px-2.5 text-xs"
                  >
                    ფაილის მოხსნა
                  </button>
                )}
              </div>
            </div>
          )}

          <div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="მოკლე აღწერა ან შენიშვნა (სურვილისამებრ)..."
              className="ep-textarea w-full"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="text-xs font-semibold flex items-center gap-1.5"
              style={{ color: formMsg.startsWith('შეცდომა:') ? 'var(--bad)' : 'var(--ok)' }}
            >
              {formMsg && (
                <>
                  {formMsg.startsWith('შეცდომა:') ? <AlertTriangle size={13} /> : <CheckCircle2 size={13} />}
                  <span>{formMsg}</span>
                </>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="ep-btn primary ep-oct-btn flex items-center gap-1.5 disabled:opacity-50"
            >
              <Plus size={16} />
              <span>{submitting ? 'იტვირთება...' : 'ბიბლიოთეკაში დამატება'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Search & Filters */}
      <div className="materials-toolbar">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--muted)' }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ძებნა ბიბლიოთეკაში..."
            className="ep-input w-full !pl-9"
          />
        </div>

        <div className="flex gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => setFilterKind('all')}
            className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] tabular-nums ${
              filterKind === 'all' ? 'active' : ''
            }`}
          >
            ყველა ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterKind('youtube')}
            className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] tabular-nums ${
              filterKind === 'youtube' ? 'active' : ''
            }`}
          >
            YouTube ({items.filter((i) => i.kind === 'youtube').length})
          </button>
          <button
            type="button"
            onClick={() => setFilterKind('book')}
            className={`ep-btn !py-1.5 !px-3 text-xs min-h-[36px] tabular-nums ${
              filterKind === 'book' ? 'active' : ''
            }`}
          >
            წიგნები ({items.filter((i) => i.kind === 'book').length})
          </button>
        </div>

        <select
          value={filterScope}
          onChange={(e) => setFilterScope(e.target.value as 'all' | 'mine' | 'public')}
          className="ep-select !py-1.5 text-xs min-h-[36px]"
        >
          <option value="all">ყველა ხელმისაწვდომი</option>
          <option value="mine">მხოლოდ ჩემი</option>
          <option value="public">საერთო (ყველასთვის)</option>
        </select>

        <select
          value={filterCat}
          onChange={(e) => setFilterCat(e.target.value)}
          className="ep-select !py-1.5 text-xs min-h-[36px]"
        >
          <option value="__ALL__">ყველა კატეგორია</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* YouTube-Style Inline Video & Playlist Player */}
      {activeVideo && (
        <div
          className="rounded-2xl p-3.5 sm:p-4 space-y-3"
          style={{
            background: 'var(--card-2)',
            border: '1px solid var(--subj-accent)',
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-extrabold text-sm sm:text-base truncate flex items-center gap-2">
                {(activePlaylistTracks.length > 0 || activeVideo.youtubePlaylistId) && (
                  <ListVideo size={16} style={{ color: 'var(--subj-accent)' }} />
                )}
                <span className="truncate">{activeVideo.title}</span>
              </div>
              {activeTrack && (
                <div className="text-xs tabular-nums" style={{ color: 'var(--muted)' }}>
                  ახლა უკრავს: {safeTrackIdx + 1} / {activePlaylistTracks.length} — {activeTrack.title}
                </div>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {activeVideo.youtubePlaylistId && activePlaylistTracks.length === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    fetchYtPlaylistTracks(activeVideo.youtubePlaylistId!, activeVideo.youtubeId).then(
                      (res) => {
                        if (res.items.length > 0) setLazyResolvedActiveTracks(res.items);
                      }
                    );
                  }}
                  className="ep-btn !py-1 !px-2 text-xs inline-flex items-center gap-1"
                  title="პლეილისტის ვიდეოების ხელახლა წაკითხვა"
                >
                  <RefreshCw size={12} />
                  <span>სიის განახლება</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                className="ep-btn !p-1.5 min-w-[34px] min-h-[34px] flex items-center justify-center shrink-0"
                aria-label="დახურვა"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {activePlaylistTracks.length > 0 ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 items-start">
              {/* Main Video Frame */}
              <div className="lg:col-span-2 space-y-2">
                <iframe
                  className="w-full rounded-xl border border-[var(--border)] bg-black h-[260px] sm:h-[380px]"
                  src={activeVideoEmbedSrc}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                  title={activeTrack?.title || activeVideo.title}
                />
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-xs font-bold truncate">
                    {activeTrack?.title}
                  </div>
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <button
                      type="button"
                      disabled={safeTrackIdx <= 0}
                      onClick={() => setActivePlaylistIdx((i) => Math.max(0, i - 1))}
                      className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <ChevronLeft size={14} />
                      <span>წინა</span>
                    </button>
                    <span className="text-xs font-bold px-1.5" style={{ color: 'var(--muted)' }}>
                      {safeTrackIdx + 1} / {activePlaylistTracks.length}
                    </span>
                    <button
                      type="button"
                      disabled={safeTrackIdx >= activePlaylistTracks.length - 1}
                      onClick={() =>
                        setActivePlaylistIdx((i) =>
                          Math.min(activePlaylistTracks.length - 1, i + 1)
                        )
                      }
                      className="ep-btn !py-1 !px-2.5 text-xs min-h-[32px] inline-flex items-center gap-1 disabled:opacity-40"
                    >
                      <span>შემდეგი</span>
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>

              {/* YouTube-Style Queue Sidebar */}
              <div
                className="rounded-xl p-2.5 space-y-1.5 max-h-[420px] overflow-y-auto nice-scroll"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <div
                  className="text-xs font-extrabold px-1.5 pb-1.5 flex items-center justify-between tabular-nums"
                  style={{ borderBottom: '1px solid var(--border)' }}
                >
                  <span>პლეილისტის რიგი</span>
                  <span style={{ color: 'var(--subj-text)' }}>
                    {safeTrackIdx + 1}/{activePlaylistTracks.length}
                  </span>
                </div>

                {activePlaylistTracks.map((tr, idx) => {
                  const isPlaying = idx === safeTrackIdx;
                  return (
                    <button
                      key={`${tr.youtubeId}-${idx}`}
                      type="button"
                      onClick={() => setActivePlaylistIdx(idx)}
                      className="w-full flex items-center gap-2 p-1.5 rounded-lg text-left cursor-pointer transition-colors"
                      style={{
                        background: isPlaying ? 'var(--subj-soft)' : 'transparent',
                        border: `1px solid ${isPlaying ? 'var(--subj-accent)' : 'transparent'}`,
                        color: 'var(--text)',
                      }}
                    >
                      <span
                        className="text-[11px] font-extrabold tabular-nums w-4 text-center shrink-0"
                        style={{ color: isPlaying ? 'var(--subj-text)' : 'var(--muted)' }}
                      >
                        {isPlaying ? '▶' : idx + 1}
                      </span>
                      <img
                        src={`https://i.ytimg.com/vi/${tr.youtubeId}/hqdefault.jpg`}
                        alt={tr.title}
                        referrerPolicy="no-referrer"
                        className="w-16 h-10 object-cover rounded shrink-0 bg-black"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold leading-snug line-clamp-2">
                          {tr.title}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <iframe
              className="w-full rounded-xl border border-[var(--border)] bg-black h-[260px] sm:h-[400px]"
              src={activeVideoEmbedSrc}
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
              allowFullScreen
              title={activeVideo.title}
            />
          )}
        </div>
      )}

      {/* Inline PDF Book Reader */}
      {activeBookPdf && (
        <div className="pdf-viewer-box">
          <div className="pdf-viewer-header">
            <div className="min-w-0">
              <strong className="text-sm block truncate">{activeBookPdf.title}</strong>
              {activeBookPdf.storageSource === 'drive' && (
                <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                  ინახება Google Drive-ში
                </span>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {(activeBookPdf.driveWebViewLink || activeBookPdf.url) && (
                <a
                  href={activeBookPdf.driveWebViewLink || activeBookPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px] no-underline inline-flex items-center gap-1"
                >
                  <ExternalLink size={12} />
                  <span>{activeBookPdf.driveWebViewLink ? 'Drive-ში გახსნა' : 'ახალ ჩანართში'}</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setActiveBookPdf(null)}
                className="ep-btn !py-1.5 !px-3 text-xs min-h-[34px]"
              >
                დახურვა
              </button>
            </div>
          </div>
          <DrivePdfFrame
            url={activeBookPdf.url}
            title={activeBookPdf.title}
            driveFileId={activeBookPdf.driveFileId}
            drivePreviewUrl={activeBookPdf.drivePreviewUrl}
            driveWebViewLink={activeBookPdf.driveWebViewLink}
            storageSource={activeBookPdf.storageSource}
            isPublicLibrary
            className="pdf-frame"
          />
        </div>
      )}

      {/* Library Grid */}
      {filteredItems.length === 0 ? (
        <div
          className="rounded-xl p-6 text-center text-sm"
          style={{
            background: 'var(--card-2)',
            border: '1px dashed var(--border)',
            color: 'var(--muted)',
          }}
        >
          {isAdmin
            ? 'ბიბლიოთეკაში მასალა ჯერ არ არის. დაამატე YouTube ვიდეო/პლეილისტი ან ატვირთე PDF წიგნი ზემოთ მოცემული ფორმიდან.'
            : 'ბიბლიოთეკაში მასალა ჯერ არ არის დამატებული.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredItems.map((item) => {
            const linkedPdf = item.pdfId ? pdfs.find((p) => p.id === item.pdfId) : undefined;
            const rawPdfUrl = item.drivePreviewUrl || item.pdfUrl || linkedPdf?.drivePreviewUrl || linkedPdf?.url;
            const resolvedPdfUrl = rawPdfUrl
              ? rawPdfUrl.startsWith('/api/')
                ? apiUrl(rawPdfUrl)
                : rawPdfUrl
              : undefined;
            const resolvedDriveFileId = item.driveFileId || linkedPdf?.driveFileId;
            const resolvedDriveWebViewLink = item.driveWebViewLink || linkedPdf?.driveWebViewLink;
            const resolvedDrivePreviewUrl = item.drivePreviewUrl || linkedPdf?.drivePreviewUrl;
            const resolvedStorageSource = item.storageSource || linkedPdf?.storageSource;
            const thumbYtId = item.youtubeId || item.playlistItems?.[0]?.youtubeId;
            const thumbUrl = thumbYtId
              ? `https://i.ytimg.com/vi/${thumbYtId}/hqdefault.jpg`
              : null;
            const isPlaylist =
              Boolean(item.youtubePlaylistId) || (item.playlistItems?.length || 0) > 1;
            const playlistCount = item.playlistItems?.length || 0;
            const bookCover = resolveSubjectCoverMeta(item.category, allSubjects);

            return (
              <div
                key={item.id}
                className="rounded-xl overflow-hidden flex flex-col justify-between"
                style={{
                  background: 'var(--card-2)',
                  border: '1px solid var(--border)',
                }}
              >
                <div>
                  {/* Editorial Book Cover for Books/PDFs */}
                  {item.kind === 'book' && (
                    <div
                      className="relative h-40 px-5 py-4 flex flex-col justify-between overflow-hidden select-none"
                      style={{
                        background: bookCover.color,
                        color: '#ffffff',
                      }}
                    >
                      <div
                        className="absolute inset-y-0 left-0 w-3"
                        style={{
                          background: 'rgba(0, 0, 0, 0.24)',
                        }}
                      />
                      <div className="pl-2 flex items-center justify-between gap-2 text-[11px] font-semibold">
                        <span className="inline-flex items-center gap-1.5 truncate max-w-[200px] opacity-95">
                          <span className="text-sm">{bookCover.icon}</span>
                          <span className="truncate">{item.category}</span>
                        </span>
                        {(resolvedPdfUrl || resolvedDriveFileId) && (
                          <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">
                            {resolvedStorageSource === 'drive' ? 'Drive PDF' : 'PDF'}
                          </span>
                        )}
                      </div>

                      <div className="pl-2 space-y-1">
                        <div className="text-sm sm:text-base font-bold leading-snug line-clamp-2">
                          {item.title}
                        </div>
                        {item.authorOrChannel && (
                          <div className="text-[11px] font-medium opacity-85 truncate">
                            {item.authorOrChannel}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* YouTube Thumbnail + Playlist Strip */}
                  {item.kind === 'youtube' && (
                    <div className="relative aspect-video bg-black overflow-hidden">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex flex-col items-center justify-center gap-1 text-xs font-bold"
                          style={{ color: '#e2e8f0' }}
                        >
                          <ListVideo size={28} />
                          <span>YouTube პლეილისტი</span>
                        </div>
                      )}

                      {isPlaylist && (
                        <div className="absolute inset-y-0 right-0 w-24 bg-black/75 backdrop-blur-sm flex flex-col items-center justify-center gap-1 text-white px-2">
                          <ListVideo size={20} />
                          <span className="text-xs font-extrabold tabular-nums">
                            {playlistCount > 0 ? `${playlistCount} ვიდეო` : 'პლეილისტი'}
                          </span>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => openVideoPlayer(item, 0)}
                        className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/45 transition-colors cursor-pointer"
                        aria-label={`ჩართვა: ${item.title}`}
                      >
                        <span
                          className="w-12 h-12 rounded-full flex items-center justify-center shadow-lg"
                          style={{ background: 'var(--subj-accent)', color: '#fff' }}
                        >
                          <Play size={22} fill="currentColor" />
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="p-3.5">
                    <div
                      className="text-[11px] font-semibold mb-1.5 flex items-center gap-1.5 flex-wrap"
                      style={{ color: 'var(--muted)' }}
                    >
                      <span style={{ color: 'var(--subj-text)' }}>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {item.kind === 'youtube'
                          ? isPlaylist
                            ? 'YouTube პლეილისტი'
                            : 'YouTube'
                          : 'წიგნი / PDF'}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        style={{
                          color: item.visibility === 'public' ? 'var(--ok)' : 'var(--warn)',
                        }}
                      >
                        {item.visibility === 'public' ? 'ყველასთან ჩანს' : 'დამალული'}
                      </span>
                    </div>

                    <h3 className="m-0 text-sm sm:text-base font-bold leading-snug mb-1">
                      {item.title}
                    </h3>

                    {(item.authorOrChannel || item.ownerName) && (
                      <div className="text-xs mb-1.5" style={{ color: 'var(--muted)' }}>
                        {item.authorOrChannel ? `${item.authorOrChannel}` : ''}
                        {item.authorOrChannel && item.ownerName ? ' · ' : ''}
                        {item.ownerName ? `დაამატა: ${item.ownerName}` : ''}
                      </div>
                    )}

                    {item.notes && (
                      <p className="text-xs leading-relaxed m-0 mt-1" style={{ color: 'var(--muted)' }}>
                        {item.notes}
                      </p>
                    )}
                  </div>
                </div>

                <div
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 flex-wrap"
                  style={{ borderTop: '1px solid var(--border)' }}
                >
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {item.kind === 'youtube' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openVideoPlayer(item, 0)}
                          className="ep-btn primary !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1"
                        >
                          {isPlaylist ? <ListVideo size={13} /> : <Play size={13} />}
                          <span>{isPlaylist ? 'პლეილისტის გახსნა' : 'ყურება'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onPlayInMediaPanel({
                              id: thumbYtId,
                              playlistId: item.youtubePlaylistId,
                              title: item.title,
                              tracks: item.playlistItems,
                            })
                          }
                          className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px]"
                        >
                          ფლეიერში
                        </button>
                      </>
                    ) : (
                      <>
                        {(resolvedPdfUrl || resolvedDriveFileId) && (
                          <button
                            type="button"
                            onClick={() =>
                              setActiveBookPdf({
                                title: item.title,
                                url: resolvedPdfUrl || '',
                                driveFileId: resolvedDriveFileId,
                                drivePreviewUrl: resolvedDrivePreviewUrl,
                                driveWebViewLink: resolvedDriveWebViewLink,
                                storageSource: resolvedStorageSource,
                              })
                            }
                            className="ep-btn primary !py-1.5 !px-2.5 text-xs min-h-[34px] flex items-center gap-1"
                          >
                            <FileText size={13} />
                            <span>წაკითხვა</span>
                          </button>
                        )}
                        {isAdmin && item.pdfId && (
                          <button
                            type="button"
                            onClick={() => onOpenAiGenerator(item)}
                            className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1"
                            title="AI ტესტის გენერაცია ამ PDF წიგნიდან"
                          >
                            <Sparkles size={13} style={{ color: 'var(--subj-accent)' }} />
                            <span>AI ტესტი</span>
                          </button>
                        )}
                        {(item.url || resolvedDriveWebViewLink) && (
                          <a
                            href={resolvedDriveWebViewLink || item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ep-btn !py-1.5 !px-2.5 text-xs min-h-[34px] inline-flex items-center gap-1 no-underline"
                          >
                            <ExternalLink size={13} />
                            <span>{resolvedDriveWebViewLink ? 'Drive' : 'გახსნა'}</span>
                          </a>
                        )}
                      </>
                    )}
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1 flex-wrap">
                      {onUpdateItem && (
                        <button
                          type="button"
                          onClick={() => openEditItem(item)}
                          title="ჩასწორება"
                          className="ep-btn !py-1 !px-2 text-[11px] min-h-[32px] inline-flex items-center gap-1"
                          style={{ color: 'var(--subj-text)' }}
                        >
                          <Pencil size={12} />
                          <span>ჩასწორება</span>
                        </button>
                      )}
                      {onToggleVisibility && (
                        <button
                          type="button"
                          onClick={() =>
                            onToggleVisibility(
                              item.id,
                              item.visibility === 'public' ? 'personal' : 'public'
                            )
                          }
                          className="ep-btn !py-1 !px-2 text-[11px] min-h-[32px] inline-flex items-center gap-1"
                          title={
                            item.visibility === 'public'
                              ? 'დამალე სხვებისგან'
                              : 'გამოაჩინე ყველასთან'
                          }
                        >
                          {item.visibility === 'public' ? (
                            <>
                              <EyeOff size={12} />
                              <span>დამალვა</span>
                            </>
                          ) : (
                            <>
                              <Eye size={12} />
                              <span>გამოჩენა</span>
                            </>
                          )}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setPendingDeleteItem(item)}
                        title="წაშლა"
                        className="ep-btn danger-btn !p-1.5 min-w-[32px] min-h-[32px] flex items-center justify-center"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Library Item Modal */}
      {isAdmin && editingItem && (
        <div
          className="fixed inset-0 z-[950] flex items-center justify-center p-4"
          style={{ background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingItem(null);
          }}
        >
          <form
            onSubmit={handleSaveEditItem}
            className="dl-modal-panel w-full max-w-lg p-5 space-y-3"
          >
            <div className="dl-modal-header -mx-5 -mt-5 px-5 py-3.5 mb-2 flex items-center justify-between gap-2">
              <h3 className="m-0 text-base font-extrabold flex items-center gap-2">
                <Pencil size={15} style={{ color: 'var(--subj-accent)' }} />
                <span>მასალის ჩასწორება</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="ep-btn !p-1.5 min-w-[32px] min-h-[32px]"
                aria-label="დახურვა"
              >
                <X size={15} />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                  სათაური
                </label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="ep-input w-full"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                    საგანი / კატეგორია
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value)}
                    className="ep-select w-full"
                  >
                    {categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                    ხილვადობა
                  </label>
                  <select
                    value={editVisibility}
                    onChange={(e) => setEditVisibility(e.target.value as 'public' | 'personal')}
                    className="ep-select w-full"
                  >
                    <option value="public">ყველასთან ჩანს</option>
                    <option value="personal">დამალული (პირადი)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                    {editingItem.kind === 'youtube' ? 'არხი / ლექტორი' : 'ავტორი'}
                  </label>
                  <input
                    type="text"
                    value={editAuthor}
                    onChange={(e) => setEditAuthor(e.target.value)}
                    className="ep-input w-full"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                    ბმული (URL)
                  </label>
                  <input
                    type="text"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    className="ep-input w-full"
                  />
                </div>
              </div>

              <div>
                <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                  შენიშვნა / აღწერა
                </label>
                <textarea
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="ep-textarea w-full"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="ep-btn !py-1.5 !px-3.5 text-xs"
              >
                გაუქმება
              </button>
              <button
                type="submit"
                disabled={editSaving || !editTitle.trim()}
                className="ep-btn primary ep-oct-btn !py-1.5 !px-4 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save size={13} />
                <span>{editSaving ? 'ინახება...' : 'შენახვა'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Google Drive Library Management Popup Modal */}
      {isAdmin && driveModalOpen && (
        <div
          className="fixed inset-0 z-[955] flex items-center justify-center p-4"
          style={{ background: 'rgba(2, 6, 23, 0.72)', backdropFilter: 'blur(6px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setDriveModalOpen(false);
          }}
        >
          <div
            className="dl-modal-panel w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden"
            style={{
              color: 'var(--text)',
            }}
          >
            <div
              className="dl-modal-header flex items-center justify-between gap-2 px-5 py-3.5 shrink-0"
            >
              <div className="flex items-center gap-2">
                <HardDrive size={17} style={{ color: 'var(--subj-accent)' }} />
                <div>
                  <h3 className="m-0 text-sm sm:text-base font-bold">
                    Google Drive ბიბლიოთეკის მართვა
                  </h3>
                  <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                    დააკავშირე ანგარიში, შეცვალე საქაღალდე და აირჩიე ან ატვირთე Drive PDF წიგნები
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDriveModalOpen(false)}
                className="ep-btn !p-1.5 min-w-[32px] min-h-[32px]"
                aria-label="დახურვა"
              >
                <X size={15} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto nice-scroll p-5 space-y-4 text-xs">
              {/* Account Connection Card */}
              <div
                className="rounded-xl p-3.5 flex flex-wrap items-center justify-between gap-3"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="min-w-0">
                  <div className="font-bold">
                    {driveAuth?.hasToken
                      ? `დაკავშირებულია: ${driveAuth.displayName || driveAuth.email || 'Google Drive'}`
                      : 'Google Drive არ არის დაკავშირებული'}
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--muted)' }}>
                    {driveAuth?.email || 'შედით Google ანგარიშით ბიბლიოთეკის ფაილების Drive-ზე შესანახად'}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {onConnectDrive && (
                    <GoogleSignInButton
                      loading={driveConnectBusy}
                      label={driveAuth?.hasToken ? 'სხვა ანგარიში / განახლება' : 'Google Drive-ით შესვლა'}
                      onClick={async () => {
                        if (driveConnectBusy) return;
                        setDriveConnectBusy(true);
                        try {
                          await onConnectDrive();
                          setDriveModalMsg('Google Drive წარმატებით დაკავშირდა.');
                        } catch {
                          // cancelled
                        } finally {
                          setDriveConnectBusy(false);
                        }
                      }}
                    />
                  )}
                  {driveAuth?.hasToken && onDisconnectDrive && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDisconnectDrive();
                        setDriveFiles([]);
                        setDriveModalMsg('Google Drive გამოირთო.');
                      }}
                      className="ep-btn !py-1.5 !px-3 text-xs inline-flex items-center gap-1"
                    >
                      <LogOut size={13} />
                      <span>გამოსვლა</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Upload Target & Folder Settings */}
              <div
                className="rounded-xl p-3.5 space-y-3"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="font-bold">საცავისა და საქაღალდის პარამეტრები</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                      სად აიტვირთოს ახალი PDF წიგნები?
                    </label>
                    <select
                      value={driveStoragePref}
                      onChange={(e) =>
                        saveDrivePreferences(
                          e.target.value === 'server' ? 'server' : 'drive',
                          driveFolderName
                        )
                      }
                      className="ep-select w-full text-xs"
                    >
                      <option value="drive">Google Drive (რეკომენდებული)</option>
                      <option value="server">სერვერი / ლოკალური საცავი</option>
                    </select>
                  </div>
                  <div>
                    <label className="block mb-1 font-semibold" style={{ color: 'var(--muted)' }}>
                      Google Drive საქაღალდის სახელი
                    </label>
                    <input
                      type="text"
                      value={driveFolderName}
                      onChange={(e) => saveDrivePreferences(driveStoragePref, e.target.value)}
                      placeholder={LIBRARY_DRIVE_FOLDER}
                      className="ep-input w-full text-xs"
                    />
                  </div>
                </div>
              </div>

              {/* Existing Drive PDFs Picker */}
              <div
                className="rounded-xl p-3.5 space-y-2.5"
                style={{ background: 'var(--card-2)', border: '1px solid var(--border)' }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold">Drive-ზე ატვირთული PDF წიგნები</div>
                    <div className="text-[11px]" style={{ color: 'var(--muted)' }}>
                      შეგიძლიათ აირჩიოთ უკვე ატვირთული PDF და 1 კლიკით მიამაგროთ ბიბლიოთეკას
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={driveFilesLoading || !driveAuth?.hasToken}
                    onClick={() => void handleLoadDriveFiles()}
                    className="ep-btn primary !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={driveFilesLoading ? 'animate-spin' : ''} />
                    <span>{driveFilesLoading ? 'იტვირთება...' : 'Drive ფაილების ნახვა'}</span>
                  </button>
                </div>

                {driveModalMsg && (
                  <div className="text-xs font-semibold" style={{ color: 'var(--subj-text)' }}>
                    {driveModalMsg}
                  </div>
                )}

                {driveFiles.length > 0 && (
                  <div className="space-y-1.5 max-h-56 overflow-y-auto nice-scroll">
                    {driveFiles.map((f) => (
                      <div
                        key={f.fileId}
                        className="rounded-lg p-2.5 flex items-center justify-between gap-2"
                        style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="font-bold truncate">{f.name}</div>
                          <div className="text-[10px]" style={{ color: 'var(--muted)' }}>
                            {f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString('ka-GE') : 'Drive PDF'}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <a
                            href={f.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ep-btn !py-1 !px-2 text-[11px] no-underline"
                          >
                            გახსნა
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              setAddKind('book');
                              setFormOpen(true);
                              setAttachedDriveFile(f);
                              setSelectedPdfFile(null);
                              if (!title.trim()) setTitle(f.name.replace(/\.pdf$/i, ''));
                              setUrlInput(f.webViewLink);
                              setDriveModalOpen(false);
                            }}
                            className="ep-btn primary !py-1 !px-2.5 text-[11px]"
                          >
                            ფორმაში ჩასმა
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deleting Library Books / Videos (and Drive files) */}
      <ConfirmModal
        open={Boolean(pendingDeleteItem)}
        title="ბიბლიოთეკის მასალის წაშლა"
        message={
          pendingDeleteItem
            ? pendingDeleteItem.driveFileId
              ? `დარწმუნებული ხართ, რომ გსურთ „${pendingDeleteItem.title}“-ის წაშლა? ეს წიგნი ასევე წაიშლება თქვენი Google Drive-იდან.`
              : `დარწმუნებული ხართ, რომ გსურთ „${pendingDeleteItem.title}“-ის წაშლა?`
            : ''
        }
        confirmLabel="წაშლა"
        busy={deleteBusy}
        onConfirm={async () => {
          if (!pendingDeleteItem || deleteBusy) return;
          setDeleteBusy(true);
          try {
            await onDeleteItem(pendingDeleteItem.id);
            setPendingDeleteItem(null);
          } finally {
            setDeleteBusy(false);
          }
        }}
        onCancel={() => {
          if (!deleteBusy) setPendingDeleteItem(null);
        }}
      />
    </div>
  );
};
