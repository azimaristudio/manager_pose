import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Calendar,
  Clock,
  User,
  MapPin,
  Briefcase,
  Trash2,
  Pencil,
  Check,
  Loader2,
  AlertTriangle,
  Cake,
} from 'lucide-react';
import {
  CALENDAR_EVENT_CATEGORIES,
  dateKeyToIso,
  formatDateIsoFromDate,
  isoToDateKey,
  resolveCategoryMeta,
} from '../../../services/calendarEventsService';
import { stripEmojis } from '../../../utils/fichaValidation';
import { toBrazilianTitleCase } from '../../../utils/textFormatters';
import SmartImage from '../../ui/SmartImage';

export default function EventDetailModal({
  isOpen,
  mode = 'view', // 'view' | 'edit' | 'create'
  event = null,
  talents = [],
  defaultTalent = null,
  defaultDateIso = '',
  defaultCategoryKey = '',
  onClose,
  onCreate,
  onUpdate,
  onDelete,
}) {
  const [isEditing, setIsEditing] = useState(mode === 'edit' || mode === 'create');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [categoryKey, setCategoryKey] = useState('compromisso');
  const [title, setTitle] = useState('');
  const [dateIso, setDateIso] = useState('');
  const [endDateIso, setEndDateIso] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [talentId, setTalentId] = useState('');
  const [talentName, setTalentName] = useState('');
  const [client, setClient] = useState('');
  const [location, setLocation] = useState('');
  const [division, setDivision] = useState('');
  const [notes, setNotes] = useState('');

  const activeTalents = useMemo(
    () =>
      (Array.isArray(talents) ? talents : [])
        .filter(
          (t) =>
            t &&
            t.isDeleted !== true &&
            t.trashed !== true &&
            t.deleted !== true
        )
        .map((t) => ({
          id: String(t.id),
          name:
            toBrazilianTitleCase(
              t.stageName ||
                t.nomeArtistico ||
                t.fullName ||
                t.nomeCompleto ||
                'Sem nome'
            ) || 'Sem nome',
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
    [talents]
  );

  useEffect(() => {
    if (!isOpen) return;
    setConfirmDelete(false);
    setBusy(false);
    setErrorMsg('');

    if (mode === 'create') {
      const todayIso = defaultDateIso || formatDateIsoFromDate(new Date());
      const resolvedCategory = defaultCategoryKey
        ? resolveCategoryMeta(defaultCategoryKey).key
        : 'compromisso';
      setIsEditing(true);
      setCategoryKey(resolvedCategory);
      setTitle('');
      setDateIso(todayIso);
      setEndDateIso(todayIso);
      setStartTime('09:00');
      setEndTime('');
      setTalentId(defaultTalent?.id ? String(defaultTalent.id) : '');
      setTalentName(defaultTalent?.name || '');
      setClient('');
      setLocation('');
      setDivision('');
      setNotes('');
      return;
    }

    setIsEditing(mode === 'edit' && !event?.readOnly);
    const meta = resolveCategoryMeta(event?.categoryKey || event?.type);
    const startIso =
      event?.dateIso ||
      dateKeyToIso(event?.dateKey) ||
      formatDateIsoFromDate(new Date());
    const finishIso =
      event?.endDateIso || dateKeyToIso(event?.endDateKey) || startIso;

    setCategoryKey(meta.key);
    setTitle(event?.title || '');
    setDateIso(startIso);
    setEndDateIso(finishIso);
    setStartTime(event?.startTime || '');
    setEndTime(event?.endTime || '');
    setTalentId(event?.talentId ? String(event.talentId) : '');
    const rawTalentName = stripEmojis(event?.talentName || event?.talent || '').trim();
    setTalentName(rawTalentName ? toBrazilianTitleCase(rawTalentName) : '');
    setClient(event?.client || '');
    setLocation(event?.location || event?.address || '');
    setDivision(event?.division || event?.department || '');
    setNotes(event?.notes || '');
  }, [isOpen, mode, event, defaultTalent, defaultDateIso, defaultCategoryKey]);

  if (!isOpen) return null;
  if (mode !== 'create' && !event) return null;

  const categoryMeta = resolveCategoryMeta(categoryKey);
  const isReadOnly = mode !== 'create' && Boolean(event?.readOnly);
  const isBirthdayPreview = mode === 'view' && event?.source === 'birthday';
  const displayTalentName = event?.talentName
    ? toBrazilianTitleCase(event.talentName)
    : '';
  const birthdayInitials = (displayTalentName || 'T')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  const originalBirthDateLabel =
    event?.birthDay && event?.birthMonth && event?.birthYear
      ? `${String(event.birthDay).padStart(2, '0')}/${String(
          event.birthMonth
        ).padStart(2, '0')}/${event.birthYear}`
      : '';

  const handleTalentSelectChange = (selectedId) => {
    setTalentId(selectedId);
    const found = activeTalents.find((t) => t.id === selectedId);
    if (found) {
      setTalentName(found.name);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busy || isReadOnly) return;

    if (!dateIso) {
      setErrorMsg('Informe a data inicial do compromisso.');
      return;
    }

    if (endDateIso && endDateIso < dateIso) {
      setErrorMsg('A data final não pode ser anterior à data inicial.');
      return;
    }

    setBusy(true);
    setErrorMsg('');

    try {
      const cleanTitle = stripEmojis(title).trim();
      const cleanTalent = toBrazilianTitleCase(stripEmojis(talentName).trim());
      const payload = {
        categoryKey: categoryMeta.key,
        type: categoryMeta.label,
        dotColor: categoryMeta.dotColor,
        title:
          cleanTitle ||
          (cleanTalent ? `${categoryMeta.label} - ${cleanTalent}` : categoryMeta.label),
        dateIso,
        dateKey: isoToDateKey(dateIso),
        endDateIso: endDateIso || dateIso,
        endDateKey: isoToDateKey(endDateIso || dateIso),
        startTime: startTime.trim(),
        endTime: endTime.trim(),
        talentId: talentId.trim(),
        talentName: cleanTalent,
        client: stripEmojis(client).trim(),
        location: stripEmojis(location).trim(),
        division: stripEmojis(division).trim(),
        notes: stripEmojis(notes).trim(),
      };

      if (mode === 'create') {
        if (onCreate) await onCreate(payload);
      } else if (onUpdate && event?.id) {
        await onUpdate(event.id, payload);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível salvar o evento.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (busy || !event?.id || !onDelete) return;
    setBusy(true);
    setErrorMsg('');
    try {
      await onDelete(event.id);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Não foi possível excluir o evento.');
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-content-fade"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="bg-[#141417] w-full max-w-lg rounded-2xl shadow-2xl border border-[#27272A] overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#27272A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-2.5 h-2.5 rounded-full shrink-0 ${categoryMeta.dotColor}`}
            />
            <h2 className="font-serif text-xl font-medium text-[#F4F4F5] truncate">
              {mode === 'create'
                ? 'Novo Compromisso'
                : isEditing
                ? 'Editar Evento'
                : event?.title || categoryMeta.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {isEditing ? (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              {errorMsg && (
                <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Categoria *
                  </label>
                  <select
                    value={categoryKey}
                    onChange={(e) => setCategoryKey(e.target.value)}
                    className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none"
                  >
                    {CALENDAR_EVENT_CATEGORIES.map((cat) => (
                      <option key={cat.key} value={cat.key}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Divisão / Departamento
                  </label>
                  <select
                    value={division}
                    onChange={(e) => setDivision(e.target.value)}
                    className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none"
                  >
                    <option value="">Todos</option>
                    <option value="Fashion">Fashion</option>
                    <option value="Comercial">Comercial</option>
                    <option value="Editorial">Editorial</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-zinc-200">
                  Título
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(stripEmojis(e.target.value))}
                  placeholder={`Ex: ${categoryMeta.label} - Campanha Verão`}
                  className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1 min-w-0 w-full overflow-hidden">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Data inicial *
                  </label>
                  <input
                    type="date"
                    value={dateIso}
                    onChange={(e) => {
                      setDateIso(e.target.value);
                      if (!endDateIso || endDateIso < e.target.value) {
                        setEndDateIso(e.target.value);
                      }
                    }}
                    className="block w-full min-w-0 max-w-full box-border appearance-none h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] outline-none"
                  />
                </div>

                <div className="space-y-1 min-w-0 w-full overflow-hidden">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Data final
                  </label>
                  <input
                    type="date"
                    value={endDateIso}
                    onChange={(e) => setEndDateIso(e.target.value)}
                    className="block w-full min-w-0 max-w-full box-border appearance-none h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1 min-w-0 w-full overflow-hidden">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Hora início
                  </label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="block w-full min-w-0 max-w-full box-border appearance-none h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] outline-none"
                  />
                </div>

                <div className="space-y-1 min-w-0 w-full overflow-hidden">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Hora fim
                  </label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="block w-full min-w-0 max-w-full box-border appearance-none h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Talento vinculado
                  </label>
                  {activeTalents.length > 0 ? (
                    <select
                      value={talentId}
                      onChange={(e) => handleTalentSelectChange(e.target.value)}
                      disabled={Boolean(defaultTalent?.id && mode === 'create')}
                      className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] outline-none disabled:opacity-60"
                    >
                      <option value="">Nenhum / Geral</option>
                      {activeTalents.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  ) : isBirthdayPreview ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                {event.talentPhoto ? (
                  <SmartImage
                    src={event.talentPhoto}
                    alt={displayTalentName}
                    className="w-14 h-14 rounded-full object-cover border border-[#27272A] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-sm font-serif font-semibold text-[#F4F4F5] shrink-0">
                    {birthdayInitials}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#F4F4F5] truncate">
                    {displayTalentName || 'Talento'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                      <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
                      Aniversário
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                      Sincronizado do cadastro
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data de aniversário
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                    </p>
                    {originalBirthDateLabel && (
                      <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                        Nascimento: {originalBirthDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                {event.turningAge !== null && event.turningAge !== undefined && (
                  <div className="flex items-start gap-2.5">
                    <Cake className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Idade
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        Completando {event.turningAge}{' '}
                        {event.turningAge === 1 ? 'ano' : 'anos'}
                      </p>
                    </div>
                  </div>
                )}

                {event.division && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Divisão
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.division}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
                    <input
                      type="text"
                      value={talentName}
                      onChange={(e) => setTalentName(stripEmojis(e.target.value))}
                      placeholder="Nome do talento"
                      className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                    />
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-zinc-200">
                    Cliente / Marca
                  </label>
                  <input
                    type="text"
                    value={client}
                    onChange={(e) => setClient(stripEmojis(e.target.value))}
                    placeholder="Nome do cliente"
                    className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-zinc-200">
                  Local / Endereço
                </label>
                <input
                  type="text"
                  value={location}
                  onChange={(e) => setLocation(stripEmojis(e.target.value))}
                  placeholder="Estúdio, cidade ou endereço"
                  className="w-full h-10 px-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-zinc-200">
                  Observações
                </label>
                <textarea
                  rows={3}
                  value={notes}
                  onChange={(e) => setNotes(stripEmojis(e.target.value))}
                  placeholder="Detalhes, horários de chamada, referências..."
                  className="w-full p-3 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-xs text-[#F4F4F5] placeholder:text-zinc-500 outline-none resize-y"
                />
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end gap-2.5 shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={() => {
                  if (mode === 'create') {
                    onClose();
                  } else {
                    setIsEditing(false);
                    setErrorMsg('');
                  }
                }}
                disabled={busy}
                className="px-3.5 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : isBirthdayPreview ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                {event.talentPhoto ? (
                  <SmartImage
                    src={event.talentPhoto}
                    alt={displayTalentName}
                    className="w-14 h-14 rounded-full object-cover border border-[#27272A] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-sm font-serif font-semibold text-[#F4F4F5] shrink-0">
                    {birthdayInitials}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#F4F4F5] truncate">
                    {displayTalentName || 'Talento'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                      <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
                      Aniversário
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                      Sincronizado do cadastro
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data de aniversário
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                    </p>
                    {originalBirthDateLabel && (
                      <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                        Nascimento: {originalBirthDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                {event.turningAge !== null && event.turningAge !== undefined && (
                  <div className="flex items-start gap-2.5">
                    <Cake className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Idade
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        Completando {event.turningAge}{' '}
                        {event.turningAge === 1 ? 'ano' : 'anos'}
                      </p>
                    </div>
                  </div>
                )}

                {event.division && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Divisão
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.division}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{mode === 'create' ? 'Criar evento' : 'Salvar alterações'}</span>
              </button>
            </div>
          </form>
        ) : isBirthdayPreview ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                {event.talentPhoto ? (
                  <SmartImage
                    src={event.talentPhoto}
                    alt={displayTalentName}
                    className="w-14 h-14 rounded-full object-cover border border-[#27272A] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-sm font-serif font-semibold text-[#F4F4F5] shrink-0">
                    {birthdayInitials}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#F4F4F5] truncate">
                    {displayTalentName || 'Talento'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                      <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
                      Aniversário
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                      Sincronizado do cadastro
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data de aniversário
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                    </p>
                    {originalBirthDateLabel && (
                      <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                        Nascimento: {originalBirthDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                {event.turningAge !== null && event.turningAge !== undefined && (
                  <div className="flex items-start gap-2.5">
                    <Cake className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Idade
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        Completando {event.turningAge}{' '}
                        {event.turningAge === 1 ? 'ano' : 'anos'}
                      </p>
                    </div>
                  </div>
                )}

                {event.division && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Divisão
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.division}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              {errorMsg && (
                <div className="px-3 py-2 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                  <span
                    className={`w-2 h-2 rounded-full shrink-0 ${categoryMeta.dotColor}`}
                  />
                  {event.type || categoryMeta.label}
                </span>
                {event.division && (
                  <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                    {event.division}
                  </span>
                )}
                {isReadOnly && (
                  <span className="px-2.5 py-1 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                    Somente leitura
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-3.5">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                      {event.endDateKey && event.endDateKey !== event.dateKey
                        ? ` — ${event.endDateKey}`
                        : ''}
                    </p>
                  </div>
                </div>

                {(event.startTime || event.endTime) && (
                  <div className="flex items-start gap-2.5">
                    <Clock className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Horário
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                        {event.startTime || '—'}
                        {event.endTime ? ` – ${event.endTime}` : ''}
                      </p>
                    </div>
                  </div>
                )}

                {event.talentName && (
                  <div className="flex items-start gap-2.5">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Talento
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.talentName}
                      </p>
                    </div>
                  </div>
                )}

                {event.client && (
                  <div className="flex items-start gap-2.5">
                    <Briefcase className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Cliente
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.client}
                      </p>
                    </div>
                  </div>
                )}

                {event.location && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <MapPin className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Local
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.location}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {event.notes && (
                <div className="space-y-1">
                  <p className="text-[11px] font-medium text-[#A1A1AA]">
                    Observações
                  </p>
                  <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3 text-xs text-[#F4F4F5] whitespace-pre-wrap leading-relaxed">
                    {event.notes}
                  </div>
                </div>
              )}

              {event.createdBy && (
                <p className="text-[11px] text-[#71717A]">
                  Registrado por {event.createdBy}
                </p>
              )}
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-2.5 shrink-0 bg-[#141417]">
              {!isReadOnly && onDelete ? (
                confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDeleteConfirm}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isBirthdayPreview ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                {event.talentPhoto ? (
                  <SmartImage
                    src={event.talentPhoto}
                    alt={displayTalentName}
                    className="w-14 h-14 rounded-full object-cover border border-[#27272A] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-sm font-serif font-semibold text-[#F4F4F5] shrink-0">
                    {birthdayInitials}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#F4F4F5] truncate">
                    {displayTalentName || 'Talento'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                      <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
                      Aniversário
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                      Sincronizado do cadastro
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data de aniversário
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                    </p>
                    {originalBirthDateLabel && (
                      <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                        Nascimento: {originalBirthDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                {event.turningAge !== null && event.turningAge !== undefined && (
                  <div className="flex items-start gap-2.5">
                    <Cake className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Idade
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        Completando {event.turningAge}{' '}
                        {event.turningAge === 1 ? 'ano' : 'anos'}
                      </p>
                    </div>
                  </div>
                )}

                {event.division && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Divisão
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.division}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                      <span>Confirmar exclusão</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      disabled={busy}
                      className="px-2.5 py-1.5 rounded-lg border border-[#27272A] text-xs text-[#A1A1AA] hover:text-[#F4F4F5] cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : isBirthdayPreview ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                {event.talentPhoto ? (
                  <SmartImage
                    src={event.talentPhoto}
                    alt={displayTalentName}
                    className="w-14 h-14 rounded-full object-cover border border-[#27272A] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-sm font-serif font-semibold text-[#F4F4F5] shrink-0">
                    {birthdayInitials}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#F4F4F5] truncate">
                    {displayTalentName || 'Talento'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                      <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
                      Aniversário
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                      Sincronizado do cadastro
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data de aniversário
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                    </p>
                    {originalBirthDateLabel && (
                      <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                        Nascimento: {originalBirthDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                {event.turningAge !== null && event.turningAge !== undefined && (
                  <div className="flex items-start gap-2.5">
                    <Cake className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Idade
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        Completando {event.turningAge}{' '}
                        {event.turningAge === 1 ? 'ano' : 'anos'}
                      </p>
                    </div>
                  </div>
                )}

                {event.division && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Divisão
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.division}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/30 text-red-400 hover:bg-red-500/10 text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir</span>
                  </button>
                )
              ) : isBirthdayPreview ? (
          <div className="flex-1 overflow-y-auto flex flex-col">
            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-3.5 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                {event.talentPhoto ? (
                  <SmartImage
                    src={event.talentPhoto}
                    alt={displayTalentName}
                    className="w-14 h-14 rounded-full object-cover border border-[#27272A] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#141417] border border-[#27272A] flex items-center justify-center text-sm font-serif font-semibold text-[#F4F4F5] shrink-0">
                    {birthdayInitials}
                  </div>
                )}
                <div className="min-w-0 space-y-1.5">
                  <h3 className="font-serif text-lg font-medium text-[#F4F4F5] truncate">
                    {displayTalentName || 'Talento'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                      <span className="w-2 h-2 rounded-full bg-pink-400 shrink-0" />
                      Aniversário
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#141417] border border-[#27272A] text-[11px] text-[#A1A1AA]">
                      Sincronizado do cadastro
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#09090B] border border-[#27272A] rounded-xl p-4">
                <div className="flex items-start gap-2.5">
                  <Calendar className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                      Data de aniversário
                    </p>
                    <p className="text-xs font-medium text-[#F4F4F5] tabular-nums">
                      {event.dateKey}
                    </p>
                    {originalBirthDateLabel && (
                      <p className="text-[11px] text-[#A1A1AA] tabular-nums mt-0.5">
                        Nascimento: {originalBirthDateLabel}
                      </p>
                    )}
                  </div>
                </div>

                {event.turningAge !== null && event.turningAge !== undefined && (
                  <div className="flex items-start gap-2.5">
                    <Cake className="w-4 h-4 text-pink-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Idade
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        Completando {event.turningAge}{' '}
                        {event.turningAge === 1 ? 'ano' : 'anos'}
                      </p>
                    </div>
                  </div>
                )}

                {event.division && (
                  <div className="flex items-start gap-2.5 sm:col-span-2">
                    <User className="w-4 h-4 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-[#71717A]">
                        Divisão
                      </p>
                      <p className="text-xs font-medium text-[#F4F4F5]">
                        {event.division}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-4 border-t border-[#27272A] flex items-center justify-end shrink-0 bg-[#141417]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                {!isReadOnly && onUpdate && (
                  <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 text-[#09090B] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
