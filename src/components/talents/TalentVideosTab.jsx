import React, { useMemo, useRef, useState } from 'react';
import {
  Video,
  Upload,
  Link2,
  Trash2,
  Download,
  ExternalLink,
  Loader2,
  AlertCircle,
  X,
  Plus,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase';
import {
  ALLOWED_VIDEO_TYPES,
  MAX_VIDEO_BYTES,
  deleteMediaFromR2,
  uploadMediaToR2,
} from '../../services/storageService';
import { logActivity, resolveActorName } from '../../services/auditLogService';
import { useAuth } from '../../context/AuthContext';
import { stripEmojis } from '../../utils/fichaValidation';

const ALLOWED_VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'webm']);

function formatFileSize(bytes) {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '';
  if (num < 1024 * 1024) {
    return `${Math.max(1, Math.round(num / 1024))} KB`;
  }
  return `${(num / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}

function formatDatePtBr(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR');
}

function parseExternalVideoUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

  // YouTube
  if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (parsed.pathname === '/watch') {
      const id = parsed.searchParams.get('v')?.trim();
      if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
        return {
          sourceType: 'youtube',
          url: trimmed,
          embedUrl: `https://www.youtube.com/embed/${id}`,
          label: 'YouTube',
        };
      }
    }
    const pathMatch = parsed.pathname.match(/^\/(shorts|embed)\/([a-zA-Z0-9_-]{6,20})/);
    if (pathMatch?.[2]) {
      return {
        sourceType: 'youtube',
        url: trimmed,
        embedUrl: `https://www.youtube.com/embed/${pathMatch[2]}`,
        label: 'YouTube',
      };
    }
  }

  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
    if (id && /^[a-zA-Z0-9_-]{6,20}$/.test(id)) {
      return {
        sourceType: 'youtube',
        url: trimmed,
        embedUrl: `https://www.youtube.com/embed/${id}`,
        label: 'YouTube',
      };
    }
  }

  // Vimeo
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const vimeoMatch = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/);
    if (vimeoMatch?.[1]) {
      return {
        sourceType: 'vimeo',
        url: trimmed,
        embedUrl: `https://player.vimeo.com/video/${vimeoMatch[1]}`,
        label: 'Vimeo',
      };
    }
  }

  return null;
}

function normalizeVideoEntry(entry, idx = 0) {
  if (!entry) return null;
  if (typeof entry === 'string') {
    const cleanUrl = entry.trim();
    if (!cleanUrl) return null;
    const external = parseExternalVideoUrl(cleanUrl);
    return {
      id: `video-${idx}-${cleanUrl.slice(-8)}`,
      title: `Vídeo #${idx + 1}`,
      url: cleanUrl,
      key: null,
      sourceType: external ? external.sourceType : 'r2',
      embedUrl: external ? external.embedUrl : null,
      contentType: null,
      size: null,
      createdAt: null,
    };
  }

  if (typeof entry !== 'object') return null;
  const cleanUrl = String(entry.url || entry.videoUrl || '').trim();
  if (!cleanUrl) return null;

  const external = parseExternalVideoUrl(cleanUrl);
  const sourceType =
    entry.sourceType || (external ? external.sourceType : 'r2');

  return {
    id:
      (typeof entry.id === 'string' && entry.id.trim()) ||
      `video-${idx}-${cleanUrl.slice(-8)}`,
    title:
      stripEmojis(String(entry.title || entry.label || entry.name || '')).trim() ||
      `Vídeo #${idx + 1}`,
    url: cleanUrl,
    key: typeof entry.key === 'string' && entry.key.trim() ? entry.key.trim() : null,
    sourceType,
    embedUrl: entry.embedUrl || (external ? external.embedUrl : null),
    contentType: entry.contentType || null,
    size: typeof entry.size === 'number' ? entry.size : null,
    createdAt: entry.createdAt || entry.updatedAtIso || null,
  };
}

export function extractTalentVideos(
  talent,
  { addedItems = [], deletedIds = new Set() } = {}
) {
  if (!talent || typeof talent !== 'object') return [];
  const seen = new Set();
  const list = [];

  const pushRaw = (entry) => {
    const normalized = normalizeVideoEntry(entry, list.length);
    if (!normalized) return;
    if (deletedIds.has(normalized.id) || deletedIds.has(normalized.url)) return;
    const dedupeKey = normalized.url;
    if (seen.has(dedupeKey)) return;
    seen.add(dedupeKey);
    list.push(normalized);
  };

  if (Array.isArray(talent.videos)) {
    talent.videos.forEach(pushRaw);
  }
  if (Array.isArray(talent.overview?.video)) {
    talent.overview.video.forEach(pushRaw);
  }
  if (Array.isArray(addedItems)) {
    addedItems.forEach(pushRaw);
  }

  return list;
}

export default function TalentVideosTab({
  talent,
  videos = [],
  onVideoAdded,
  onVideoDeleted,
  onVideoDeleteRevert,
}) {
  const { user } = useAuth();
  const fileInputRef = useRef(null);

  const [mode, setMode] = useState(null); // 'upload' | 'link' | null
  const [titleInput, setTitleInput] = useState('');
  const [linkInput, setLinkInput] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const sortedVideos = useMemo(() => {
    return [...videos].sort((a, b) => {
      const msA = Date.parse(a?.createdAt || '') || 0;
      const msB = Date.parse(b?.createdAt || '') || 0;
      return msB - msA;
    });
  }, [videos]);

  if (!talent) return null;

  const talentDisplayName =
    talent.stageName || talent.fullName || 'Talento';

  const resetPanel = () => {
    setMode(null);
    setTitleInput('');
    setLinkInput('');
    setSelectedFile(null);
    setUploadProgress(0);
    setErrorMsg('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const persistVideosList = async (nextList) => {
    const cleanList = nextList.map((item) => ({
      id: item.id,
      title: item.title,
      url: item.url,
      key: item.key || null,
      sourceType: item.sourceType || 'r2',
      embedUrl: item.embedUrl || null,
      contentType: item.contentType || null,
      size: typeof item.size === 'number' ? item.size : null,
      createdAt: item.createdAt || new Date().toISOString(),
    }));

    const talentRef = doc(db, 'talents', talent.id);
    await updateDoc(talentRef, {
      videos: cleanList,
      'overview.video': cleanList,
      updatedAt: serverTimestamp(),
      updatedAtIso: new Date().toISOString(),
    });
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    setErrorMsg('');
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const mime = String(file.type || '').trim().toLowerCase();
    const ext = String(file.name || '').split('.').pop()?.toLowerCase() || '';
    const isValidType =
      ALLOWED_VIDEO_TYPES.has(mime) || ALLOWED_VIDEO_EXTENSIONS.has(ext);

    if (!isValidType) {
      setSelectedFile(null);
      setErrorMsg(
        'Formato inválido. Envie apenas vídeos nos formatos MP4, WebM ou MOV.'
      );
      return;
    }

    if (file.size > MAX_VIDEO_BYTES) {
      setSelectedFile(null);
      setErrorMsg(
        'O arquivo excede o limite máximo de 100 MB permitido para upload.'
      );
      return;
    }

    setSelectedFile(file);
  };

  const handleUploadVideo = async (event) => {
    event.preventDefault();
    if (isUploading) return;

    if (!selectedFile) {
      setErrorMsg('Selecione um arquivo de vídeo (.mp4, .webm ou .mov) para enviar.');
      return;
    }

    setErrorMsg('');
    setIsUploading(true);
    setUploadProgress(0);

    try {
      const uploaded = await uploadMediaToR2(
        selectedFile,
        `talents/${talent.id}/videos`,
        {
          onProgress: (pct) => setUploadProgress(pct),
          returnMetadata: true,
        }
      );

      const cleanTitle =
        stripEmojis(titleInput).trim() ||
        stripEmojis(selectedFile.name.replace(/\.[^.]+$/, '')).trim() ||
        'Vídeo do talento';

      const newEntry = {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        url: uploaded.publicUrl,
        key: uploaded.key || null,
        sourceType: 'r2',
        embedUrl: null,
        contentType: uploaded.contentType || selectedFile.type || 'video/mp4',
        size: uploaded.size || selectedFile.size || null,
        createdAt: new Date().toISOString(),
      };

      const nextList = [newEntry, ...videos];
      await persistVideosList(nextList);
      onVideoAdded?.(newEntry);

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `Enviou o vídeo "${cleanTitle}" para ${talentDisplayName}.`,
        });
      } catch {
        // Logging failure must not block media save
      }

      resetPanel();
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível enviar o vídeo. Tente novamente.'
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleAddExternalLink = async (event) => {
    event.preventDefault();
    if (isSavingLink) return;

    const parsed = parseExternalVideoUrl(linkInput);
    if (!parsed) {
      setErrorMsg(
        'Informe um link válido do YouTube ou Vimeo (ex.: https://youtu.be/... ou https://vimeo.com/...).'
      );
      return;
    }

    setErrorMsg('');
    setIsSavingLink(true);

    try {
      const cleanTitle =
        stripEmojis(titleInput).trim() || `Vídeo (${parsed.label})`;

      const newEntry = {
        id: `vid-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanTitle,
        url: parsed.url,
        key: null,
        sourceType: parsed.sourceType,
        embedUrl: parsed.embedUrl,
        contentType: null,
        size: null,
        createdAt: new Date().toISOString(),
      };

      const nextList = [newEntry, ...videos];
      await persistVideosList(nextList);
      onVideoAdded?.(newEntry);

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `Adicionou o link de vídeo "${cleanTitle}" para ${talentDisplayName}.`,
        });
      } catch {
        // Logging failure must not block media save
      }

      resetPanel();
    } catch (err) {
      setErrorMsg(
        err?.message || 'Não foi possível salvar o link do vídeo.'
      );
    } finally {
      setIsSavingLink(false);
    }
  };

  const handleDeleteVideo = async (item) => {
    if (!item || deletingId) return;
    setErrorMsg('');
    setDeletingId(item.id);
    onVideoDeleted?.(item.id);

    try {
      const remaining = videos.filter(
        (v) => v.id !== item.id && v.url !== item.url
      );
      await persistVideosList(remaining);

      if (item.sourceType === 'r2') {
        await deleteMediaFromR2([item.key || item.url]);
      }

      try {
        await logActivity({
          action: 'talent_updated',
          talentId: talent.id,
          talentName: talentDisplayName,
          actorName: resolveActorName(user),
          details: `Removeu o vídeo "${item.title}" de ${talentDisplayName}.`,
        });
      } catch {
        // Logging failure must not block media deletion
      }
    } catch (err) {
      onVideoDeleteRevert?.(item.id);
      setErrorMsg(
        err?.message || 'Não foi possível excluir o vídeo. Tente novamente.'
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Cabeçalho da aba */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-[#F4F4F5]">
            Vídeos do Talento
          </h3>
          <p className="text-xs text-[#A1A1AA]">
            Envie vídeos em MP4, WebM ou MOV (até 100 MB) ou vincule links do YouTube e Vimeo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setMode((prev) => (prev === 'link' ? null : 'link'));
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#27272A] bg-[#141417] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Adicionar link</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setMode((prev) => (prev === 'upload' ? null : 'upload'));
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Enviar vídeo</span>
          </button>
        </div>
      </div>

      {/* Alerta de erro */}
      {errorMsg && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 flex items-start justify-between gap-2.5">
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <p className="text-xs text-red-400 leading-relaxed">{errorMsg}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            aria-label="Fechar aviso"
            className="text-red-400 hover:text-red-300 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Painel de Upload */}
      {mode === 'upload' && (
        <form
          onSubmit={handleUploadVideo}
          className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F4F4F5]">
              Enviar arquivo de vídeo
            </span>
            <button
              type="button"
              onClick={resetPanel}
              disabled={isUploading}
              className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Título / Rótulo (opcional)
              </label>
              <input
                type="text"
                value={titleInput}
                disabled={isUploading}
                onChange={(e) => setTitleInput(stripEmojis(e.target.value))}
                placeholder="Ex.: Apresentação, Passarela, Book em vídeo"
                maxLength={80}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Arquivo (.mp4, .webm, .mov — máx. 100 MB)
              </label>
              <input
                ref={fileInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                disabled={isUploading}
                onChange={handleFileChange}
                className="block w-full text-xs text-[#A1A1AA] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-[#27272A] file:bg-[#09090B] file:text-xs file:font-medium file:text-[#F4F4F5] hover:file:bg-[#27272A]/60 cursor-pointer"
              />
            </div>
          </div>

          {selectedFile && (
            <p className="text-[11px] text-[#A1A1AA]">
              Selecionado:{' '}
              <span className="text-[#F4F4F5] font-medium">
                {selectedFile.name}
              </span>{' '}
              ({formatFileSize(selectedFile.size)})
            </p>
          )}

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-[#A1A1AA]">
                <span>Enviando vídeo...</span>
                <span className="tabular-nums font-medium text-[#F4F4F5]">
                  {uploadProgress}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#27272A] overflow-hidden">
                <div
                  className="h-full bg-[#FAFAFA] transition-all duration-150"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isUploading || !selectedFile}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Enviando...</span>
                </>
              ) : (
                <>
                  <Upload className="w-3.5 h-3.5" />
                  <span>Confirmar envio</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Painel de Link Externo */}
      {mode === 'link' && (
        <form
          onSubmit={handleAddExternalLink}
          className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#F4F4F5]">
              Adicionar link do YouTube ou Vimeo
            </span>
            <button
              type="button"
              onClick={resetPanel}
              disabled={isSavingLink}
              className="text-xs text-[#A1A1AA] hover:text-[#F4F4F5] disabled:opacity-50 cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                Título / Rótulo (opcional)
              </label>
              <input
                type="text"
                value={titleInput}
                disabled={isSavingLink}
                onChange={(e) => setTitleInput(stripEmojis(e.target.value))}
                placeholder="Ex.: Showreel 2026, Campanha"
                maxLength={80}
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-zinc-200">
                URL do vídeo *
              </label>
              <input
                type="url"
                value={linkInput}
                disabled={isSavingLink}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="w-full px-3 py-2 rounded-lg bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder:text-[#71717A] focus:outline-none focus:border-zinc-500"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSavingLink || !linkInput.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
            >
              {isSavingLink ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Salvando...</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5" />
                  <span>Salvar link</span>
                </>
              )}
            </button>
          </div>
        </form>
      )}

      {/* Grade de vídeos ou estado vazio */}
      {sortedVideos.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {sortedVideos.map((item) => {
            const isDeleting = deletingId === item.id;
            const sizeLabel = formatFileSize(item.size);
            const dateLabel = formatDatePtBr(item.createdAt);
            const isExternal =
              item.sourceType === 'youtube' || item.sourceType === 'vimeo';

            return (
              <div
                key={item.id}
                className="bg-[#141417] border border-[#27272A] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="bg-black aspect-video w-full relative">
                  {isExternal && item.embedUrl ? (
                    <iframe
                      src={item.embedUrl}
                      title={item.title}
                      loading="lazy"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="w-full h-full border-0"
                    />
                  ) : (
                    <video
                      controls
                      preload="metadata"
                      playsInline
                      src={item.url}
                      className="w-full h-full object-contain bg-black"
                    />
                  )}
                </div>

                <div className="p-3.5 flex flex-col gap-2.5 flex-1 justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[#F4F4F5] truncate">
                        {item.title}
                      </h4>
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[#A1A1AA] shrink-0 uppercase">
                        {item.sourceType === 'youtube'
                          ? 'YouTube'
                          : item.sourceType === 'vimeo'
                          ? 'Vimeo'
                          : 'Arquivo'}
                      </span>
                    </div>

                    {(sizeLabel || dateLabel) && (
                      <p className="text-[11px] text-[#71717A] tabular-nums">
                        {[sizeLabel, dateLabel].filter(Boolean).join(' • ')}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#27272A]">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={!isExternal ? `${item.title || 'video'}` : undefined}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] transition-colors"
                    >
                      {isExternal ? (
                        <>
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Abrir link</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-3.5 h-3.5" />
                          <span>Baixar</span>
                        </>
                      )}
                    </a>

                    <button
                      type="button"
                      disabled={Boolean(deletingId)}
                      onClick={() => handleDeleteVideo(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      {isDeleting ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Excluindo...</span>
                        </>
                      ) : (
                        <>
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Excluir</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#141417] border border-[#27272A] rounded-xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center mx-auto text-[#F4F4F5]">
            <Video className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-sm font-semibold text-[#F4F4F5]">
              Vídeos — Sem registros
            </h3>
            <p className="text-xs text-[#A1A1AA] leading-relaxed">
              Nenhum showreel ou vídeo cadastrado ainda. Envie um arquivo MP4/WebM/MOV ou adicione um link do YouTube ou Vimeo.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
