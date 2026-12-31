import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { Screen } from '@/components/vocale/Primitives';
import { AppGuard, ScreenGuard } from './CrashGuard';

let broken = true;
function Shaky() {
  if (broken) throw new Error('createdAt is undefined');
  return <Screen><p>Alle woorden</p></Screen>;
}

const app = (start: string) => render(
  <MemoryRouter initialEntries={[start]}>
    <ScreenGuard>
      <Routes>
        <Route path="/" element={<Screen><p>De rit van vandaag</p></Screen>} />
        <Route path="/woorden" element={<Shaky />} />
        <Route path="/lessen" element={<Shaky />} />
      </Routes>
    </ScreenGuard>
  </MemoryRouter>,
);
const go = (name: string) => fireEvent.click(screen.getByRole('link', { name }));

describe('het vangnet', () => {
  beforeEach(() => { broken = true; vi.spyOn(console, 'error').mockImplementation(() => undefined); });
  afterEach(() => vi.restoreAllMocks());

  it('laat bij een fout een uitleg zien, met het menu er nog bij', () => {
    app('/woorden');
    expect(screen.getByRole('heading', { name: 'Dit scherm loopt vast' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Opnieuw laden' })).toBeInTheDocument();
    // Genoeg om er iets mee te kunnen op een schermafbeelding.
    expect(screen.getByText(/\/woorden, createdAt is undefined/)).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Hoofdmenu' })).toBeInTheDocument();
  });

  it('laat de andere schermen gewoon werken, en het kapotte ook weer als het kan', () => {
    app('/');
    go('Woorden');
    expect(screen.getByText('Dit scherm loopt vast')).toBeInTheDocument();
    go('Vandaag');
    expect(screen.getByText('De rit van vandaag')).toBeInTheDocument();
    expect(screen.queryByText('Dit scherm loopt vast')).not.toBeInTheDocument();
    broken = false;
    go('Woorden');
    expect(screen.getByText('Alle woorden')).toBeInTheDocument();
  });

  it('blijft staan als je van het ene kapotte scherm naar het andere gaat', () => {
    app('/woorden');
    go('Lessen');
    expect(screen.getByText(/\/lessen, createdAt is undefined/)).toBeInTheDocument();
  });

  it('vangt ook een fout buiten de schermen, dan zonder menu', () => {
    render(<AppGuard><Shaky /></AppGuard>);
    expect(screen.getByRole('heading', { name: 'Vocale loopt vast' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Opnieuw laden' })).toBeInTheDocument();
  });
});
