import React, { useState, useRef, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Building2,
  User,
  Users,
  Star,
  Upload,
  ChevronDown,
  ChevronRight,
  Trash2,
  MessageCircle,
  Facebook,
  Globe,
  Twitter,
  Instagram,
  Share2,
  X,
} from 'lucide-react';

const STATUS_PILLS = [
  {
    value: 'Ativo',
    label: 'Ativo',
    dot: 'bg-emerald-400',
    activeClass:
      'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 ring-1 ring-emerald-500/20',
  },
  {
    value: 'Stand by',
    label: 'Stand by',
    dot: 'bg-amber-400',
    activeClass:
      'bg-amber-500/15 text-amber-400 border-amber-500/30 ring-1 ring-amber-500/20',
  },
  {
    value: 'Inativo',
    label: 'Inativo',
    dot: 'bg-red-400',
    activeClass:
      'bg-red-500/15 text-red-400 border-red-500/30 ring-1 ring-red-500/20',
  },
];

const SOCIAL_NETWORKS = [
  { id: 'whatsapp', icon: MessageCircle, label: 'WhatsApp' },
  { id: 'facebook', icon: Facebook, label: 'Facebook' },
  { id: 'google', icon: Globe, label: 'Google / Web' },
  { id: 'skype', icon: Share2, label: 'Skype' },
  { id: 'twitter', icon: Twitter, label: 'Twitter / X' },
  { id: 'instagram', icon: Instagram, label: 'Instagram' },
];

const INPUT_CLASS =
  'w-full px-3 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors';

const SELECT_CLASS =
  'w-full h-9 px-3 pr-8 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-sm text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';

function normalizeInitialStatus(rawStatus) {
  if (!rawStatus) return 'Ativo';
  const lower = String(rawStatus).toLowerCase();
  if (lower.includes('stand')) return 'Stand by';
  if (lower.includes('inativo')) return 'Inativo';
  return 'Ativo';
}

export default function AddContact({ onSaveContact, onDeleteContact }) {
  const location = useLocation();
  const navigate = useNavigate();
  const logoInputRef = useRef(null);

  const initialGroup = location.state?.contactGroup || 'fornecedores';
  const contactToEdit = location.state?.contactToEdit || null;
  const isEditMode = Boolean(contactToEdit);

  const [contactGroup, setContactGroup] = useState(
    ['clientes', 'fornecedores', 'outros'].includes(initialGroup)
      ? initialGroup
      : 'fornecedores'
  );
  const [entityType, setEntityType] = useState(
    contactToEdit?.entityType || 'company'
  );

  // Coluna 1: Informações Básicas
  const [status, setStatus] = useState(() =>
    normalizeInitialStatus(contactToEdit?.statusLabel)
  );
  const [name, setName] = useState(contactToEdit?.name || '');
  const [category, setCategory] = useState(
    contactToEdit?.category || 'Agencia'
  );
  const [booker, setBooker] = useState(contactToEdit?.booker || '');
  const [country, setCountry] = useState('Brasil');
  const [city, setCity] = useState(() => {
    if (contactToEdit?.location) {
      const firstPart = contactToEdit.location.split(',')[0]?.trim();
      if (firstPart) return firstPart;
    }
    return 'Recife';
  });
  const [rating, setRating] = useState(contactToEdit?.rating || 0);
  const [reputation, setReputation] = useState(
    contactToEdit?.reputation || ''
  );
  const [reputationNotes, setReputationNotes] = useState(
    contactToEdit?.reputationNotes || ''
  );
  const [interest, setInterest] = useState(contactToEdit?.interest || 'Todos');
  const [genderInterest, setGenderInterest] = useState(
    contactToEdit?.genderInterest || 'Masculino/Feminino'
  );
  const [notes, setNotes] = useState(contactToEdit?.notes || '');
  const [logoPreviewUrl, setLogoPreviewUrl] = useState(null);

  // Coluna 2: Informações de Contato & Financeiro
  const [address, setAddress] = useState(contactToEdit?.address || '');
  const [phones, setPhones] = useState(() =>
    Array.isArray(contactToEdit?.phones) && contactToEdit.phones.length > 0
      ? contactToEdit.phones
      : [{ id: 1, country: 'Brasil (+55)', number: '' }]
  );
  const [faxCountry, setFaxCountry] = useState(
    contactToEdit?.faxCountry || ''
  );
  const [faxNumber, setFaxNumber] = useState(contactToEdit?.faxNumber || '');
  const [website, setWebsite] = useState(contactToEdit?.website || '');
  const [activeSocialInput, setActiveSocialInput] = useState(null);
  const [socials, setSocials] = useState(() => ({
    whatsapp: '',
    facebook: '',
    google: '',
    skype: '',
    twitter: '',
    instagram: '',
    ...(contactToEdit?.socials || {}),
  }));

  const [isBillingOpen, setIsBillingOpen] = useState(() =>
    Boolean(contactToEdit?.billingItems?.length)
  );
  const [billingItems, setBillingItems] = useState(
    contactToEdit?.billingItems || []
  );

  const [isBankOpen, setIsBankOpen] = useState(() =>
    Boolean(contactToEdit?.bankItems?.length)
  );
  const [bankItems, setBankItems] = useState(contactToEdit?.bankItems || []);

  // Coluna 3: Staff / Equipe
  const [staffMembers, setStaffMembers] = useState(
    contactToEdit?.staffMembers || []
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorToast, setErrorToast] = useState('');
  const errorToastTimerRef = useRef(null);

  const showErrorToast = (message) => {
    setErrorToast(message);
    if (errorToastTimerRef.current) {
      clearTimeout(errorToastTimerRef.current);
    }
    errorToastTimerRef.current = setTimeout(() => {
      setErrorToast('');
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (errorToastTimerRef.current) {
        clearTimeout(errorToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (logoPreviewUrl) {
        URL.revokeObjectURL(logoPreviewUrl);
      }
    };
  }, [logoPreviewUrl]);

  const handleLogoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (logoPreviewUrl) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoPreviewUrl(URL.createObjectURL(file));
    e.target.value = '';
  };

  const handleClearLogo = () => {
    if (logoPreviewUrl) {
      URL.revokeObjectURL(logoPreviewUrl);
    }
    setLogoPreviewUrl(null);
  };

  const addPhoneRow = () => {
    setPhones((prev) => [
      ...prev,
      { id: Date.now(), country: 'Brasil (+55)', number: '' },
    ]);
  };

  const updatePhoneRow = (id, key, val) => {
    setPhones((prev) =>
      prev.map((p) => (p.id === id ? { ...p, [key]: val } : p))
    );
  };

  const handleAddBilling = () => {
    setIsBillingOpen(true);
    setBillingItems((prev) => [
      ...prev,
      { id: Date.now(), companyName: '', taxId: '', billingEmail: '' },
    ]);
  };

  const handleAddBank = () => {
    setIsBankOpen(true);
    setBankItems((prev) => [
      ...prev,
      { id: Date.now(), bankName: '', branch: '', accountNumber: '' },
    ]);
  };

  const handleAddStaffMember = () => {
    setStaffMembers((prev) => [
      ...prev,
      { id: Date.now(), memberName: '', role: 'Booker / Produtor', email: '' },
    ]);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving || isDeleting) return;

    const newContact = {
      ...(isEditMode && contactToEdit?.id ? { id: contactToEdit.id } : {}),
      group: contactGroup,
      entityType,
      statusLabel: status,
      name: name.trim() || 'Novo Contato',
      category: category || 'Agencia',
      location: `${city || 'Recife'}, ${
        country === 'Brasil' ? 'Brazil' : country
      }`,
      booker,
      rating,
      reputation,
      reputationNotes,
      interest,
      genderInterest,
      notes,
      address,
      phones,
      faxCountry,
      faxNumber,
      website,
      socials,
      billingItems,
      bankItems,
      staffMembers,
    };

    setIsSaving(true);
    try {
      if (onSaveContact) {
        await onSaveContact(contactGroup, newContact, { isEdit: isEditMode });
      }
      navigate('/contatos');
    } catch (err) {
      console.error('Erro ao salvar contato:', err);
      showErrorToast('Não foi possível salvar o contato. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    if (isSaving || isDeleting) return;
    if (!contactToEdit?.id || !onDeleteContact) {
      navigate('/contatos');
      return;
    }

    setIsDeleting(true);
    try {
      await onDeleteContact(contactGroup, contactToEdit.id);
      navigate('/contatos');
    } catch (err) {
      console.error('Erro ao excluir contato:', err);
      showErrorToast('Não foi possível excluir o contato. Tente novamente.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {errorToast && (
        <div
          role="alert"
          aria-live="assertive"
          data-error-toast="true"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-red-950/95 border border-red-500/40 text-red-200 text-xs font-medium shadow-xl flex items-center gap-2"
        >
          <X className="w-3.5 h-3.5 text-red-400 shrink-0" />
          <span>{errorToast}</span>
        </div>
      )}
      {/* Back Navigation */}
      <div>
        <button
          type="button"
          onClick={() => navigate('/contatos')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Voltar para Contatos</span>
        </button>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Editorial Page Header & Segmented Switchers */}
        <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="border-l-2 border-white pl-4">
            <h1 className="font-serif text-3xl text-[#F4F4F5] tracking-tight">
              {isEditMode ? 'Editar Contato' : 'Novo Contato'}
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              Cadastre clientes, agências parceiras e fornecedores
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Switcher 1: Perfil (Empresa | Pessoa) */}
            <div className="bg-[#141417] border border-[#27272A] p-1 rounded-xl inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEntityType('company')}
                className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                  entityType === 'company'
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                <span>Empresa</span>
              </button>
              <button
                type="button"
                onClick={() => setEntityType('person')}
                className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 text-xs transition-colors cursor-pointer ${
                  entityType === 'person'
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>Pessoa</span>
              </button>
            </div>

            {/* Switcher 2: Tipo de cadastro (Cliente | Fornecedor) */}
            <div className="bg-[#141417] border border-[#27272A] p-1 rounded-xl inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setContactGroup('clientes')}
                className={`px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  contactGroup === 'clientes'
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
                }`}
              >
                Cliente
              </button>
              <button
                type="button"
                onClick={() => setContactGroup('fornecedores')}
                className={`px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                  contactGroup === 'fornecedores'
                    ? 'bg-[#27272A] text-white border border-zinc-600/60 font-medium'
                    : 'text-[#A1A1AA] hover:text-[#F4F4F5] border border-transparent'
                }`}
              >
                Fornecedor
              </button>
            </div>
          </div>
        </header>

        {/* Structured 3-Column Card Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Column 1: Informações Básicas */}
          <section className="lg:col-span-5 bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
            <div className="pb-3 border-b border-[#27272A]">
              <h2 className="text-sm font-semibold text-[#F4F4F5]">
                Informações Básicas
              </h2>
            </div>

            <div className="space-y-4">
              {/* Status Single-Row Pill Selector */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Status <span className="text-red-400">*</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {STATUS_PILLS.map((st) => {
                    const isSelected = status === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setStatus(st.value)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border transition-all cursor-pointer ${
                          isSelected
                            ? st.activeClass
                            : 'bg-[#09090B] text-zinc-400 border-[#27272A] hover:text-[#F4F4F5] hover:border-zinc-600'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                        <span>{st.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nome */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Nome <span className="text-red-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={
                    entityType === 'company'
                      ? 'Nome da empresa'
                      : 'Nome completo'
                  }
                  className={INPUT_CLASS}
                />
              </div>

              {/* Categoria & Booker */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Categoria
                  </label>
                  <div className="relative">
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Selecione...</option>
                      <option value="Agencia">Agencia</option>
                      <option value="Produtora">Produtora</option>
                      <option value="Marca / Moda">Marca / Moda</option>
                      <option value="Publicidade">Agência de Publicidade</option>
                      <option value="Fotógrafo">Estúdio / Fotógrafo</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Booker
                  </label>
                  <div className="relative">
                    <select
                      value={booker}
                      onChange={(e) => setBooker(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Faça uma seleção</option>
                      <option value="Sophia Booker">Sophia Booker</option>
                      <option value="Equipe Évora">Equipe Évora</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* País & Cidade */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    País <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="Brasil">Brasil</option>
                      <option value="Portugal">Portugal</option>
                      <option value="Estados Unidos">Estados Unidos</option>
                      <option value="França">França</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Cidade <span className="text-red-400">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Cidade</option>
                      <option value="Recife">Recife</option>
                      <option value="São Paulo">São Paulo</option>
                      <option value="Rio de Janeiro">Rio de Janeiro</option>
                      <option value="Belo Horizonte">Belo Horizonte</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Classificação & Reputação */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Classificação
                  </label>
                  <div className="h-9 px-3 bg-[#09090B] border border-[#27272A] rounded-lg flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() =>
                            setRating((prev) => (prev === star ? 0 : star))
                          }
                          className="cursor-pointer"
                        >
                          <Star
                            className={`w-3.5 h-3.5 ${
                              star <= rating
                                ? 'text-amber-400 fill-amber-400'
                                : 'text-zinc-600 hover:text-amber-300'
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                    <span className="text-xs text-zinc-500 tabular-nums">
                      {rating === 0 ? 'Sem avaliação' : `${rating}/5`}
                    </span>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Reputação
                  </label>
                  <div className="relative">
                    <select
                      value={reputation}
                      onChange={(e) => setReputation(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Faça uma seleção</option>
                      <option value="Excelente">Excelente</option>
                      <option value="Boa">Boa</option>
                      <option value="Regular">Regular</option>
                      <option value="Atenção">Requer Atenção</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Notas sobre reputação */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Notas sobre reputação
                </label>
                <textarea
                  rows={2}
                  value={reputationNotes}
                  onChange={(e) => setReputationNotes(e.target.value)}
                  placeholder="Observações comerciais, pontualidade de pagamento..."
                  className={INPUT_CLASS}
                />
              </div>

              {/* Interesse & Gênero */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Interesse
                  </label>
                  <div className="relative">
                    <select
                      value={interest}
                      onChange={(e) => setInterest(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="Todos">Todos</option>
                      <option value="Fashion">Fashion / Passarela</option>
                      <option value="Comercial">Comercial / Publicidade</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Gênero
                  </label>
                  <div className="relative">
                    <select
                      value={genderInterest}
                      onChange={(e) => setGenderInterest(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="Masculino/Feminino">
                        Masculino/Feminino
                      </option>
                      <option value="Feminino">Feminino</option>
                      <option value="Masculino">Masculino</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              {/* Notas */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Notas
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Informações adicionais..."
                  className={INPUT_CLASS}
                />
              </div>

              {/* Logo Dropzone */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Logo
                </label>
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleLogoChange}
                  className="hidden"
                />
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="flex-1 border border-dashed border-[#27272A] hover:border-zinc-500 bg-[#09090B] rounded-xl px-4 py-3 text-xs text-zinc-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Selecionar logo</span>
                  </button>

                  {logoPreviewUrl && (
                    <div className="relative shrink-0">
                      <img
                        src={logoPreviewUrl}
                        alt="Pré-visualização do logo"
                        className="w-11 h-11 object-contain border border-[#27272A] rounded-xl bg-[#09090B] p-1"
                      />
                      <button
                        type="button"
                        onClick={handleClearLogo}
                        title="Remover logo"
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#141417] border border-[#27272A] text-zinc-300 hover:text-red-400 flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Column 2: Informações de Contato & Financeiro */}
          <section className="lg:col-span-4 bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
            <div className="pb-3 border-b border-[#27272A]">
              <h2 className="text-sm font-semibold text-[#F4F4F5]">
                Informações de Contato &amp; Financeiro
              </h2>
            </div>

            <div className="space-y-4">
              {/* Endereço */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Endereço
                </label>
                <textarea
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Rua, número, complemento, CEP..."
                  className={INPUT_CLASS}
                />
              </div>

              {/* Telefone(s) */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-zinc-400">
                  Telefone
                </label>
                {phones.map((phone, idx) => (
                  <div key={phone.id} className="flex items-center gap-2">
                    <div className="relative w-32 shrink-0">
                      <select
                        value={phone.country}
                        onChange={(e) =>
                          updatePhoneRow(phone.id, 'country', e.target.value)
                        }
                        className={SELECT_CLASS}
                      >
                        <option value="">País</option>
                        <option value="Brasil (+55)">Brasil (+55)</option>
                        <option value="Portugal (+351)">Portugal (+351)</option>
                        <option value="EUA (+1)">EUA (+1)</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>

                    <input
                      type="tel"
                      value={phone.number}
                      onChange={(e) =>
                        updatePhoneRow(phone.id, 'number', e.target.value)
                      }
                      placeholder="Número"
                      className={`${INPUT_CLASS} h-9 flex-1`}
                    />

                    {idx === 0 ? (
                      <button
                        type="button"
                        onClick={addPhoneRow}
                        title="Adicionar telefone"
                        className="h-9 w-9 border border-[#27272A] bg-[#09090B] hover:bg-[#27272A] text-zinc-200 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setPhones((prev) =>
                            prev.filter((item) => item.id !== phone.id)
                          )
                        }
                        title="Remover telefone"
                        className="h-9 w-9 border border-[#27272A] bg-[#09090B] hover:bg-red-500/10 text-[#A1A1AA] hover:text-red-400 rounded-lg flex items-center justify-center shrink-0 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Fax */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Fax
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative w-32 shrink-0">
                    <select
                      value={faxCountry}
                      onChange={(e) => setFaxCountry(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">País</option>
                      <option value="Brasil (+55)">Brasil (+55)</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                  <input
                    type="text"
                    value={faxNumber}
                    onChange={(e) => setFaxNumber(e.target.value)}
                    placeholder="Número"
                    className={`${INPUT_CLASS} h-9 flex-1`}
                  />
                </div>
              </div>

              {/* Website */}
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                  Website
                </label>
                <input
                  type="text"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                  placeholder="https://"
                  className={INPUT_CLASS}
                />
              </div>

              {/* Social */}
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-zinc-400">
                  Redes Sociais
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {SOCIAL_NETWORKS.map((net) => {
                    const Icon = net.icon;
                    const isSelected = activeSocialInput === net.id;
                    const hasValue = Boolean(socials[net.id]?.trim());
                    return (
                      <button
                        key={net.id}
                        type="button"
                        onClick={() =>
                          setActiveSocialInput((prev) =>
                            prev === net.id ? null : net.id
                          )
                        }
                        title={net.label}
                        className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#27272A] border-zinc-500 text-white'
                            : hasValue
                            ? 'bg-[#09090B] border-zinc-600 text-[#F4F4F5]'
                            : 'bg-[#09090B] border-[#27272A] text-[#A1A1AA] hover:text-[#F4F4F5] hover:border-zinc-600'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </button>
                    );
                  })}
                </div>

                {activeSocialInput && (
                  <input
                    type="text"
                    value={socials[activeSocialInput] || ''}
                    onChange={(e) =>
                      setSocials((prev) => ({
                        ...prev,
                        [activeSocialInput]: e.target.value,
                      }))
                    }
                    placeholder={`Link ou usuário para ${activeSocialInput}...`}
                    className={INPUT_CLASS}
                  />
                )}
              </div>

              {/* Nested Accordion 1: Info de faturamento */}
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBillingOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 text-xs font-medium text-[#F4F4F5] cursor-pointer"
                  >
                    {isBillingOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    )}
                    <span>Info de faturamento</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddBilling}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Adicionar novo</span>
                  </button>
                </div>

                {isBillingOpen && (
                  <div className="pt-2 border-t border-[#27272A] space-y-2.5">
                    {billingItems.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        Clique em &ldquo;+ Adicionar novo&rdquo; para inserir
                        dados fiscais.
                      </p>
                    ) : (
                      billingItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 bg-[#141417] border border-[#27272A] rounded-xl space-y-2 relative"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setBillingItems((prev) =>
                                prev.filter((b) => b.id !== item.id)
                              )
                            }
                            aria-label="Remover faturamento"
                            className="absolute top-2.5 right-2.5 text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="text"
                            placeholder="Razão Social / Nome Fiscal"
                            value={item.companyName}
                            onChange={(e) =>
                              setBillingItems((prev) =>
                                prev.map((b) =>
                                  b.id === item.id
                                    ? { ...b, companyName: e.target.value }
                                    : b
                                )
                              )
                            }
                            className="w-full pr-7 px-2.5 py-1.5 text-xs bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                          />
                          <input
                            type="text"
                            placeholder="CNPJ / CPF / Tax ID"
                            value={item.taxId}
                            onChange={(e) =>
                              setBillingItems((prev) =>
                                prev.map((b) =>
                                  b.id === item.id
                                    ? { ...b, taxId: e.target.value }
                                    : b
                                )
                              )
                            }
                            className="w-full px-2.5 py-1.5 text-xs bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                          />
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Nested Accordion 2: Conta Bancária */}
              <div className="bg-[#09090B] border border-[#27272A] rounded-xl p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setIsBankOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 text-xs font-medium text-[#F4F4F5] cursor-pointer"
                  >
                    {isBankOpen ? (
                      <ChevronDown className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    ) : (
                      <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    )}
                    <span>Conta Bancária</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleAddBank}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Adicionar novo</span>
                  </button>
                </div>

                {isBankOpen && (
                  <div className="pt-2 border-t border-[#27272A] space-y-2.5">
                    {bankItems.length === 0 ? (
                      <p className="text-xs text-zinc-500">
                        Clique em &ldquo;+ Adicionar novo&rdquo; para inserir
                        uma conta bancária.
                      </p>
                    ) : (
                      bankItems.map((item) => (
                        <div
                          key={item.id}
                          className="p-3 bg-[#141417] border border-[#27272A] rounded-xl space-y-2 relative"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setBankItems((prev) =>
                                prev.filter((b) => b.id !== item.id)
                              )
                            }
                            aria-label="Remover conta bancária"
                            className="absolute top-2.5 right-2.5 text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="text"
                            placeholder="Banco (ex: Itaú, Bradesco)"
                            value={item.bankName}
                            onChange={(e) =>
                              setBankItems((prev) =>
                                prev.map((b) =>
                                  b.id === item.id
                                    ? { ...b, bankName: e.target.value }
                                    : b
                                )
                              )
                            }
                            className="w-full pr-7 px-2.5 py-1.5 text-xs bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              placeholder="Agência"
                              value={item.branch}
                              onChange={(e) =>
                                setBankItems((prev) =>
                                  prev.map((b) =>
                                    b.id === item.id
                                      ? { ...b, branch: e.target.value }
                                      : b
                                  )
                                )
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                            />
                            <input
                              type="text"
                              placeholder="Conta / PIX"
                              value={item.accountNumber}
                              onChange={(e) =>
                                setBankItems((prev) =>
                                  prev.map((b) =>
                                    b.id === item.id
                                      ? { ...b, accountNumber: e.target.value }
                                      : b
                                  )
                                )
                              }
                              className="w-full px-2.5 py-1.5 text-xs bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Column 3: Staff / Equipe */}
          <section className="lg:col-span-3 bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#27272A]">
              <h2 className="text-sm font-semibold text-[#F4F4F5]">Staff</h2>
              <button
                type="button"
                onClick={handleAddStaffMember}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-[#F4F4F5] text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Adicionar membro</span>
              </button>
            </div>

            {staffMembers.length === 0 ? (
              <div className="py-10 px-4 flex flex-col items-center justify-center text-center">
                <div className="w-10 h-10 rounded-xl bg-[#09090B] border border-[#27272A] flex items-center justify-center text-[#A1A1AA] mb-3">
                  <Users className="w-4 h-4" />
                </div>
                <p className="text-xs font-medium text-[#F4F4F5]">
                  Nenhum membro adicionado
                </p>
                <p className="text-[11px] text-zinc-500 mt-1 leading-relaxed">
                  Adicione produtores, bookers ou contatos-chave vinculados a
                  este cadastro.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {staffMembers.map((member) => (
                  <div
                    key={member.id}
                    className="p-3.5 bg-[#09090B] border border-[#27272A] rounded-xl space-y-2.5 relative"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setStaffMembers((prev) =>
                          prev.filter((m) => m.id !== member.id)
                        )
                      }
                      aria-label="Remover membro"
                      className="absolute top-2.5 right-2.5 text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <input
                      type="text"
                      placeholder="Nome do membro"
                      value={member.memberName}
                      onChange={(e) =>
                        setStaffMembers((prev) =>
                          prev.map((m) =>
                            m.id === member.id
                              ? { ...m, memberName: e.target.value }
                              : m
                          )
                        )
                      }
                      className="w-full pr-7 px-2.5 py-1.5 text-xs bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                    />
                    <input
                      type="text"
                      placeholder="Cargo"
                      value={member.role}
                      onChange={(e) =>
                        setStaffMembers((prev) =>
                          prev.map((m) =>
                            m.id === member.id
                              ? { ...m, role: e.target.value }
                              : m
                          )
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                    />
                    <input
                      type="email"
                      placeholder="E-mail"
                      value={member.email}
                      onChange={(e) =>
                        setStaffMembers((prev) =>
                          prev.map((m) =>
                            m.id === member.id
                              ? { ...m, email: e.target.value }
                              : m
                          )
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-[#141417] border border-[#27272A] focus:border-zinc-400 rounded-lg text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Clean Footer Action Bar */}
        <div className="mt-6 pt-5 border-t border-[#27272A] flex flex-wrap items-center justify-between gap-4">
          {isEditMode && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting || isSaving}
              className="inline-flex items-center gap-2 text-red-400 border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isDeleting ? 'Excluindo...' : 'Excluir contato'}</span>
            </button>
          )}

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={() => navigate('/contatos')}
              disabled={isDeleting || isSaving}
              className="border border-[#27272A] text-zinc-300 hover:bg-[#27272A]/60 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg px-5 py-2.5 text-xs font-medium transition-colors cursor-pointer"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isDeleting || isSaving}
              className="bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-50 disabled:cursor-not-allowed text-[#09090B] font-semibold rounded-lg px-6 py-2.5 text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              {isSaving ? 'Salvando...' : 'Salvar contato'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
