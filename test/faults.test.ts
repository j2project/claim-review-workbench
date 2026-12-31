import { describe, expect, it } from 'vitest';
import { claimById } from '../src/claims';
import {
  EMPTY,
  addOwn,
  decide,
  finish,
  flagsOf,
  outcomeOf,
  removeOwn,
  results,
} from '../src/domain';
import type { Claim, State } from '../src/domain';

const claim = (id: string): Claim => {
  const c = claimById(id);
  if (!c) throw new Error(`No claim ${id}`);
  return c;
};
const therapy = claim('CLM-2057');
const brace = claim('CLM-2063');
const clean = claim('CLM-2085');
const units = (s: State, n: number) =>
  decide(s, therapy, '2057-1', {
    by: 'change',
    fix: { do: 'units', units: n },
    reason: 'Counted again',
  });

describe('units', () => {
  it('can go down', () => expect(results(units(EMPTY, 2), therapy)[0]?.units).toBe(2));
  it.each([4, 5, 999])('can’t be %i when 4 were billed', (n) => {
    expect(units(EMPTY, n)).toBe(EMPTY);
    expect(addOwn(EMPTY, therapy, 'a', { do: 'units', units: n }, 'Counted again')).toBe(EMPTY);
  });
});

describe('two flags on one line', () => {
  const asked = decide(EMPTY, brace, '2063-1', { by: 'agree' });
  it('keep both questions', () => {
    const s = addOwn(asked, brace, 'b', { do: 'ask', question: 'Which size?' }, 'Size is missing');
    expect(results(s, brace)[1]?.asked).toContain('signed order');
    expect(results(s, brace)[1]?.asked).toContain('Which size?');
  });
  it('ask nothing about a line that was removed', () => {
    const s = addOwn(asked, brace, 'b', { do: 'remove' }, 'Sent back unused');
    expect(results(s, brace)[1]).toMatchObject({ removed: true, asked: null });
    expect(outcomeOf(s, brace)).toBe('Pay with changes');
  });
});

it('a finished claim takes no new decision, and your own flag stays in it', () => {
  const mine = addOwn(EMPTY, clean, 'b', { do: 'remove' }, 'Given at a free clinic day');
  const done = finish(mine, clean);
  const id = flagsOf(done, clean)[0]?.id ?? '';
  expect(done.finished[clean.id]).toBe('Pay with changes');
  expect(decide(done, clean, id, { by: 'dismiss', reason: 'Late idea' })).toBe(done);
  expect(removeOwn(done, clean, id)).toBe(done);
});
