import { describe, expect, it } from 'vitest';
import { CLAIMS, claimById } from '../src/claims';
import {
  EMPTY,
  addOwn,
  billed,
  decide,
  finish,
  flagsOf,
  money,
  outcomeOf,
  payable,
  removeOwn,
  reopen,
  results,
  undecided,
} from '../src/domain';
import type { Claim, State } from '../src/domain';

const claim = (id: string): Claim => {
  const c = claimById(id);
  if (!c) throw new Error(`No claim ${id}`);
  return c;
};
const twice = claim('CLM-2041');
const therapy = claim('CLM-2057');
const brace = claim('CLM-2063');
const scan = claim('CLM-2078');
const clean = claim('CLM-2085');
const agree = (s: State, c: Claim, id: string) => decide(s, c, id, { by: 'agree' });

describe('a flag changes nothing until a person decides', () => {
  it('leaves the amount as billed', () => {
    for (const c of CLAIMS) expect(payable(EMPTY, c)).toBe(billed(c));
  });
  it('gives no outcome while a flag is open', () => expect(outcomeOf(EMPTY, twice)).toBeNull());
  it('will not finish early', () => expect(finish(EMPTY, twice)).toBe(EMPTY));
});

describe('agreeing', () => {
  it('removes a line that was billed twice', () => {
    const s = agree(EMPTY, twice, '2041-1');
    expect(payable(s, twice)).toBe(billed(twice) - 2500);
    expect(outcomeOf(s, twice)).toBe('Pay with changes');
  });
  it('corrects the units and works out the new total', () => {
    const s = agree(EMPTY, therapy, '2057-1');
    expect(results(s, therapy)[0]).toMatchObject({ units: 3, cents: 13500, changed: true });
  });
  it('turns a missing document into a question, and keeps the line payable', () => {
    const s = agree(EMPTY, brace, '2063-1');
    expect(outcomeOf(s, brace)).toBe('Ask the provider');
    expect(payable(s, brace)).toBe(billed(brace));
  });
  it('is not possible when the AI had no suggestion', () =>
    expect(agree(EMPTY, scan, '2078-1')).toBe(EMPTY));
});

describe('disagreeing', () => {
  it('keeps the line when the AI was wrong', () => {
    const s = decide(agree(EMPTY, therapy, '2057-1'), therapy, '2057-2', {
      by: 'dismiss',
      reason: 'Soft tissue work is hands-on therapy',
    });
    expect(results(s, therapy)[1]?.removed).toBe(false);
    expect(payable(s, therapy)).toBe(18500);
  });
  it('needs a reason', () => {
    expect(decide(EMPTY, therapy, '2057-2', { by: 'dismiss', reason: '  ' })).toBe(EMPTY);
    expect(decide(EMPTY, scan, '2078-1', { by: 'change', fix: { do: 'keep' }, reason: '' })).toBe(
      EMPTY,
    );
  });
  it('refuses units that make no sense', () => {
    for (const units of [0, -1, 2.5, Number.NaN])
      expect(
        decide(EMPTY, therapy, '2057-1', {
          by: 'change',
          fix: { do: 'units', units },
          reason: 'Counted again',
        }),
      ).toBe(EMPTY);
  });
  it('writes the reason into the history', () => {
    const s = decide(EMPTY, therapy, '2057-2', { by: 'dismiss', reason: 'It is in the note' });
    expect(s.log.at(-1)?.text).toContain('It is in the note');
  });
});

describe('what the AI missed', () => {
  it('can be flagged by the reviewer, and counts at once', () => {
    const s = addOwn(EMPTY, clean, 'b', { do: 'remove' }, 'Given at a free clinic day');
    expect(flagsOf(s, clean)).toHaveLength(1);
    expect(undecided(s, clean)).toHaveLength(0);
    expect(payable(s, clean)).toBe(11000);
  });
  it('can be removed again, and leaves nothing to decide', () => {
    const s = addOwn(EMPTY, clean, 'b', { do: 'remove' }, 'Wrong claim');
    const back = removeOwn(s, clean, flagsOf(s, clean)[0]?.id ?? '');
    expect(outcomeOf(back, clean)).toBe('Pay as billed');
    expect(payable(back, clean)).toBe(billed(clean));
  });
  it('needs a reason too', () =>
    expect(addOwn(EMPTY, clean, 'b', { do: 'remove' }, '')).toBe(EMPTY));
});

describe('finishing', () => {
  it('pays a clean claim as billed', () =>
    expect(finish(EMPTY, clean).finished[clean.id]).toBe('Pay as billed'));
  it('locks the decisions', () => {
    const s = finish(agree(EMPTY, twice, '2041-1'), twice);
    expect(reopen(s, twice, '2041-1')).toBe(s);
    expect(addOwn(s, twice, 'a', { do: 'remove' }, 'Late idea')).toBe(s);
  });
  it('lets a decision be taken back before that', () => {
    const s = reopen(agree(EMPTY, twice, '2041-1'), twice, '2041-1');
    expect(undecided(s, twice)).toHaveLength(1);
    expect(payable(s, twice)).toBe(billed(twice));
  });
  it('sends a claim to a second reviewer when every line was removed', () => {
    const s = decide(EMPTY, scan, '2078-1', {
      by: 'change',
      fix: { do: 'remove' },
      reason: 'Test',
    });
    expect(payable(s, scan)).toBe(0);
    expect(outcomeOf(s, scan)).toBe('Send for a second review');
  });
  it('never turns down a whole claim, whatever is decided', () => {
    const seen = new Set<string>();
    for (const c of CLAIMS) {
      for (const by of ['agree', 'remove', 'dismiss'] as const) {
        const s = c.flags.reduce(
          (acc, f) =>
            decide(
              acc,
              c,
              f.id,
              by === 'agree' && f.suggest
                ? { by }
                : by === 'remove'
                  ? { by: 'change', fix: { do: 'remove' }, reason: 'Test' }
                  : { by: 'dismiss', reason: 'Test' },
            ),
          EMPTY,
        );
        const outcome = outcomeOf(s, c) ?? 'none';
        seen.add(outcome);
        if (outcome.startsWith('Pay')) expect(payable(s, c)).toBeGreaterThan(0);
      }
    }
    expect([...seen].sort()).toEqual([
      'Ask the provider',
      'Pay as billed',
      'Pay with changes',
      'Send for a second review',
    ]);
  });
});

describe('the made-up claims', () => {
  it('point every flag at a real line and a real passage', () => {
    for (const c of CLAIMS)
      for (const f of c.flags) {
        expect(c.lines.some((l) => l.id === f.lineId)).toBe(true);
        for (const e of f.evidence)
          expect(c.docs.find((d) => d.id === e.doc)?.passages.some((p) => p.id === e.passage)).toBe(
            true,
          );
      }
  });
  it('use invented codes only', () => {
    for (const c of CLAIMS) for (const l of c.lines) expect(l.code).toMatch(/^[A-Z]-\d{2}$/);
  });
  it('show money the way people write it', () => {
    expect(money(420000)).toBe('$4,200');
    expect(money(1050)).toBe('$10.50');
  });
});
