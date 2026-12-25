import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  PROJECT_STATUS_OPTIONS,
  createProject,
  updateProject,
} from '../../services/projectsService';
import { stripEmojis } from '../../utils/fichaValidation';
import SmartImage from '../ui/SmartImage';

const getTalentDisplayName = (talent) =>
  stripEmojis(
    talent?.nomeArtistico || talent?.name || talent?.nomeCompleto || 'Sem nome'
  ).trim();

const getTalentPhoto = (talent) =>
  talent?.photo || talent?.fotoPerfil || talent?.profilePhoto || '';

export default function CreateProjectModal({
  isOpen,
  onClose,
  onSaved,
  initialProject = null,
  talents = [],
  packages = [],
}) {
  const { user } = useAuth();

  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [producer, setProducer] = useState('');
  const [status, setStatus] = useState('ATIVO');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [responsibleBooker, setResponsibleBooker] = useState('');
  const [description, setDescription] = useState('');
  const [linkedTalentIds, setLinkedTalentIds] = useState([]);
  const [linkedPackageTokens, setLinkedPackageTokens] = useState([]);
  const [deliverables, setDeliverables] = useState([]);
  const [newDeliverableTitle, setNewDeliverableTitle] = useState('');
  const [talentSearch, setTalentSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const isEditing = Boolean(initialProject?.id);

  useEffect(() => {
    if (!isOpen) return;

    if (initialProject) {
      setName(initialProject.name || '');
      setClientName(initialProject.clientName || '');
      setProducer(initialProject.producer || '');
      setStatus(initialProject.status || 'ATIVO');
      setStartDate(initialProject.startDate || '');
      setEndDate(initialProject.endDate || '');
      setResponsibleBooker(initialProject.responsibleBooker || '');
      setDescription(initialProject.description || '');
      setLinkedTalentIds(
        Array.isArray(initialProject.linkedTalentIds)
          ? initialProject.linkedTalentIds
          : []
      );
      setLinkedPackageTokens(
        Array.isArray(initialProject.linkedPackageTokens)
          ? initialProject.linkedPackageTokens
          : []
      );
      setDeliverables(
        Array.isArray(initialProject.deliverables)
          ? initialProject.deliverables.map((d, idx) => ({
              id: d?.id || `deliv-${idx + 1}`,
              title: d?.title || '',
              done: Boolean(d?.done),
            }))
          : []
      );
    } else {
      const defaultBooker = stripEmojis(
        user?.displayName || user?.name || user?.email || ''
      ).trim();
      setName('');
      setClientName('');
      setProducer('');
      setStatus('ATIVO');
      setStartDate('');
      setEndDate('');
      setResponsibleBooker(defaultBooker);
      setDescription('');
      setLinkedTalentIds([]);
      setLinkedPackageTokens([]);
      setDeliverables([]);
    }
    setNewDeliverableTitle('');
    setTalentSearch('');
    setErrorMsg('');
    setSaving(false);
  }, [isOpen, initialProject, user]);

  const safeTalents = useMemo(
    () => (Array.isArray(talents) ? talents.filter((t) => t && t.id) : []),
    [talents]
  );

  const safePackages = useMemo(
    () =>
      Array.isArray(packages)
        ? packages.filter((p) => p && (p.token || p.id) && p.isDeleted !== true)
        : [],
    [packages]
  );

  const filteredTalents = useMemo(() => {
    const q = stripEmojis(talentSearch).trim().toLowerCase();
    if (!q) return safeTalents.slice(0, 40);
    return safeTalents
      .filter((t) => {
        const display = getTalentDisplayName(t).toLowerCase();
        const code = String(t?.codigo || '').toLowerCase();
        return display.includes(q) || code.includes(q);
      })
      .slice(0, 40);
  }, [safeTalents, talentSearch]);

  if (!isOpen) return null;

  const toggleTalent = (talentId) => {
    const idStr = String(talentId);
    setLinkedTalentIds((prev) =>
      prev.includes(idStr)
        ? prev.filter((item) => item !== idStr)
        : [...prev, idStr]
    );
  };

  const togglePackage = (token) => {
    const tokenStr = String(token);
    setLinkedPackageTokens((prev) =>
      prev.includes(tokenStr)
        ? prev.filter((item) => item !== tokenStr)
        : [...prev, tokenStr]
    );
  };

  const handleAddDeliverable = () => {
    const clean = stripEmojis(newDeliverableTitle).trim();
    if (!clean) return;
    setDeliverables((prev) => [
      ...prev,
      {
        id: `deliv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        done: false,
      },
    ]);
    setNewDeliverableTitle('');
  };

  const handleRemoveDeliverable = (id) => {
    setDeliverables((prev) => prev.filter((d) => d.id !== id));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const cleanName = stripEmojis(name).trim();
    const cleanClient = stripEmojis(clientName).trim();

    if (!cleanName) {
      setErrorMsg('Informe o nome do projeto ou campanha.');
      return;
    }
    if (!cleanClient) {
      setErrorMsg('Informe o cliente ou marca vinculada.');
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setErrorMsg('A data final não pode ser anterior à data inicial.');
      return;
    }

    setSaving(true);
    setErrorMsg('');

    const payload = {
      name: cleanName,
      clientName: cleanClient,
      producer: stripEmojis(producer).trim(),
      status,
      startDate,
      endDate,
      responsibleBooker: stripEmojis(responsibleBooker).trim(),
      description: stripEmojis(description).trim(),
      linkedTalentIds,
      linkedPackageTokens,
      deliverables,
    };

    try {
      let savedId = initialProject?.id || '';
      if (isEditing) {
        await updateProject(initialProject.id, payload, user);
      } else {
        savedId = await createProject(payload, user);
      }
      onSaved?.(savedId, isEditing);
      onClose?.();
    } catch (err) {
      console.error('Erro ao salvar projeto:', err);
      setErrorMsg(
        err?.message || 'Não foi possível salvar o projeto. Tente novamente.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose?.();
      }}
    >
      <div className="w-full max-w-3xl max-h-[92vh] bg-[#141417] border border-[#27272A] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#27272A]">
          <div>
            <h2 className="font-serif text-2xl font-semibold text-[#F4F4F5] tracking-tight">
              {isEditing ? 'Editar Projeto' : 'Novo Projeto'}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Campanha, produção, entregas e vínculos operacionais
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Fechar modal"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/60 transition-colors cursor-pointer disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5"
        >
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-400">
              {errorMsg}
            </div>
          )}

          {/* Identificação */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Nome do Projeto / Campanha *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(stripEmojis(e.target.value))}
                placeholder="Ex: Campanha Verão 2027"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Cliente / Marca *
              </label>
              <input
                type="text"
                value={clientName}
                onChange={(e) => setClientName(stripEmojis(e.target.value))}
                placeholder="Ex: Farm, Renner, Magazine..."
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/60"
              >
                {PROJECT_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Produtor(a)
              </label>
              <input
                type="text"
                value={producer}
                onChange={(e) => setProducer(stripEmojis(e.target.value))}
                placeholder="Nome do produtor ou agência"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Booker Responsável
              </label>
              <input
                type="text"
                value={responsibleBooker}
                onChange={(e) =>
                  setResponsibleBooker(stripEmojis(e.target.value))
                }
                placeholder="Ex: Equipe Évora"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>
          </div>

          {/* Datas (iOS Safari safe) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="min-w-0 w-full overflow-hidden">
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Data de Início
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border appearance-none px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>

            <div className="min-w-0 w-full overflow-hidden">
              <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
                Data Final / Entrega
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="block w-full min-w-0 max-w-full box-border appearance-none px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] focus:outline-none focus:border-[#FAFAFA]/60"
              />
            </div>
          </div>

          {/* Descrição */}
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Briefing / Observações
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(stripEmojis(e.target.value))}
              placeholder="Detalhes do trabalho, diárias, locação, direitos de imagem..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#09090B] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/60 resize-y"
            />
          </div>

          {/* Entregas (Deliverables) */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA]">
                Entregas & Checklist ({deliverables.length})
              </span>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={newDeliverableTitle}
                onChange={(e) =>
                  setNewDeliverableTitle(stripEmojis(e.target.value))
                }
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDeliverable();
                  }
                }}
                placeholder="Adicionar entrega (ex: Prova de roupa, Shooting dia 1)"
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#141417] border border-[#27272A] text-base sm:text-sm text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50"
              />
              <button
                type="button"
                onClick={handleAddDeliverable}
                className="px-3 py-2 rounded-lg bg-[#27272A] hover:bg-[#3F3F46] text-xs font-medium text-[#F4F4F5] inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar
              </button>
            </div>

            {deliverables.length > 0 && (
              <ul className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {deliverables.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5]"
                  >
                    <span className="truncate">{item.title}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveDeliverable(item.id)}
                      aria-label="Remover entrega"
                      className="text-[#71717A] hover:text-rose-400 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Talentos Vinculados */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Talentos Vinculados ({linkedTalentIds.length})
              </span>
              <div className="relative w-full sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={talentSearch}
                  onChange={(e) => setTalentSearch(stripEmojis(e.target.value))}
                  placeholder="Buscar talento..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#141417] border border-[#27272A] text-xs text-[#F4F4F5] placeholder-[#71717A] focus:outline-none focus:border-[#FAFAFA]/50"
                />
              </div>
            </div>

            {filteredTalents.length === 0 ? (
              <p className="text-xs text-[#71717A] py-2">
                Nenhum talento disponível para vincular.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                {filteredTalents.map((t) => {
                  const idStr = String(t.id);
                  const selected = linkedTalentIds.includes(idStr);
                  const displayName = getTalentDisplayName(t);
                  const photoUrl = getTalentPhoto(t);
                  return (
                    <button
                      key={idStr}
                      type="button"
                      onClick={() => toggleTalent(idStr)}
                      className={`flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#27272A]/80 border-[#FAFAFA]/40 text-[#F4F4F5]'
                          : 'bg-[#141417] border-[#27272A] text-[#A1A1AA] hover:border-[#3F3F46]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-7 h-7 rounded-full overflow-hidden bg-[#27272A] shrink-0">
                          <SmartImage
                            src={photoUrl}
                            alt={displayName}
                            fallbackIcon="user"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="text-xs font-medium truncate">
                          {displayName}
                        </span>
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pacotes Vinculados */}
          <div className="rounded-xl border border-[#27272A] bg-[#09090B]/60 p-4 space-y-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#A1A1AA] inline-flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5" />
              Pacotes de Casting Vinculados ({linkedPackageTokens.length})
            </span>

            {safePackages.length === 0 ? (
              <p className="text-xs text-[#71717A] py-1">
                Nenhum pacote ativo disponível.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-36 overflow-y-auto pr-1">
                {safePackages.map((pkg) => {
                  const tokenStr = String(pkg.token || pkg.id);
                  const selected = linkedPackageTokens.includes(tokenStr);
                  const pkgTitle = stripEmojis(
                    pkg.title || pkg.clientName || 'Pacote sem título'
                  ).trim();
                  return (
                    <button
                      key={tokenStr}
                      type="button"
                      onClick={() => togglePackage(tokenStr)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#27272A]/80 border-[#FAFAFA]/40 text-[#F4F4F5]'
                          : 'bg-[#141417] border-[#27272A] text-[#A1A1AA] hover:border-[#3F3F46]'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate">
                          {pkgTitle}
                        </p>
                        {pkg.clientName && (
                          <p className="text-[11px] text-[#71717A] truncate">
                            {stripEmojis(pkg.clientName)}
                          </p>
                        )}
                      </div>
                      {selected && (
                        <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#27272A]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl border border-[#27272A] text-xs font-medium text-[#A1A1AA] hover:text-[#F4F4F5] hover:bg-[#27272A]/50 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#FAFAFA] text-[#09090B] hover:bg-white text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {isEditing ? 'Salvar Alterações' : 'Criar Projeto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
