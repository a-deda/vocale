import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import WeekStrip from './WeekStrip';

/** Woensdag 3 mei 2028; maandag en woensdag geoefend, dinsdag gemist. */
const TODAY = '2028-05-03';
const draw = (over: Partial<Parameters<typeof WeekStrip>[0]> = {}) => render(
  <WeekStrip today={TODAY} studied={new Set(['2028-05-01', TODAY])} streakDays={2} field="h-11" {...over} />,
);

describe('WeekStrip', () => {
  it('stempelt de datum op elke geoefende dag, en alleen daar', () => {
    const { container } = draw();
    expect([...container.querySelectorAll('text')].map(t => t.textContent)).toEqual(['1 MAG', '3 MAG']);
  });

  it('zegt per dag wat er gebeurd is, zonder dat je de stempel hoeft te zien', () => {
    draw();
    const days = screen.getAllByRole('listitem');
    expect(within(days[0]).getByText(/geoefend/)).toHaveTextContent('maandag: geoefend');
    expect(within(days[1]).getByText(/vrije dag/)).toHaveTextContent('dinsdag: vrije dag, je reeks liep door');
    expect(within(days[3]).getByText(/nog te gaan/)).toBeInTheDocument();
    for (const stamp of document.querySelectorAll('svg:has(text)')) expect(stamp).toHaveAttribute('aria-hidden');
  });

  it('laat alleen de stempel van vandaag vallen, en alleen na een les', () => {
    expect(draw().container.querySelectorAll('.stamp')).toHaveLength(0);
    const falling = draw({ stampToday: true }).container.querySelectorAll('.stamp');
    expect([...falling].map(s => s.textContent)).toEqual(['3 MAG']);
  });
});
