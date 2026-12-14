import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
} from 'firebase/auth';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  Check,
  Loader2,
  ArrowRight,
} from 'lucide-react';
import { auth } from '../firebaseConfig';
import { useAuth } from '../context/AuthContext';
import { stripEmojis } from '../utils/fichaValidation';

export default function Login({ onLoginSuccess }) {
  const { user, authLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [resetFeedback, setResetFeedback] = useState('');
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const redirectTarget = location.state?.from?.pathname
    ? `${location.state.from.pathname}${location.state.from.search || ''}`
    : '/dashboard';

  if (!authLoading && user) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    if (isLoading) return;
    setError('');
    setResetFeedback('');
    setIsLoading(true);
    try {
      await setPersistence(
        auth,
        remember ? browserLocalPersistence : browserSessionPersistence
      );
      await signInWithEmailAndPassword(auth, email.trim(), password);
      onLoginSuccess?.();
      navigate(redirectTarget, { replace: true });
    } catch {
      setError('E-mail ou senha incorretos. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setResetFeedback('');
    const targetEmail = email.trim();
    if (!targetEmail) {
      setError('Informe seu endereço de e-mail acima para recuperar a senha.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, targetEmail);
      setResetFeedback(
        'Enviamos um link de redefinição de senha para o seu e-mail.'
      );
    } catch {
      setError(
        'Não foi possível enviar o e-mail de recuperação. Verifique o endereço informado.'
      );
    }
  };

  const field =
    'group/field flex items-center gap-3 h-11 px-3.5 rounded-lg bg-[#09090B] border border-[#27272A] focus-within:border-zinc-400 focus-within:ring-1 focus-within:ring-white/15 transition-all';

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#09090B] text-[#F4F4F5]">
      {/* Painel Editorial Esquerdo */}
      <div className="hidden lg:flex relative overflow-hidden items-center justify-center p-12 theme-dark-preserve">
        <img
          src="/studio-bg.jpg"
          alt="Estúdio fotográfico Pose Manager"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div aria-hidden="true" className="absolute inset-0 bg-[#09090B]/55" />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-black/35 via-black/45 to-[#09090B]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50"
        />

        <div className="relative z-10 flex flex-col items-center text-center max-w-xl">
          <img
            src="/Management.svg"
            alt="Pose Manager"
            className="w-[320px] xl:w-[380px] max-w-[80%] h-auto object-contain mb-4 select-none"
          />
          <h1 className="font-serif text-3xl xl:text-[40px] text-white leading-tight font-medium text-balance mb-3">
            Gestão editorial de talentos, castings e contratos.
          </h1>
          <p className="text-sm xl:text-base text-zinc-400">
            Acesse a plataforma da agência.
          </p>
        </div>
      </div>

      {/* Painel Direito do Formulário */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10 bg-[#09090B]">
        <div className="w-full max-w-[420px]">
          <form
            onSubmit={handleLogin}
            className="bg-[#141417] border border-[#27272A] ring-1 ring-inset ring-white/[0.06] rounded-2xl p-8 sm:p-10 shadow-2xl"
          >
            <img
              src="/Management.svg"
              alt="Pose Manager"
              className="lg:hidden w-[180px] h-auto object-contain mx-auto mb-6 select-none"
            />

            <div className="text-center lg:text-left">
              <h2 className="font-serif text-2xl sm:text-[26px] text-[#F4F4F5] font-medium tracking-tight">
                Bem-vindo de volta
              </h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 mb-7">
                Insira suas credenciais para continuar.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-zinc-400 mb-1.5"
                >
                  E-mail
                </label>
                <div className={field}>
                  <Mail
                    size={16}
                    className="text-zinc-500 group-focus-within/field:text-zinc-300 transition-colors shrink-0"
                  />
                  <input
                    id="login-email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="Endereço de e-mail"
                    value={email}
                    onChange={(e) => setEmail(stripEmojis(e.target.value))}
                    className="flex-1 min-w-0 bg-transparent outline-none text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-medium text-zinc-400 mb-1.5"
                >
                  Senha
                </label>
                <div className={field}>
                  <Lock
                    size={16}
                    className="text-zinc-500 group-focus-within/field:text-zinc-300 transition-colors shrink-0"
                  />
                  <input
                    id="login-password"
                    type={show ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="flex-1 min-w-0 bg-transparent outline-none text-base sm:text-sm text-[#F4F4F5] placeholder:text-zinc-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    aria-label="Mostrar senha"
                    className="text-zinc-500 hover:text-zinc-300 transition-colors cursor-pointer shrink-0"
                  >
                    {show ? <Eye size={16} /> : <EyeOff size={16} />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-between items-center text-xs mt-4 mb-6">
              <label className="inline-flex items-center gap-2 text-zinc-300 hover:text-white cursor-pointer select-none">
                <span className="relative inline-flex items-center justify-center">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(e) => setRemember(e.target.checked)}
                    className="peer sr-only"
                  />
                  <span className="w-4 h-4 rounded border border-zinc-600 bg-[#09090B] peer-checked:bg-[#FAFAFA] peer-checked:border-[#FAFAFA] peer-focus-visible:ring-2 peer-focus-visible:ring-white/40 flex items-center justify-center transition-colors">
                    <Check
                      className={`w-3 h-3 stroke-[3] text-[#09090B] transition-opacity ${
                        remember ? 'opacity-100' : 'opacity-0'
                      }`}
                    />
                  </span>
                </span>
                <span>Lembrar de mim</span>
              </label>

              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-zinc-400 hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
              >
                Esqueceu sua senha?
              </button>
            </div>

            {error && (
              <p className="text-[#EF4444] text-xs text-center mb-4">
                {error}
              </p>
            )}
            {resetFeedback && (
              <p className="text-emerald-400 text-xs text-center mb-4">
                {resetFeedback}
              </p>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="group w-full bg-[#FAFAFA] hover:bg-zinc-200 disabled:opacity-60 text-[#09090B] font-semibold text-xs uppercase tracking-[0.15em] py-3.5 rounded-lg inline-flex items-center justify-center gap-2 active:scale-[0.99] transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>ENTRANDO...</span>
                </>
              ) : (
                <>
                  <span>ENTRAR</span>
                  <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </form>

          <footer className="flex items-center justify-between text-[11px] text-zinc-500 mt-5 px-1">
            <span>© 2026 Pose Manager. Todos os direitos reservados.</span>
            <a
              href="mailto:usepose@posemanager.com"
              className="text-zinc-400 hover:text-zinc-200 underline underline-offset-4 transition-colors"
            >
              Suporte
            </a>
          </footer>
        </div>
      </div>
    </div>
  );
}
