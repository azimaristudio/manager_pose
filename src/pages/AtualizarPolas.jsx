import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Info,
  Loader2,
  RotateCcw,
  Ruler,
  Sparkles,
  Upload,
  X,
  ZoomIn,
} from 'lucide-react';
import useFormDraft, { formatDraftTime } from '../hooks/useFormDraft';
import ThemeToggle from '../components/ThemeToggle';
import {
  BUST_WAIST_HIPS_OPTIONS,
  WEIGHT_OPTIONS,
} from '../data/talentFormOptions';
import {
  POLA_SLOT_DEFS,
  submitTalentPolasUpdate,
} from '../services/talentUpdatesService';
import { validateImageFile } from '../utils/imageFileDiagnostics';
import {
  HEIC_CONVERSION_STATUS_MESSAGE,
  ensureBrowserCompatibleImageFile,
  isHeicFile,
} from '../utils/heicConverter';
import {
  deepStripEmojis,
  sanitizeSocialHandle,
  stripEmojis,
} from '../utils/fichaValidation';
import { toBrazilianTitleCase } from '../utils/textFormatters';

const INPUT_CLASS =
  'w-full px-3 py-2.5 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 h-9 px-2.5 sm:px-3 pr-7 sm:pr-8 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';

const INITIAL_MEASUREMENTS = {
  weight: '',
  bust: '',
  waist: '',
  hips: '',
};

const INITIAL_POLA_SLOTS = {
  frente: null,
  costas: null,
  ladoDireito: null,
  ladoEsquerdo: null,
};

const MANNEQUIN_GUIDE_IMAGES = {
  frente: '/manequim_frente.svg',
  costas: '/manequim_costa.svg',
  ladoDireito: '/manequim_direta.svg',
  ladoEsquerdo: '/manequim_esquerda.svg',
};

const MEASUREMENT_GUIDE_IMAGES = {
  feminino: '/guia_de_medição_feminino.jpeg',
  masculino: '/guia_de_medição_masculino.jpeg',
};

const POLA_GUIDELINES = {
  feminino: [
    'Biquíni preto, liso, sem estampas',
    'Salto alto estilo Gisele (preto)',
    'Cabelo preso ou atrás da orelha',
    'Sem acessórios, relógios ou óculos',
    'Fundo neutro e com boa iluminação',
    'Foto de corpo inteiro (cabeça aos pés)',
  ],
  masculino: [
    'Sunga preta, lisa, sem estampas',
    'Cabelo preso ou atrás da orelha',
    'Sem acessórios, relógio ou óculos',
    'Fundo neutro e com boa iluminação',
    'Foto de corpo inteiro (cabeça aos pés)',
  ],
};

export default function AtualizarPolas() {
  const { talentId } = useParams();
  const [searchParams] = useSearchParams();
  const queryName = searchParams.get('nome')?.trim() || '';
  const unit = searchParams.get('unidade')?.trim() || 'ÉVORA MODELS';
  const rawQueryGender = (searchParams.get('genero') || '').trim().toLowerCase();
  const isLockedMale =
    rawQueryGender.includes('masc') || rawQueryGender === 'man';
  const isLockedFemale =
    rawQueryGender.includes('fem') || rawQueryGender === 'woman';
  const showManualGenderToggle = !isLockedMale && !isLockedFemale;
  const hasPersonalizedTarget = Boolean(talentId && queryName);

  const slotInputRefs = useRef({});
  const createdObjectUrlsRef = useRef([]);

  // Identificação
  const [talentName, setTalentName] = useState(queryName);
  const [instagram, setInstagram] = useState('');

  // Medidas Atualizadas (apenas 4 medidas semanais)
  const [measurements, setMeasurements] = useState(INITIAL_MEASUREMENTS);

  // Polas da Semana (4 slots guiados por ângulo)
  const [polaSlots, setPolaSlots] = useState(INITIAL_POLA_SLOTS);
  const [notes, setNotes] = useState('');

  // Estado de envio
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState({
    stage: 'idle',
    completed: 0,
    total: 0,
  });
  const [submitError, setSubmitError] = useState('');
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [convertingSlots, setConvertingSlots] = useState({
    frente: false,
    costas: false,
    ladoEsquerdo: false,
    ladoDireito: false,
  });
  const slotRequestIdRef = useRef({});

  // Guia ilustrado de medição (gênero via URL ?genero= ou seleção manual)
  const [guideGender, setGuideGender] = useState(() =>
    isLockedMale ? 'masculino' : 'feminino'
  );
  const [isGuideOpen, setIsGuideOpen] = useState(false);
  const [isGuideLightboxOpen, setIsGuideLightboxOpen] = useState(false);

  const activeGuideImage =
    MEASUREMENT_GUIDE_IMAGES[guideGender] || MEASUREMENT_GUIDE_IMAGES.feminino;
  const activeGuideLabel =
    guideGender === 'masculino'
      ? 'Guia de Medição Masculino'
      : 'Guia de Medição Feminino';
  const activePolaGuidelines =
    POLA_GUIDELINES[guideGender] || POLA_GUIDELINES.feminino;
  const activePolaGuidelinesTitle =
    guideGender === 'masculino'
      ? 'Instruções para suas Polas (Masculino)'
      : 'Instruções para suas Polas (Feminino)';

  const draftStorageKey = `pose_draft_polas_${talentId || 'default'}`;

  const draftData = useMemo(() => {
    const polaSlotUrls = {};
    POLA_SLOT_DEFS.forEach((def) => {
      const slot = polaSlots[def.key];
      const remoteUrl =
        typeof slot?.url === 'string' && !slot.url.startsWith('blob:')
          ? slot.url
          : typeof slot?.previewUrl === 'string' &&
            !slot.previewUrl.startsWith('blob:')
          ? slot.previewUrl
          : null;
      polaSlotUrls[def.key] = remoteUrl;
    });

    return {
      talentName,
      instagram,
      measurements,
      notes,
      polaSlotUrls,
    };
  }, [talentName, instagram, measurements, notes, polaSlots]);

  const applyDraftData = useCallback(
    (restored) => {
      if (!restored || typeof restored !== 'object') return;
      if (!hasPersonalizedTarget && restored.talentName !== undefined) {
        setTalentName(stripEmojis(restored.talentName));
      }
      if (restored.instagram !== undefined) {
        setInstagram(sanitizeSocialHandle(restored.instagram));
      }
      if (restored.measurements && typeof restored.measurements === 'object') {
        setMeasurements({
          ...INITIAL_MEASUREMENTS,
          ...restored.measurements,
        });
      }
      if (restored.notes !== undefined) {
        setNotes(stripEmojis(restored.notes));
      }
      if (restored.polaSlotUrls && typeof restored.polaSlotUrls === 'object') {
        setPolaSlots((prev) => {
          const next = { ...prev };
          POLA_SLOT_DEFS.forEach((def) => {
            const savedUrl = restored.polaSlotUrls[def.key];
            if (
              typeof savedUrl === 'string' &&
              savedUrl.trim() &&
              !savedUrl.startsWith('blob:')
            ) {
              next[def.key] = {
                file: null,
                previewUrl: savedUrl,
                url: savedUrl,
                name: def.label,
              };
            }
          });
          return next;
        });
      }
    },
    [hasPersonalizedTarget]
  );

  const { hasRestoredDraft, lastSavedAt, clearDraft } = useFormDraft(
    draftStorageKey,
    draftData,
    applyDraftData,
    { enabled: !isSubmitted, debounceMs: 400 }
  );

  useEffect(() => {
    if (queryName) {
      setTalentName(queryName);
    }
  }, [queryName]);

  useEffect(() => {
    if (isLockedMale) {
      setGuideGender('masculino');
    } else if (isLockedFemale) {
      setGuideGender('feminino');
    }
  }, [isLockedMale, isLockedFemale]);

  useEffect(() => {
    if (!isGuideLightboxOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsGuideLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isGuideLightboxOpen]);

  useEffect(() => {
    return () => {
      createdObjectUrlsRef.current.forEach((url) => {
        try {
          URL.revokeObjectURL(url);
        } catch {
          // ignore
        }
      });
    };
  }, []);

  const updateMeasurement = (field, value) => {
    setMeasurements((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleSelectSlotFile = async (slotKey, e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateImageFile(file, { allowHeic: true });
    if (!check.ok) {
      setSubmitError(check.message);
      return;
    }
    setSubmitError('');

    const requestId = (slotRequestIdRef.current[slotKey] || 0) + 1;
    slotRequestIdRef.current[slotKey] = requestId;

    let finalFile = file;
    if (isHeicFile(file)) {
      setConvertingSlots((prev) => ({ ...prev, [slotKey]: true }));
      try {
        const result = await ensureBrowserCompatibleImageFile(file);
        if (slotRequestIdRef.current[slotKey] !== requestId) return;
        finalFile = result.file;
      } catch (err) {
        if (slotRequestIdRef.current[slotKey] !== requestId) return;
        setSubmitError(err?.message || 'Não foi possível converter a imagem HEIC.');
        return;
      } finally {
        if (slotRequestIdRef.current[slotKey] === requestId) {
          setConvertingSlots((prev) => ({ ...prev, [slotKey]: false }));
        }
      }
    }

    const previewUrl = URL.createObjectURL(finalFile);
    createdObjectUrlsRef.current.push(previewUrl);

    setPolaSlots((prev) => ({
      ...prev,
      [slotKey]: {
        file: finalFile,
        previewUrl,
        name: finalFile.name,
      },
    }));
  };

  const handleClearSlot = (slotKey, e) => {
    if (e) e.stopPropagation();
    slotRequestIdRef.current[slotKey] =
      (slotRequestIdRef.current[slotKey] || 0) + 1;
    setConvertingSlots((prev) => ({ ...prev, [slotKey]: false }));
    setPolaSlots((prev) => ({
      ...prev,
      [slotKey]: null,
    }));
  };

  const isConvertingAnySlot = Object.values(convertingSlots).some(Boolean);

  const filledPolasCount = POLA_SLOT_DEFS.filter((def) =>
    Boolean(polaSlots[def.key]?.file || polaSlots[def.key]?.url)
  ).length;

  const handleReset = () => {
    setTalentName(queryName || '');
    setInstagram('');
    setMeasurements(INITIAL_MEASUREMENTS);
    setPolaSlots(INITIAL_POLA_SLOTS);
    setNotes('');
    setSubmitError('');
    setUploadProgress({ stage: 'idle', completed: 0, total: 0 });
    setIsSubmitted(false);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleClearDraft = () => {
    clearDraft();
    handleReset();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSubmitError('');

    if (!hasPersonalizedTarget) {
      if (!talentName.trim() || !instagram.trim()) {
        setSubmitError(
          'Preencha seu Nome Artístico / Completo e seu Instagram para identificarmos seu perfil.'
        );
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
    }

    const hasAnyMeasurement = Object.values(measurements).some(
      (v) => String(v || '').trim() !== ''
    );
    if (!hasAnyMeasurement && filledPolasCount === 0 && !notes.trim()) {
      setSubmitError(
        'Preencha pelo menos uma medida atualizada, envie ao menos uma foto pola ou escreva uma observação antes de enviar.'
      );
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await submitTalentPolasUpdate({
        talentId: talentId || null,
        talentName:
          toBrazilianTitleCase(talentName) || toBrazilianTitleCase(queryName),
        instagram: sanitizeSocialHandle(instagram),
        unit,
        measurements: deepStripEmojis(measurements),
        polaSlots: {
          frente: polaSlots.frente?.file || polaSlots.frente?.url || null,
          costas: polaSlots.costas?.file || polaSlots.costas?.url || null,
          ladoDireito:
            polaSlots.ladoDireito?.file || polaSlots.ladoDireito?.url || null,
          ladoEsquerdo:
            polaSlots.ladoEsquerdo?.file || polaSlots.ladoEsquerdo?.url || null,
        },
        notes: stripEmojis(notes),
        onProgress: setUploadProgress,
      });

      clearDraft();
      setIsSubmitted(true);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } catch (err) {
      console.error('Erro ao enviar atualização de polas/medidas:', err);
      setSubmitError(
        err?.message ||
          'Não foi possível enviar sua atualização no momento. Tente novamente.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] flex items-center justify-center px-4 py-12 relative">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div className="max-w-lg w-full bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-2xl animate-content-fade">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[150px] h-auto mx-auto select-none"
          />

          <div className="w-14 h-14 rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center mx-auto text-emerald-400">
            <CheckCircle2 className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#F4F4F5] tracking-tight">
              Atualização enviada com sucesso!
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              Recebemos suas medidas e polas recentes. A equipe de{' '}
              <span className="text-[#F4F4F5] font-medium">{unit}</span> irá
              revisar e atualizar o seu perfil em seguida.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              Enviar nova atualização
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressPercent =
    uploadProgress.total > 0
      ? Math.round((uploadProgress.completed / uploadProgress.total) * 100)
      : uploadProgress.stage === 'saving'
      ? 100
      : 0;

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F5] px-4 py-8 sm:py-12">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>

        {/* Cabeçalho Editorial */}
        <header className="text-center space-y-2 pb-2">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[160px] h-auto mx-auto mb-3 select-none"
          />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141417] border border-[#27272A] text-[11px] font-medium uppercase tracking-widest text-[#A1A1AA]">
              <Sparkles className="w-3 h-3 text-[#F4F4F5]" />
              <span>{unit}</span>
            </span>

            {hasPersonalizedTarget && (
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-white/[0.06] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                Atualização semanal — {queryName}
              </span>
            )}
          </div>

          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#F4F4F5] tracking-tight pt-1">
            Atualização de Medidas &amp; Polas
          </h1>
          <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
            Envie suas fotos polas recentes e medidas atualizadas para
            acompanhamento da agência.
          </p>
        </header>

        {(hasRestoredDraft || lastSavedAt) && (
          <div className="bg-[#141417] border border-[#27272A] rounded-2xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1AA]">
            <div className="flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              <span className="text-[#F4F4F5] font-medium">
                {hasRestoredDraft
                  ? 'Rascunho restaurado automaticamente'
                  : `Rascunho salvo às ${formatDraftTime(lastSavedAt)}`}
              </span>
              {hasRestoredDraft && lastSavedAt && (
                <span className="text-[#71717A] hidden sm:inline">
                  • salvo às {formatDraftTime(lastSavedAt)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleClearDraft}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#27272A] bg-[#09090B] hover:bg-[#1C1C21] text-[11px] font-medium text-[#F4F4F5] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Limpar</span>
            </button>
          </div>
        )}

        {submitError && (
          <div className="bg-[#141417] border border-red-500/30 rounded-2xl p-4 flex items-start gap-3 text-xs text-red-400 animate-content-fade">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span className="leading-relaxed">{submitError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 sm:space-y-5">
          {/* Identificação (quando aberto via link genérico /atualizar-polas) */}
          {!hasPersonalizedTarget && (
            <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                  Identificação do Talento
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Informe seu nome e Instagram para vincularmos ao seu perfil
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Nome Artístico / Completo{' '}
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={talentName}
                    onChange={(e) => setTalentName(stripEmojis(e.target.value))}
                    onBlur={() =>
                      setTalentName((prev) => toBrazilianTitleCase(prev))
                    }
                    placeholder="Seu nome artístico ou completo"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Instagram <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={instagram}
                    onChange={(e) =>
                      setInstagram(sanitizeSocialHandle(e.target.value))
                    }
                    placeholder="@usuario"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>
            </section>
          )}

          {/* Card 1: Polas da Semana (Template guiado em 4 ângulos) */}
          <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-[#27272A] flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Camera className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    Polas da Semana (Fotos de Acompanhamento)
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5 leading-relaxed">
                    Dica: luz natural, fundo neutro, sem maquiagem pesada — envie
                    cada ângulo no seu respectivo quadro.
                  </p>
                </div>
              </div>
              <span className="text-[11px] font-medium text-[#A1A1AA] tabular-nums shrink-0 pt-1">
                {filledPolasCount}/4 fotos
              </span>
            </div>

            {/* Instruções de Polas por gênero */}
            <div className="bg-[#09090B]/60 border border-[#27272A] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#A1A1AA] shrink-0" />
                  <h3 className="text-xs sm:text-sm font-medium text-[#F4F4F5]">
                    {activePolaGuidelinesTitle}
                  </h3>
                </div>

                {showManualGenderToggle && (
                  <div className="inline-flex p-1 rounded-lg bg-[#141417] border border-[#27272A] gap-1">
                    {[
                      { key: 'feminino', label: 'Feminino' },
                      { key: 'masculino', label: 'Masculino' },
                    ].map((option) => {
                      const isActive = guideGender === option.key;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          onClick={() => setGuideGender(option.key)}
                          data-filter-preset={isActive ? 'active' : 'inactive'}
                          className={`px-3 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                            isActive
                              ? 'font-semibold bg-[#FAFAFA] text-[#09090B]'
                              : 'font-medium text-[#A1A1AA] hover:text-[#F4F4F5]'
                          }`}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                {activePolaGuidelines.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2 text-xs sm:text-[13px] text-zinc-200 leading-snug"
                  >
                    <Check className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {POLA_SLOT_DEFS.map((slotDef) => {
                const slotItem = polaSlots[slotDef.key];
                const isFilled = Boolean(slotItem?.previewUrl);

                return (
                  <div key={slotDef.key} className="relative">
                    <input
                      ref={(el) => {
                        slotInputRefs.current[slotDef.key] = el;
                      }}
                      type="file"
                      accept="image/*,.heic,.heif,image/heic,image/heif"
                      onChange={(e) => handleSelectSlotFile(slotDef.key, e)}
                      className="hidden"
                    />

                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() =>
                        slotInputRefs.current[slotDef.key]?.click()
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          slotInputRefs.current[slotDef.key]?.click();
                        }
                      }}
                      className={`theme-dark-preserve group relative aspect-[3/4] rounded-xl overflow-hidden bg-[#09090B] flex flex-col transition-colors cursor-pointer ${
                        isFilled
                          ? 'border border-[#27272A] hover:border-zinc-500'
                          : 'border border-dashed border-[#27272A] hover:border-zinc-500'
                      }`}
                    >
                      {convertingSlots[slotDef.key] && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute inset-0 z-20 bg-[#09090B]/90 flex flex-col items-center justify-center gap-2 px-3 text-center"
                        >
                          <Loader2 className="w-5 h-5 animate-spin text-[#FAFAFA]" />
                          <span className="text-[11px] font-medium text-[#F4F4F5] leading-snug">
                            {HEIC_CONVERSION_STATUS_MESSAGE}
                          </span>
                        </div>
                      )}
                      {isFilled ? (
                        <>
                          <img
                            src={slotItem.previewUrl}
                            alt={slotDef.label}
                            className="w-full h-full object-cover object-top"
                          />

                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 text-[11px] font-medium text-white pointer-events-none">
                            {slotDef.label}
                          </span>

                          <button
                            type="button"
                            onClick={(e) => handleClearSlot(slotDef.key, e)}
                            aria-label={`Remover foto ${slotDef.label}`}
                            className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/75 hover:bg-red-500 text-white flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="pt-3 pb-1 px-2 text-center text-xs font-semibold uppercase tracking-widest text-zinc-200 z-10">
                            {slotDef.label}
                          </span>

                          <div className="flex-1 min-h-0 w-full flex items-center justify-center p-2 overflow-hidden">
                            <img
                              src={MANNEQUIN_GUIDE_IMAGES[slotDef.key]}
                              alt={`Guia de posição ${slotDef.label}`}
                              draggable={false}
                              className="h-full max-h-[72%] w-auto object-contain mix-blend-screen opacity-55 group-hover:opacity-80 transition-opacity pointer-events-none select-none"
                            />
                          </div>

                          <div className="pb-3 pt-1 text-[11px] text-zinc-400 group-hover:text-zinc-200 flex items-center justify-center gap-1.5 z-10 transition-colors">
                            <Upload className="w-3.5 h-3.5" />
                            <span>Enviar foto</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                Observações (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(stripEmojis(e.target.value))}
                placeholder='Ex: "Cortei o cabelo esta semana"'
                className={INPUT_CLASS}
              />
            </div>
          </section>

          {/* Card 2: Medidas Atualizadas (somente 4 medidas semanais em grid 2x2 compacto) */}
          <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-4 sm:p-5 space-y-3.5">
            <div className="pb-2.5 border-b border-[#27272A] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
              <div className="flex items-start gap-2.5">
                <Ruler className="w-4 h-4 text-[#F4F4F5] shrink-0 mt-1" />
                <div>
                  <h2 className="font-serif text-lg font-medium text-[#F4F4F5]">
                    Medidas Atualizadas
                  </h2>
                  <p className="text-xs text-[#A1A1AA] mt-0.5">
                    Preencha os campos que deseja atualizar.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsGuideOpen((prev) => !prev)}
                aria-expanded={isGuideOpen}
                aria-controls="measurement-guide-panel"
                className={
                  isGuideOpen
                    ? 'w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl border border-transparent bg-[#FAFAFA] hover:bg-zinc-200 text-xs sm:text-sm font-semibold text-[#09090B] inline-flex items-center justify-between sm:justify-center gap-2 transition-colors cursor-pointer'
                    : 'w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-3.5 py-2 rounded-xl border border-[#FAFAFA]/30 bg-white/[0.06] hover:bg-[#1C1C21] hover:border-zinc-500 text-xs sm:text-sm font-semibold text-[#F4F4F5] inline-flex items-center justify-between sm:justify-center gap-2 transition-colors cursor-pointer'
                }
              >
                <span className="inline-flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 shrink-0" />
                  <span>Saiba como tirar suas medidas</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                    isGuideOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {isGuideOpen && (
              <div
                id="measurement-guide-panel"
                className="p-3 sm:p-3.5 bg-[#09090B] border border-[#27272A] rounded-xl space-y-2.5 animate-content-fade"
              >
                {showManualGenderToggle && (
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] uppercase tracking-wider text-[#A1A1AA]">
                      Modelo de guia:
                    </span>
                    <div className="inline-flex p-1 rounded-lg bg-[#141417] border border-[#27272A] gap-1">
                      {[
                        { key: 'feminino', label: 'Feminino' },
                        { key: 'masculino', label: 'Masculino' },
                      ].map((option) => {
                        const isActive = guideGender === option.key;
                        return (
                          <button
                            key={option.key}
                            type="button"
                            onClick={() => setGuideGender(option.key)}
                            data-filter-preset={isActive ? 'active' : 'inactive'}
                            className={`px-3 py-1 rounded-md text-xs transition-colors cursor-pointer ${
                              isActive
                                ? 'font-semibold bg-[#FAFAFA] text-[#09090B]'
                                : 'font-medium text-[#A1A1AA] hover:text-[#F4F4F5]'
                            }`}
                          >
                            {option.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setIsGuideLightboxOpen(true)}
                  className="w-full block group focus:outline-none"
                  aria-label={`Ampliar ${activeGuideLabel}`}
                >
                  <img
                    src={activeGuideImage}
                    alt={activeGuideLabel}
                    className="rounded-xl border border-[#27272A] w-full max-h-[420px] object-contain bg-white cursor-zoom-in transition-opacity group-hover:opacity-95"
                  />
                </button>

                <p className="text-[11px] text-[#A1A1AA] flex items-center justify-center gap-1.5">
                  <ZoomIn className="w-3.5 h-3.5 shrink-0" />
                  <span>Toque na imagem para ampliar</span>
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              {[
                { field: 'weight', label: 'Peso', options: WEIGHT_OPTIONS },
                {
                  field: 'bust',
                  label: 'Busto / Tórax',
                  options: BUST_WAIST_HIPS_OPTIONS,
                },
                {
                  field: 'waist',
                  label: 'Cintura',
                  options: BUST_WAIST_HIPS_OPTIONS,
                },
                {
                  field: 'hips',
                  label: 'Quadril',
                  options: BUST_WAIST_HIPS_OPTIONS,
                },
              ].map(({ field, label, options }) => (
                <div key={field} className="min-w-0">
                  <label className="block text-[11px] sm:text-xs font-medium text-zinc-400 mb-1">
                    {label}
                  </label>
                  <div className="relative">
                    <select
                      value={measurements[field]}
                      onChange={(e) => updateMeasurement(field, e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Sem alteração</option>
                      {options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Barra de Progresso + CTA Único Branco */}
          <div className="space-y-3 pt-1">
            {isSubmitting && (
              <div className="bg-[#141417] border border-[#27272A] rounded-xl p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#F4F4F5] font-medium">
                    {uploadProgress.stage === 'uploading' &&
                    uploadProgress.total > 0
                      ? `Enviando polas (${uploadProgress.completed} de ${uploadProgress.total})...`
                      : 'Registrando atualização na agência...'}
                  </span>
                  <span className="text-[#A1A1AA] tabular-nums">
                    {progressPercent}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#09090B] overflow-hidden">
                  <div
                    className="h-full bg-[#FAFAFA] transition-all duration-300"
                    style={{ width: `${Math.max(8, progressPercent)}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || isConvertingAnySlot}
              className="w-full py-3.5 px-6 rounded-xl bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs sm:text-sm font-semibold uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>ENVIANDO ATUALIZAÇÃO...</span>
                </>
              ) : (
                <span>ENVIAR ATUALIZAÇÃO</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {isGuideLightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeGuideLabel}
          onClick={() => setIsGuideLightboxOpen(false)}
          className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-sm theme-dark-preserve flex flex-col p-3 sm:p-6"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-between gap-3 pb-3 max-w-4xl w-full mx-auto"
          >
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs sm:text-sm font-medium text-[#FAFAFA]">
                {activeGuideLabel}
              </span>
              {showManualGenderToggle && (
                <div className="inline-flex p-0.5 rounded-lg bg-white/10 border border-white/15 gap-1">
                  {[
                    { key: 'feminino', label: 'Feminino' },
                    { key: 'masculino', label: 'Masculino' },
                  ].map((option) => {
                    const isActive = guideGender === option.key;
                    return (
                      <button
                        key={option.key}
                        type="button"
                        onClick={() => setGuideGender(option.key)}
                        className={`px-2.5 py-1 rounded-md text-[11px] transition-colors cursor-pointer ${
                          isActive
                            ? 'font-semibold bg-[#FAFAFA] text-[#09090B]'
                            : 'font-medium text-zinc-300 hover:text-white'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setIsGuideLightboxOpen(false)}
              aria-label="Fechar guia ampliado"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            onClick={() => setIsGuideLightboxOpen(false)}
            className="flex-1 overflow-auto flex items-center justify-center"
          >
            <img
              src={activeGuideImage}
              alt={activeGuideLabel}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full w-auto h-auto object-contain rounded-xl bg-white shadow-2xl touch-pinch-zoom"
            />
          </div>
        </div>
      )}
    </div>
  );
}
