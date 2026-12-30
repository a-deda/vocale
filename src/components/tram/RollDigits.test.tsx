import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import RollDigits from './RollDigits';

describe('RollDigits', () => {
  // cn() laat van twee botsende klassen alleen de laatste staan. Verdwijnt de
  // regelhoogte, dan is de regel hoger dan het bordje en zakt het cijfer.
  it.each(['md', 'lg'] as const)('houdt de regelhoogte vast in maat %s, zodat het cijfer midden op het bordje staat', size => {
    const { getByRole } = render(<RollDigits value={6} size={size} />);
    const digits = [...getByRole('img', { name: '6' }).children];
    expect(digits.map(d => d.textContent)).toEqual(['0', '6']);
    for (const d of digits) expect(d).toHaveClass('leading-none');
  });
});
