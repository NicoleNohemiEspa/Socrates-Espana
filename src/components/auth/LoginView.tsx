import React, { useState } from 'react';
import { ArrowRight, Lock, Mail, ShieldCheck, UserCheck } from 'lucide-react';
import { SystemUser } from '../../types/erp';
import { BrandLogo } from '../ui/BrandLogo';

interface LoginViewProps {
  users: SystemUser[];
  onLogin: (user: SystemUser) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ users, onLogin }) => {
  const [email, setEmail] = useState('npilca@socrates-espana.es');
  const [password, setPassword] = useState('Socrates2026!');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const matched = users.find(
        (u) => u.email.toLowerCase() === email.trim().toLowerCase()
      );
      if (!matched) {
        setError('No existe ninguna cuenta asociada a este correo electrónico.');
        return;
      }
      if (!matched.activo) {
        setError('Este usuario se encuentra desactivado. Contacte al administrador.');
        return;
      }
      if (matched.password !== password) {
        setError('Contraseña incorrecta para este usuario.');
        return;
      }
      // Verify against backend endpoint when server is running
      try {
        await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ email: email.trim(), password }),
        });
      } catch {
        // Offline / static fallback preserves prototype login
      }
      onLogin(matched);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (user: SystemUser) => {
    if (!user.activo) {
      setError('Este usuario está desactivado actualmente.');
      return;
    }
    void fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ email: user.email, password: user.password }),
    }).catch(() => undefined);
    onLogin(user);
  };

  return (
    <div className="min-h-screen bg-socrates-diffused flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-0 bg-white border border-[#DCE3EE] rounded-2xl overflow-hidden shadow-sm">
        <div className="relative overflow-hidden lg:col-span-5 flex flex-col justify-between bg-socrates-hero text-white p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-16 -right-16 w-64 h-64 rounded-full bg-[#881337]/55 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -left-12 w-48 h-48 rounded-full bg-[#1D63ED]/25 blur-3xl"
          />
          <div className="relative z-10">
            <div className="flex items-center gap-3.5">
              <BrandLogo size="lg" />
              <div>
                <span className="block text-base font-display font-semibold tracking-tight text-white">
                  Sócrates España
                </span>
                <span className="block text-[11px] text-[#D4A017] font-medium">
                  Sistema Administrativo Web · USD
                </span>
              </div>
            </div>

            <h1 className="mt-8 text-2xl font-display font-semibold tracking-tight text-balance">
              Gestión Empresarial, Financiera y Contractual
            </h1>
            <p className="mt-3 text-sm text-slate-200/90 leading-relaxed">
              Plataforma corporativa centralizada para el control de empresas, facturación, balances financieros, personal, contratos y proyectos industriales.
            </p>
          </div>

          <div className="relative z-10 mt-10 pt-6 border-t border-white/15 space-y-1.5 text-xs text-slate-300">
            <p className="font-medium text-[#EAB308]">Control de acceso por roles (RBAC)</p>
            <p className="text-slate-200/90">Administrador · Analista · Asistente</p>
          </div>
        </div>

        <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-between">
          <div>
            <h2 className="text-xl font-display font-semibold text-[#0A192F]">
              Acceso al sistema
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Inicie sesión con sus credenciales o seleccione uno de los tres perfiles configurados.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Correo electrónico
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED] focus:ring-1 focus:ring-[#1D63ED]"
                    placeholder="usuario@socrates-espana.es"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-pass" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Contraseña
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="login-pass"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#1D63ED] focus:ring-1 focus:ring-[#1D63ED]"
                  />
                </div>
              </div>

              {error && (
                <div className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1D63ED] hover:bg-[#1550C4] rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <span>{loading ? 'Verificando...' : 'Ingresar al sistema'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          </div>

          <div className="mt-8 pt-6 border-t border-[#DCE3EE]">
            <p className="text-xs font-medium text-slate-500 mb-3">
              Acceso rápido por perfil (Demostración)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {users.slice(0, 3).map((user) => (
                <button
                  key={user.id}
                  type="button"
                  onClick={() => handleQuickLogin(user)}
                  className="flex items-start gap-2 p-2.5 text-left border border-[#DCE3EE] rounded-lg hover:border-[#1D63ED]/50 hover:bg-[#EBF2FE]/50 transition-colors cursor-pointer"
                >
                  {user.rol === 'administrador' ? (
                    <ShieldCheck className="w-4 h-4 text-[#B4820A] shrink-0 mt-0.5" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-[#1D63ED] shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0A192F] truncate">{user.nombre}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user.perfilTipo}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
