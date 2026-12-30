import React from 'react';
import { useLocation } from 'react-router-dom';
import { Button, Notice, Screen, Wordmark } from '@/components/vocale/Primitives';

/**
 * Het vangnet.
 *
 * React haalt bij een fout tijdens het tekenen de hele pagina weg, en dan staat
 * er niets meer: geen menu, geen uitleg. Hier blijft de schade bij één scherm.
 */

interface Props {
  /** Verandert deze waarde na een fout, dan proberen we het opnieuw. */
  resetKey?: string;
  fallback: (error: Error) => React.ReactNode;
  children: React.ReactNode;
}

class Boundary extends React.Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(thrown: unknown) {
    return { error: thrown instanceof Error ? thrown : new Error(String(thrown)) };
  }

  componentDidUpdate(prev: Props, before: { error: Error | null }) {
    // Alleen als de fout er al stond. Anders wist een scherm dat meteen omvalt
    // zijn eigen melding, en probeert het zichzelf nog eens.
    if (before.error && this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    return this.state.error ? this.props.fallback(this.state.error) : this.props.children;
  }
}

function Crashed({ error, where }: { error: Error; where: string }) {
  return (
    <Notice
      className="mt-5"
      title="Er ging iets mis in de app"
      action={<Button onClick={() => window.location.reload()}>Opnieuw laden</Button>}
    >
      <p>Het ligt niet aan jou. Wat je al had beantwoord, is bewaard.</p>
      <p className="mt-3 break-words text-sm">
        Blijft het gebeuren? Stuur dan een schermafbeelding hiervan: {where}, {error.message || error.name}
      </p>
    </Notice>
  );
}

/** Om de schermen heen. Het menu blijft staan, en op een ander scherm werkt alles weer. */
export function ScreenGuard({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  return (
    <Boundary
      resetKey={pathname}
      fallback={error => (
        <Screen>
          <h1 className="sign text-3xl">Dit scherm loopt vast</h1>
          <Crashed error={error} where={pathname} />
        </Screen>
      )}
    >
      {children}
    </Boundary>
  );
}

/** Om alles heen, voor een fout in wat de schermen delen. Hier is geen menu om op terug te vallen. */
export function AppGuard({ children }: { children: React.ReactNode }) {
  return (
    <Boundary
      fallback={error => (
        <main className="mx-auto w-full max-w-[680px] px-4 py-10 sm:px-6">
          <Wordmark />
          <h1 className="sign mt-8 text-3xl">Vocale loopt vast</h1>
          <Crashed error={error} where={window.location.pathname} />
        </main>
      )}
    >
      {children}
    </Boundary>
  );
}
