import React, { useEffect, useRef, useState } from 'react';
import { sendPasswordResetEmail, updateProfile } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  Camera,
  ChevronDown,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  ShieldCheck,
  KeyRound,
  Save,
} from 'lucide-react';
import { auth, db } from '../firebase';
import { deleteMediaFromR2, uploadMediaToR2 } from '../services/storageService';
import { useAuth } from '../context/AuthContext';
import { sanitizeSocialHandle, stripEmojis } from '../utils/fichaValidation';
import { validateImageFile } from '../utils/imageFileDiagnostics';
import {
  HEIC_CONVERSION_STATUS_MESSAGE,
  ensureBrowserCompatibleImageFile,
  isHeicFile,
} from '../utils/heicConverter';

const INPUT_CLASS =
  'w-full min-w-0 px-3 py-2 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none transition-colors';

const SELECT_CLASS =
  'w-full min-w-0 h-10 px-3 pr-8 bg-[#09090B] border border-[#27272A] focus:border-zinc-400 rounded-lg text-base sm:text-sm text-[#F4F4F5] appearance-none outline-none cursor-pointer transition-colors';

function formatAccountPhoneBR(raw = '') {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (!digits) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 3)} ${digits.slice(
    3,
    7
  )}-${digits.slice(7, 11)}`;
}

function getInitials(name, email) {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export default function MyAccount() {
  const { user, userProfile, isAdmin, updateLocalUserProfile } = useAuth();

  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [photoURL, setPhotoURL] = useState(user?.photoURL || '');
  const [birthDate, setBirthDate] = useState(userProfile?.birthDate || '');
  const [gender, setGender] = useState(userProfile?.gender || '');
  const [role, setRole] = useState(userProfile?.role || 'Booker');
  const [department, setDepartment] = useState(userProfile?.department || '');
  const [email, setEmail] = useState(user?.email || '');
  const [defaultSection, setDefaultSection] = useState(
    userProfile?.defaultSection || 'Dashboard'
  );

  const [phone, setPhone] = useState(() =>
    formatAccountPhoneBR(userProfile?.phone || '')
  );
  const [mobile, setMobile] = useState(() =>
    formatAccountPhoneBR(userProfile?.mobile || '')
  );
  const [instagram, setInstagram] = useState(() =>
    sanitizeSocialHandle(userProfile?.socialLinks?.instagram || '')
  );
  const [tiktok, setTiktok] = useState(() =>
    sanitizeSocialHandle(userProfile?.socialLinks?.tiktok || '')
  );

  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState('');
  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isConvertingAvatar, setIsConvertingAvatar] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [toast, setToast] = useState(null);

  const fileInputRef = useRef(null);
  const createdObjectUrlsRef = useRef([]);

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

  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      const current = auth.currentUser;
      if (!current) {
        setIsLoadingProfile(false);
        return;
      }

      setIsLoadingProfile(true);
      let firestoreData = {};
      try {
        const snap = await getDoc(doc(db, 'users', current.uid));
        if (snap.exists()) {
          firestoreData = snap.data() || {};
        }
      } catch (err) {
        console.warn('Erro ao buscar documento de perfil em users/{uid}:', err);
      }

      if (cancelled) return;

      setDisplayName(
        stripEmojis(
          firestoreData.displayName ?? current.displayName ?? user?.displayName ?? ''
        )
      );
      setPhotoURL(
        firestoreData.photoURL ?? current.photoURL ?? user?.photoURL ?? ''
      );
      setEmail(current.email || firestoreData.email || user?.email || '');
      setBirthDate(firestoreData.birthDate || '');
      setGender(firestoreData.gender || '');
      setRole(firestoreData.role || 'Booker');
      setDepartment(firestoreData.department || '');
      setDefaultSection(firestoreData.defaultSection || 'Dashboard');
      setPhone(formatAccountPhoneBR(firestoreData.phone || ''));
      setMobile(formatAccountPhoneBR(firestoreData.mobile || ''));
      setInstagram(
        sanitizeSocialHandle(firestoreData.socialLinks?.instagram || '')
      );
      setTiktok(
        sanitizeSocialHandle(firestoreData.socialLinks?.tiktok || '')
      );
      setIsLoadingProfile(false);
    };

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [user?.uid]);

  const showToast = (nextToast, durationMs = 5000) => {
    setToast(nextToast);
    if (durationMs > 0) {
      setTimeout(() => {
        setToast((prev) => (prev === nextToast ? null : prev));
      }, durationMs);
    }
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const check = validateImageFile(file, { allowHeic: true });
    if (!check.ok) {
      showToast({
        type: 'error',
        title: 'Não foi possível carregar a foto',
        subtitle: check.message,
      });
      return;
    }

    let finalFile = file;
    if (isHeicFile(file)) {
      setIsConvertingAvatar(true);
      try {
        const result = await ensureBrowserCompatibleImageFile(file);
        finalFile = result.file;
      } catch (err) {
        showToast({
          type: 'error',
          title: 'Não foi possível converter a imagem',
          subtitle: err?.message,
        });
        return;
      } finally {
        setIsConvertingAvatar(false);
      }
    }

    const preview = URL.createObjectURL(finalFile);
    createdObjectUrlsRef.current.push(preview);
    setAvatarFile(finalFile);
    setAvatarPreviewUrl(preview);
  };

  const handlePasswordReset = async () => {
    const targetEmail = auth.currentUser?.email || email;
    if (!targetEmail || isSendingReset) return;
    setIsSendingReset(true);
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      showToast({
        type: 'success',
        title: 'Link de redefinição enviado!',
        subtitle: `Verifique a caixa de entrada de ${targetEmail}.`,
      });
    } catch (err) {
      console.error('Erro ao enviar redefinição de senha:', err);
      showToast({
        type: 'error',
        title: 'Erro ao enviar redefinição',
        subtitle:
          err?.message || 'Não foi possível enviar o e-mail de redefinição.',
      });
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (isSaving) return;

    const currentUser = auth.currentUser;
    if (!currentUser) {
      showToast({
        type: 'error',
        title: 'Sessão expirada',
        subtitle: 'Faça login novamente para salvar suas alterações.',
      });
      return;
    }

    const trimmedName = stripEmojis(displayName).trim();
    if (!trimmedName) {
      showToast({
        type: 'error',
        title: 'Nome obrigatório',
        subtitle: 'Informe seu nome completo ou de exibição antes de salvar.',
      });
      return;
    }

    setIsSaving(true);
    try {
      const previousPhotoUrl =
        userProfile?.photoURL || currentUser.photoURL || '';
      let finalPhotoURL = photoURL || '';
      if (avatarFile instanceof File) {
        finalPhotoURL = await uploadMediaToR2(avatarFile, 'talents');
      }

      await updateProfile(currentUser, {
        displayName: trimmedName,
        photoURL: finalPhotoURL || null,
      });

      const cleanPhone = formatAccountPhoneBR(phone);
      const cleanMobile = formatAccountPhoneBR(mobile);
      const socialLinks = {
        instagram: sanitizeSocialHandle(instagram),
        tiktok: sanitizeSocialHandle(tiktok),
      };

      const trimmedRole = stripEmojis(role).trim();
      const firestorePayload = {
        displayName: trimmedName,
        photoURL: finalPhotoURL || null,
        email: currentUser.email || email,
        birthDate,
        gender,
        ...(isAdmin ? { role: trimmedRole } : {}),
        department,
        phone: cleanPhone,
        mobile: cleanMobile,
        socialLinks,
        defaultSection,
        updatedAt: serverTimestamp(),
      };

      await setDoc(doc(db, 'users', currentUser.uid), firestorePayload, {
        merge: true,
      });

      if (
        avatarFile instanceof File &&
        previousPhotoUrl &&
        previousPhotoUrl !== finalPhotoURL
      ) {
        try {
          await deleteMediaFromR2([previousPhotoUrl]);
        } catch (r2Err) {
          console.warn(
            '[MyAccount] Falha ao remover avatar anterior do R2:',
            r2Err
          );
        }
      }

      updateLocalUserProfile({
        displayName: trimmedName,
        photoURL: finalPhotoURL || '',
        birthDate,
        gender,
        ...(isAdmin ? { role: trimmedRole } : {}),
        department,
        phone: cleanPhone,
        mobile: cleanMobile,
        socialLinks,
        defaultSection,
      });

      setPhotoURL(finalPhotoURL || '');
      setAvatarFile(null);
      setAvatarPreviewUrl('');

      showToast({
        type: 'success',
        title: 'Alterações salvas com sucesso.',
        subtitle: 'Seu perfil e preferências foram atualizados em tempo real.',
      });
    } catch (err) {
      console.error('Erro ao atualizar perfil:', err);
      showToast(
        {
          type: 'error',
          title: 'Não foi possível salvar as alterações',
          subtitle:
            err?.message ||
            'Verifique sua conexão e permissões do Firestore / Cloudflare R2.',
        },
        6500
      );
    } finally {
      setIsSaving(false);
    }
  };

  const activeAvatarSrc = avatarPreviewUrl || photoURL;
  const initials = getInitials(displayName, email);

  return (
    <div className="w-full space-y-6 pb-12 select-none">
      {/* Feedback Toast */}
      {toast && (
        <div
          className={`fixed top-20 left-4 sm:left-auto right-4 sm:right-6 z-50 max-w-[calc(100vw-2rem)] sm:max-w-md bg-[#141417] text-[#F4F4F5] px-4 py-3.5 rounded-xl shadow-2xl border border-[#27272A] border-l-4 ${
            toast.type === 'error'
              ? 'border-l-[#EF4444]'
              : 'border-l-emerald-500'
          } flex items-start gap-3 animate-content-fade`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
          )}
          <div className="flex-1 text-xs">
            <p className="font-semibold text-[#F4F4F5]">{toast.title}</p>
            {toast.subtitle && (
              <p className="text-[#A1A1AA] mt-0.5 leading-relaxed">
                {toast.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Editorial Page Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="border-l-2 border-[#FAFAFA] pl-4">
          <h1 className="font-serif text-3xl text-[#F4F4F5] tracking-tight">
            Minha Conta
          </h1>
          <p className="text-xs text-zinc-400 mt-1">
            Gerencie seus dados pessoais, credenciais e preferências
          </p>
        </div>

        {isLoadingProfile && (
          <div className="inline-flex items-center gap-2 text-xs text-[#A1A1AA]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Carregando perfil...</span>
          </div>
        )}
      </header>

      <form onSubmit={handleSave} className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Card: Avatar + Plan & Account Details */}
          <aside className="lg:col-span-4 bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-6">
            <div className="flex flex-col items-center text-center">
              <div className="w-28 h-28 rounded-full bg-[#09090B] border border-[#27272A] flex items-center justify-center overflow-hidden shadow-inner">
                {activeAvatarSrc ? (
                  <img
                    src={activeAvatarSrc}
                    alt={displayName || 'Avatar do usuário'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="font-serif text-2xl font-medium text-[#F4F4F5]">
                    {initials}
                  </span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.heic,.heif,image/heic,image/heif"
                onChange={handleAvatarChange}
                className="hidden"
              />

              <button
                type="button"
                disabled={isConvertingAvatar}
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 disabled:opacity-60 text-xs font-medium text-[#F4F4F5] transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {isConvertingAvatar ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A1A1AA]" />
                    <span>{HEIC_CONVERSION_STATUS_MESSAGE}</span>
                  </>
                ) : (
                  <>
                    <Camera className="w-3.5 h-3.5 text-[#A1A1AA]" />
                    <span>Alterar foto</span>
                  </>
                )}
              </button>

              <div className="mt-4 space-y-0.5 max-w-full">
                <p className="text-sm font-semibold text-[#F4F4F5] truncate">
                  {displayName || 'Usuário'}
                </p>
                <p className="text-xs text-[#A1A1AA] truncate">
                  {email || '—'}
                </p>
              </div>
            </div>

            <div className="pt-5 border-t border-[#27272A] space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">Plano</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 text-[11px] font-medium">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Premium Plus</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[#A1A1AA]">Tipo de conta</span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#09090B] border border-[#27272A] text-[11px] font-medium text-[#F4F4F5]">
                  {role || 'Usuário'}
                </span>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  disabled={isSendingReset || !email}
                  onClick={handlePasswordReset}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-transparent border border-[#27272A] hover:bg-[#27272A]/60 text-xs font-medium text-[#F4F4F5] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {isSendingReset ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <KeyRound className="w-3.5 h-3.5 text-[#A1A1AA]" />
                  )}
                  <span>Redefinir senha por e-mail</span>
                </button>
              </div>
            </div>
          </aside>

          {/* Right Cards: Personal Info & Contact/Social */}
          <div className="lg:col-span-8 space-y-6">
            {/* Card 1: Dados Pessoais & Preferências */}
            <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="text-sm font-semibold text-[#F4F4F5]">
                  Dados Pessoais &amp; Preferências
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Nome de exibição usado no painel e nas comunicações internas
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Nome completo / exibição{' '}
                    <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(stripEmojis(e.target.value))}
                    placeholder="Seu nome"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    E-mail da conta
                  </label>
                  <input
                    type="email"
                    value={email}
                    disabled
                    className={`${INPUT_CLASS} opacity-60 cursor-not-allowed`}
                  />
                </div>

                <div className="min-w-0 w-full overflow-hidden">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Data de nascimento
                  </label>
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className={`${INPUT_CLASS} block w-full min-w-0 max-w-full box-border appearance-none`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Gênero
                  </label>
                  <div className="relative">
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Selecione um gênero</option>
                      <option value="Masculino">Masculino</option>
                      <option value="Feminino">Feminino</option>
                      <option value="Outro">Outro</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Cargo
                  </label>
                  <input
                    type="text"
                    value={role}
                    disabled={!isAdmin}
                    onChange={(e) => {
                      if (isAdmin) setRole(stripEmojis(e.target.value));
                    }}
                    placeholder="Ex: Booker, Diretor(a), Produtor(a)"
                    className={`${INPUT_CLASS} ${
                      !isAdmin ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  />
                  {!isAdmin && (
                    <p className="text-[11px] text-[#71717A] mt-1">
                      Alteração restrita a administradores
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Departamento
                  </label>
                  <div className="relative">
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="">Selecione um departamento</option>
                      <option value="Comercial">Comercial</option>
                      <option value="Fashion">Fashion</option>
                      <option value="Editorial">Editorial</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Seção padrão ao entrar
                  </label>
                  <div className="relative">
                    <select
                      value={defaultSection}
                      onChange={(e) => setDefaultSection(e.target.value)}
                      className={SELECT_CLASS}
                    >
                      <option value="Dashboard">Dashboard</option>
                      <option value="Talentos">Talentos</option>
                      <option value="Contatos">Contatos</option>
                      <option value="Webmail">Webmail</option>
                      <option value="Projetos">Projetos</option>
                      <option value="Calendário">Calendário</option>
                      <option value="Pacotes">Pacotes</option>
                      <option value="Estatísticas">Estatísticas</option>
                      <option value="Contabilidade">Contabilidade</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-[#A1A1AA] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>
            </section>

            {/* Card 2: Contato & Redes Sociais */}
            <section className="bg-[#141417] border border-[#27272A] rounded-2xl p-6 space-y-5">
              <div className="pb-3 border-b border-[#27272A]">
                <h2 className="text-sm font-semibold text-[#F4F4F5]">
                  Contato &amp; Redes Sociais
                </h2>
                <p className="text-xs text-[#A1A1AA] mt-0.5">
                  Telefones diretos e perfis vinculados ao seu usuário
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Telefone fixo
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={16}
                    value={phone}
                    onChange={(e) => setPhone(formatAccountPhoneBR(e.target.value))}
                    placeholder="(99) 9999-9999"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Celular / WhatsApp
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={16}
                    value={mobile}
                    onChange={(e) => setMobile(formatAccountPhoneBR(e.target.value))}
                    placeholder="(99) 9 9999-9999"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    Instagram
                  </label>
                  <div className="flex items-center bg-[#09090B] border border-[#27272A] focus-within:border-zinc-400 rounded-lg overflow-hidden transition-colors">
                    <span className="px-3 py-2 bg-[#141417] border-r border-[#27272A] text-sm font-semibold text-zinc-300 select-none shrink-0">
                      @
                    </span>
                    <input
                      type="text"
                      value={instagram}
                      onChange={(e) =>
                        setInstagram(sanitizeSocialHandle(e.target.value))
                      }
                      placeholder="usuario"
                      className="w-full min-w-0 px-3 py-2 bg-transparent text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                    TikTok
                  </label>
                  <div className="flex items-center bg-[#09090B] border border-[#27272A] focus-within:border-zinc-400 rounded-lg overflow-hidden transition-colors">
                    <span className="px-3 py-2 bg-[#141417] border-r border-[#27272A] text-sm font-semibold text-zinc-300 select-none shrink-0">
                      @
                    </span>
                    <input
                      type="text"
                      value={tiktok}
                      onChange={(e) =>
                        setTiktok(sanitizeSocialHandle(e.target.value))
                      }
                      placeholder="usuario"
                      className="w-full min-w-0 px-3 py-2 bg-transparent text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Footer Save Action */}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSaving || isConvertingAvatar}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-lg bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Salvando...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Salvar alterações</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
