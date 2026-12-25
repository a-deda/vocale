import { useState } from 'react';
import Tram from '@/components/tram/Tram';
import { FIELD } from '@/components/vocale/Input';
import { Button } from '@/components/vocale/Primitives';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

/** Wat Supabase in het Engels meldt, in gewoon Nederlands. */
function explain(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'Dit e-mailadres en wachtwoord horen niet bij elkaar.';
  if (/email not confirmed/i.test(message)) return 'Bevestig eerst je e-mailadres met de link in je mail.';
  if (/already registered/i.test(message)) return 'Er is al een account met dit e-mailadres. Log in.';
  if (/at least \d+ characters/i.test(message)) return 'Een wachtwoord heeft minstens zes tekens.';
  if (/fetch|network/i.test(message)) return 'Geen verbinding. Probeer het zo nog eens.';
  return message;
}

export default function Auth() {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const attempt = async (action: () => Promise<{ error: { message: string } | null }>, done?: string) => {
    setBusy(true); setError(null); setNotice(null);
    try {
      const { error } = await action();
      if (error) setError(explain(error.message));
      else if (done) setNotice(done);
    } catch (e) {
      setError(explain(e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    void (isLogin
      ? attempt(() => supabase.auth.signInWithPassword({ email, password }))
      : attempt(() => supabase.auth.signUp({ email, password }), 'Je account is gemaakt. Open de link in je mail om te beginnen.'));
  };

  return (
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[1fr_1fr]">
      <header className="relative overflow-hidden bg-arancio px-5 pb-9 pt-[calc(36px+env(safe-area-inset-top))] sm:px-8 lg:flex lg:flex-col lg:justify-center lg:px-16">
        <div className="mx-auto w-full max-w-[420px] lg:mx-0">
          <Tram className="tram-in h-16 lg:h-28" />
          <p className="sign mt-5 text-[56px] leading-[0.9] tracking-[-0.05em] lg:text-[96px]">vocale</p>
          <p className="mt-3 text-lg lg:text-xl">Elke dag een halte Italiaans.<br />Eén keer per week tot het eindpunt.</p>
        </div>
      </header>

      <main className="flex-1 px-5 py-8 sm:px-8 lg:flex lg:items-center lg:px-16">
        <div className="mx-auto w-full max-w-[420px] lg:mx-0">
          <h1 className="sign text-2xl">{isLogin ? 'Inloggen' : 'Account maken'}</h1>
          <form onSubmit={submit} className="mt-4 grid gap-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block font-semibold">E-mailadres</label>
              <input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={cn(FIELD, 'h-[54px] text-lg font-medium')} />
            </div>
            <div>
              <label htmlFor="password" className="mb-1.5 block font-semibold">Wachtwoord</label>
              <input
                id="password" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)}
                autoComplete={isLogin ? 'current-password' : 'new-password'} aria-describedby={isLogin ? undefined : 'password-hint'}
                className={cn(FIELD, 'h-[54px] text-lg font-medium')}
              />
              {!isLogin && <p id="password-hint" className="mt-1.5 text-sm text-ink-weak">Minstens zes tekens.</p>}
            </div>
            {error && <p role="alert" className="rounded-key bg-fout-tint px-3.5 py-2.5 font-semibold">{error}</p>}
            {notice && <p role="status" className="rounded-key bg-goed-tint px-3.5 py-2.5 font-semibold">{notice}</p>}
            <Button type="submit" disabled={busy}>{isLogin ? 'Inloggen' : 'Account maken'}</Button>
          </form>

          <Button
            variant="quiet" className="mt-3" disabled={busy}
            onClick={() => void attempt(() => supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } }))}
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden>
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Doorgaan met Google
          </Button>

          <p className="mt-5">
            {isLogin ? 'Nog geen account?' : 'Heb je al een account?'}{' '}
            <button
              type="button" onClick={() => { setIsLogin(v => !v); setError(null); setNotice(null); }}
              className="min-h-[44px] font-semibold underline underline-offset-4"
            >
              {isLogin ? 'Maak er een' : 'Log in'}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
