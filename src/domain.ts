/**
 * The rules of a claim review, kept apart from the screens so they can be read and tested alone.
 *
 * What the types and tests hold in place:
 * 1. The AI can flag a line. Only a person's decision changes what is paid.
 * 2. A review can't finish while a flag is undecided.
 * 3. One person can't turn down a whole claim. If every line is removed, it goes to a second reviewer.
 * 4. Turning a flag down, or choosing something different, always carries a reason.
 */

export type FlagKind = 'duplicate' | 'units' | 'unsupported' | 'missing' | 'unsure' | 'yours';

export interface Passage {
  id: string;
  text: string;
}
export interface RecordDoc {
  id: string;
  title: string;
  date: string;
  from: string;
  passages: readonly Passage[];
}

/** Money is in whole cents, so totals never pick up rounding errors. */
export interface ClaimLine {
  id: string;
  code: string;
  label: string;
  units: number;
  cents: number;
}

/** What to do with a line. */
export type Fix =
  | { do: 'keep' }
  | { do: 'remove' }
  | { do: 'units'; units: number }
  | { do: 'ask'; question: string };

export interface Flag {
  id: string;
  lineId: string;
  kind: FlagKind;
  title: string;
  why: string;
  /** Where to look. Empty when the point is that nothing was found. */
  evidence: readonly { doc: string; passage: string }[];
  /** Null when the AI can't tell. Then there is nothing to agree with, and a person has to choose. */
  suggest: Fix | null;
}

export interface Claim {
  id: string;
  provider: string;
  visit: string;
  received: string;
  lines: readonly ClaimLine[];
  docs: readonly RecordDoc[];
  flags: readonly Flag[];
}

export type Decision =
  { by: 'agree' } | { by: 'change'; fix: Fix; reason: string } | { by: 'dismiss'; reason: string };

export type Outcome =
  'Pay as billed' | 'Pay with changes' | 'Ask the provider' | 'Send for a second review';

export interface LogEntry {
  id: number;
  claim: string;
  minute: number;
  text: string;
}

export interface State {
  decisions: Readonly<Record<string, Decision>>;
  /** Flags a person added because the AI missed something. */
  yours: readonly (Flag & { claim: string })[];
  finished: Readonly<Record<string, Outcome>>;
  log: readonly LogEntry[];
}

export const EMPTY: State = { decisions: {}, yours: [], finished: {}, log: [] };

export const flagsOf = (s: State, c: Claim): readonly Flag[] => [
  ...c.flags,
  ...s.yours.filter((f) => f.claim === c.id),
];
export const undecided = (s: State, c: Claim) => flagsOf(s, c).filter((f) => !s.decisions[f.id]);

/** What a decision does to its line. Undefined while nobody has decided. */
export function fixFor(flag: Flag, d: Decision | undefined): Fix | undefined {
  if (!d) return undefined;
  if (d.by === 'agree') return flag.suggest ?? undefined;
  return d.by === 'change' ? d.fix : { do: 'keep' };
}

export interface LineResult {
  line: ClaimLine;
  units: number;
  cents: number;
  removed: boolean;
  /** Every question about this line, one after the other. */
  asked: string | null;
  changed: boolean;
}

export function results(s: State, c: Claim): readonly LineResult[] {
  return c.lines.map((line) => {
    const fixes = flagsOf(s, c)
      .filter((f) => f.lineId === line.id)
      .map((f) => fixFor(f, s.decisions[f.id]));
    const removed = fixes.some((f) => f?.do === 'remove');
    const units = fixes.reduce((n, f) => (f?.do === 'units' ? f.units : n), line.units);
    const questions = fixes.flatMap((f) => (f?.do === 'ask' ? [f.question] : []));
    return {
      line,
      units,
      removed,
      cents: removed ? 0 : units * line.cents,
      // A line that was removed has nothing left to ask about.
      asked: removed || questions.length === 0 ? null : questions.join(' '),
      changed: removed || units !== line.units,
    };
  });
}

export const billed = (c: Claim) => c.lines.reduce((n, l) => n + l.units * l.cents, 0);
export const payable = (s: State, c: Claim) => results(s, c).reduce((n, r) => n + r.cents, 0);

/** Follows from the decisions. Nobody picks it by hand, and it stays null until every flag is decided. */
export function outcomeOf(s: State, c: Claim): Outcome | null {
  if (undecided(s, c).length > 0) return null;
  const r = results(s, c);
  // Paying nothing is a denial, whatever the button says. One person can't decide that here.
  if (r.every((x) => x.removed)) return 'Send for a second review';
  if (r.some((x) => x.asked)) return 'Ask the provider';
  return r.some((x) => x.changed) ? 'Pay with changes' : 'Pay as billed';
}

const record = (s: State, claim: string, text: string): State['log'] => [
  ...s.log,
  { id: s.log.length + 1, claim, minute: s.log.length * 2, text },
];

export function decide(s: State, c: Claim, flagId: string, d: Decision): State {
  const flag = flagsOf(s, c).find((f) => f.id === flagId);
  const line = c.lines.find((l) => l.id === flag?.lineId);
  if (!flag || !line || s.finished[c.id]) return s;
  if (d.by === 'agree' && !flag.suggest) return s;
  if (d.by !== 'agree' && !d.reason.trim()) return s;
  if (d.by === 'change' && d.fix.do === 'units' && !validUnits(d.fix.units, line)) return s;
  const words =
    d.by === 'agree'
      ? `Agreed: ${flag.title}`
      : d.by === 'dismiss'
        ? `Turned down: ${flag.title} Reason: ${d.reason}`
        : `Chose differently: ${describe(d.fix)}. Reason: ${d.reason}`;
  return { ...s, decisions: { ...s.decisions, [flagId]: d }, log: record(s, c.id, words) };
}

export function reopen(s: State, c: Claim, flagId: string): State {
  if (!s.decisions[flagId] || s.finished[c.id]) return s;
  const decisions = Object.fromEntries(Object.entries(s.decisions).filter(([id]) => id !== flagId));
  return { ...s, decisions, log: record(s, c.id, 'Took a decision back') };
}

/** A person can flag a line too. It arrives already decided, because they just decided it. */
export function addOwn(s: State, c: Claim, lineId: string, fix: Fix, reason: string): State {
  const line = c.lines.find((l) => l.id === lineId);
  if (!line || !reason.trim() || s.finished[c.id] || fix.do === 'keep') return s;
  if (fix.do === 'units' && !validUnits(fix.units, line)) return s;
  const id = `${c.id}-yours-${s.log.length + 1}`;
  const flag = {
    id,
    claim: c.id,
    lineId,
    kind: 'yours',
    title: `${line.label}: ${describe(fix).toLowerCase()}.`,
    why: reason,
    evidence: [],
    suggest: fix,
  } as const;
  return {
    ...s,
    yours: [...s.yours, flag],
    decisions: { ...s.decisions, [id]: { by: 'agree' } },
    log: record(s, c.id, `Flagged by you: ${flag.title} Reason: ${reason}`),
  };
}

/** Your own flag can be removed. There is no AI answer underneath it to go back to. */
export function removeOwn(s: State, c: Claim, flagId: string): State {
  if (s.finished[c.id] || !s.yours.some((f) => f.id === flagId)) return s;
  const decisions = Object.fromEntries(Object.entries(s.decisions).filter(([id]) => id !== flagId));
  return {
    ...s,
    decisions,
    yours: s.yours.filter((f) => f.id !== flagId),
    log: record(s, c.id, 'Removed your own flag'),
  };
}

export function finish(s: State, c: Claim): State {
  const outcome = outcomeOf(s, c);
  if (!outcome || s.finished[c.id]) return s;
  return {
    ...s,
    finished: { ...s.finished, [c.id]: outcome },
    log: record(s, c.id, `Finished: ${outcome}`),
  };
}

/** Fewer units than were billed, and at least one. Paying them all is “Pay as billed”, and paying none is “Remove this line”. */
export const validUnits = (n: number, line: Pick<ClaimLine, 'units'>) =>
  Number.isInteger(n) && n > 0 && n < line.units;

export function describe(f: Fix): string {
  switch (f.do) {
    case 'keep':
      return 'Pay as billed';
    case 'remove':
      return 'Remove this line';
    case 'units':
      return `Pay ${f.units} ${f.units === 1 ? 'unit' : 'units'}`;
    case 'ask':
      return 'Ask the provider';
  }
}

export const money = (cents: number) =>
  (cents / 100).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 ? 2 : 0,
  });
export const clock = (minute: number) =>
  `${9 + Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`;
