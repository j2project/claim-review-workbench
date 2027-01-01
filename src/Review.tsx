import { useEffect, useRef, useState } from 'react';
import {
  Badge,
  Button,
  Choices,
  Dialog,
  Evidence,
  Finish,
  Heading,
  Icon,
  More,
  Progress,
  StateMessage,
  Tabs,
  TextField,
  Trail,
  WorkSteps,
  calm,
  useKeepFocus,
  useNotify,
  usePageTitle,
  useWide,
  useWork,
} from './system';
import type { IconName, Tone } from './system';
import {
  billed,
  clock,
  describe,
  fixFor,
  flagsOf,
  money,
  outcomeOf,
  payable,
  results,
  undecided,
  validUnits,
} from './domain';
import type { Claim, Decision, Fix, Flag, FlagKind, State } from './domain';

export const KINDS: Record<FlagKind, { word: string; icon: IconName; tone: Tone; tip: string }> = {
  duplicate: {
    word: 'Billed twice',
    icon: 'duplicate',
    tone: 'check',
    tip: 'Two lines look like the same service',
  },
  units: {
    word: 'Units don’t match',
    icon: 'units',
    tone: 'check',
    tip: 'The record shows a different amount',
  },
  unsupported: {
    word: 'Not found in record',
    icon: 'search',
    tone: 'check',
    tip: 'The AI looked and didn’t find it. It can miss other wording',
  },
  missing: {
    word: 'Document missing',
    icon: 'missing',
    tone: 'check',
    tip: 'Something the plan needs hasn’t arrived',
  },
  unsure: {
    word: 'AI can’t tell',
    icon: 'question',
    tone: 'person',
    tip: 'The AI has no suggestion here, so you choose',
  },
  yours: {
    word: 'Flagged by you',
    icon: 'flag',
    tone: 'person',
    tip: 'The AI missed this, and you caught it',
  },
};

export interface Moves {
  decide: (flag: Flag, d: Decision) => void;
  reopen: (flag: Flag) => void;
  addOwn: (lineId: string, fix: Fix, reason: string) => void;
  finish: () => void;
}

const DISMISS = [
  { key: 'words', label: 'The record supports it in other words' },
  { key: 'rule', label: 'The plan allows this' },
  { key: 'other', label: 'Something else', hint: 'Say what in the note' },
] as const;

/* ---------- The record ---------- */

function Record({
  claim,
  active,
  doc,
  onDoc,
}: {
  claim: Claim;
  active: Flag | undefined;
  doc: string;
  onDoc: (id: string) => void;
}) {
  const open = claim.docs.find((d) => d.id === doc) ?? claim.docs[0];
  const box = useRef<HTMLDivElement>(null);
  const marked = (id: string) => active?.evidence.filter((e) => e.doc === id).length ?? 0;
  const hits = new Set(active?.evidence.filter((e) => e.doc === open?.id).map((e) => e.passage));
  useEffect(() => {
    box.current?.querySelector('mark')?.scrollIntoView({ block: 'nearest' });
  }, [active?.id, doc]);
  if (!open) return null;
  return (
    <div className="stack" ref={box}>
      {claim.docs.length > 1 && (
        <Tabs
          label="Documents"
          idBase="doc"
          value={open.id}
          onChange={onDoc}
          items={claim.docs.map((d) => ({
            key: d.id,
            label: d.title,
            icon: 'record',
            ...(marked(d.id) ? { count: marked(d.id), tone: 'check' as const } : {}),
          }))}
        />
      )}
      <div
        {...(claim.docs.length > 1
          ? {
              role: 'tabpanel',
              id: `doc-panel-${open.id}`,
              'aria-labelledby': `doc-tab-${open.id}`,
            }
          : {})}
      >
        <article className="paper j-enter" key={open.id}>
          <Heading level={3} icon="record" sub={`${open.from}, ${open.date}`}>
            {open.title}
          </Heading>
          {open.passages.map((p) => (
            <p key={p.id}>{hits.has(p.id) ? <mark>{p.text}</mark> : p.text}</p>
          ))}
        </article>
      </div>
      {active?.evidence.length === 0 && active.kind !== 'yours' && (
        <p className="small muted">
          Nothing is highlighted, because the AI found no matching passage. Read the whole note.
        </p>
      )}
    </div>
  );
}

/* ---------- Choosing something different ---------- */

type Choice = Fix['do'];

function FixDialog({
  title,
  intro,
  units,
  options,
  onSave,
  onClose,
}: {
  title: string;
  intro: string;
  units: number;
  options: readonly Choice[];
  onSave: (fix: Fix, reason: string) => void;
  onClose: () => void;
}) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [count, setCount] = useState(String(units));
  const [reason, setReason] = useState('');
  const [tried, setTried] = useState(false);
  const n = Number(count);
  const badUnits = choice === 'units' && !validUnits(n, { units });
  const words: Record<Choice, { label: string; hint: string }> = {
    keep: { label: 'Pay as billed', hint: 'The line is right' },
    remove: { label: 'Remove this line', hint: 'It shouldn’t be paid on this claim' },
    units: { label: 'Change the units', hint: `${units} billed` },
    ask: { label: 'Ask the provider', hint: 'The claim waits for an answer' },
  };
  const save = () => {
    setTried(true);
    if (!choice || badUnits || !reason.trim()) return;
    onSave(
      choice === 'units'
        ? { do: 'units', units: n }
        : choice === 'ask'
          ? { do: 'ask', question: reason.trim() }
          : { do: choice },
      reason.trim(),
    );
  };
  return (
    <Dialog
      open
      title={title}
      icon="edit"
      tone="person"
      onClose={onClose}
      footer={
        <>
          <Button tip="Goes back without recording anything" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" tip="Records your choice with your reason" onClick={save}>
            Save my choice
          </Button>
        </>
      }
    >
      <p>{intro}</p>
      <Choices
        legend="What should happen to this line?"
        // A line with one unit has nothing between paying it and removing it.
        options={options
          .filter((k) => k !== 'units' || units > 1)
          .map((k) => ({ key: k, ...words[k] }))}
        value={choice}
        onChange={setChoice}
        error={tried && !choice ? 'Choose one first.' : undefined}
      />
      {choice === 'units' && (
        <TextField
          label="Units to pay"
          value={count}
          onChange={setCount}
          error={
            tried && badUnits ? `Use a whole number, at least 1 and below ${units}.` : undefined
          }
        />
      )}
      <TextField
        multiline
        label={choice === 'ask' ? 'What do you need to know?' : 'Your reason'}
        hint={choice === 'ask' ? 'The provider reads this.' : 'It goes into the claim’s history.'}
        value={reason}
        onChange={setReason}
        error={
          tried && !reason.trim() ? 'Write a few words, so the next reader understands.' : undefined
        }
      />
    </Dialog>
  );
}

function DismissDialog({
  flag,
  onSave,
  onClose,
}: {
  flag: Flag;
  onSave: (reason: string) => void;
  onClose: () => void;
}) {
  const [why, setWhy] = useState<(typeof DISMISS)[number]['key'] | null>(null);
  const [note, setNote] = useState('');
  const [tried, setTried] = useState(false);
  const needsNote = why === 'other' && !note.trim();
  return (
    <Dialog
      open
      title="Turn this flag down?"
      icon="close"
      tone="person"
      onClose={onClose}
      footer={
        <>
          <Button tip="Goes back without recording anything" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            tip="Pays the line as billed and records your reason"
            onClick={() => {
              setTried(true);
              if (!why || needsNote) return;
              onSave(
                [DISMISS.find((d) => d.key === why)?.label, note.trim()].filter(Boolean).join('. '),
              );
            }}
          >
            Turn it down
          </Button>
        </>
      }
    >
      <p>The AI said: “{flag.title}” The line will be paid as billed.</p>
      <Choices
        legend="Why is the AI wrong here?"
        options={DISMISS}
        value={why}
        onChange={setWhy}
        error={tried && !why ? 'Choose a reason first.' : undefined}
      />
      <TextField
        multiline
        label={why === 'other' ? 'Your note' : 'Add a note (optional)'}
        value={note}
        onChange={setNote}
        error={tried && needsNote ? 'Say what the reason is.' : undefined}
      />
    </Dialog>
  );
}

/* ---------- One flag ---------- */

function FlagCard({
  n,
  flag,
  claim,
  decision,
  locked,
  active,
  wide,
  onFocus,
  onOpen,
  onChange,
  onDismiss,
  moves,
}: {
  n: number;
  flag: Flag;
  claim: Claim;
  decision: Decision | undefined;
  locked: boolean;
  active: boolean;
  wide: boolean;
  onFocus: () => void;
  onOpen: (doc?: string) => void;
  onChange: () => void;
  onDismiss: () => void;
  moves: Moves;
}) {
  const k = KINDS[flag.kind];
  const fix = fixFor(flag, decision);
  const quote = (e: Flag['evidence'][number]) => {
    const d = claim.docs.find((x) => x.id === e.doc);
    return {
      text: d?.passages.find((p) => p.id === e.passage)?.text ?? '',
      title: d?.title ?? '',
      date: d?.date ?? '',
    };
  };
  return (
    // Working inside a flag brings up its passage in the record. The controls are the buttons within.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <li
      className="flag j-draft"
      id={`flag-${flag.id}`}
      data-state={decision ? 'checked' : 'draft'}
      data-active={active || undefined}
      tabIndex={-1}
      onFocus={onFocus}
    >
      {/* In words what the dashed border says, for anyone who can't see it. */}
      {!decision && flag.kind !== 'yours' && (
        <p className="j-draft__who">
          <Icon name="assistant" size="s" />
          AI draft, not checked yet
        </p>
      )}
      <div className="row row--between">
        <Badge tone={decision ? 'person' : k.tone} icon={k.icon} tip={k.tip}>
          {k.word}
        </Badge>
        <span className="small muted">
          Flag {n}, line {claim.lines.findIndex((l) => l.id === flag.lineId) + 1}
        </span>
      </div>
      <h3>{flag.title}</h3>
      <p>{flag.why}</p>
      {flag.evidence.map((e) => {
        const q = quote(e);
        return (
          <Evidence
            key={e.doc + e.passage}
            tone="check"
            quote={`“${q.text}”`}
            source={q.title}
            date={q.date}
            onOpen={() => onOpen(e.doc)}
          />
        );
      })}
      {flag.evidence.length === 0 && flag.kind === 'unsupported' && !wide && (
        <div>
          <Button
            variant="quiet"
            icon="record"
            tip="Opens the note so you can read all of it"
            onClick={() => onOpen()}
          >
            Read the note
          </Button>
        </div>
      )}
      {decision && fix ? (
        <div className="decided j-enter">
          <p>
            <Icon name="yourTurn" size="s" />
            <strong>
              {decision.by === 'dismiss'
                ? 'You turned this down'
                : decision.by === 'agree' && flag.kind !== 'yours'
                  ? 'You agreed'
                  : 'You chose'}
              : {describe(fix).toLowerCase()}.
            </strong>
          </p>
          {decision.by !== 'agree' && <p className="small muted">{decision.reason}</p>}
          {fix.do === 'ask' && decision.by === 'agree' && (
            <p className="small muted">They will read: “{fix.question}”</p>
          )}
          {!locked &&
            (flag.kind === 'yours' ? (
              <Button
                variant="quiet"
                icon="close"
                tip="Removes the flag you added"
                onClick={() => moves.reopen(flag)}
              >
                Remove my flag
              </Button>
            ) : (
              <Button
                variant="quiet"
                icon="undo"
                tip="Takes your decision back so you can choose again"
                onClick={() => moves.reopen(flag)}
              >
                Decide again
              </Button>
            ))}
        </div>
      ) : (
        <div className="row">
          {flag.suggest ? (
            // With no evidence to show, no answer is pushed. All three choices look the same.
            <Button
              variant={flag.evidence.length > 0 ? 'primary' : 'secondary'}
              icon="check"
              tip={`Agrees with the AI. ${describe(flag.suggest)}`}
              onClick={() => moves.decide(flag, { by: 'agree' })}
            >
              {describe(flag.suggest)}
            </Button>
          ) : (
            <Button
              variant="primary"
              icon="yourTurn"
              tip="The AI has no suggestion. Opens your choices"
              onClick={onChange}
            >
              Choose
            </Button>
          )}
          {flag.suggest && (
            <Button icon="edit" tip="Opens the other choices for this line" onClick={onChange}>
              Something else
            </Button>
          )}
          {flag.suggest && (
            <Button
              variant={flag.evidence.length > 0 ? 'quiet' : 'secondary'}
              icon="close"
              tip="The AI is wrong. Pays the line as billed"
              onClick={onDismiss}
            >
              Turn it down
            </Button>
          )}
        </div>
      )}
    </li>
  );
}

/* ---------- Keyboard ---------- */

const KEYS = [
  ['J', 'Next flag'],
  ['K', 'Previous flag'],
  ['A', 'Agree with the AI'],
  ['E', 'Choose something else'],
  ['D', 'Turn it down'],
  ['?', 'Show these keys'],
] as const;

function useShortcut() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem('claim-review-keys') !== 'off';
    } catch {
      return true;
    }
  });
  const set = (v: boolean) => {
    setOn(v);
    try {
      localStorage.setItem('claim-review-keys', v ? 'on' : 'off');
    } catch {
      /* storage can be blocked, and the choice still holds until the page closes */
    }
  };
  return [on, set] as const;
}

/* ---------- The review ---------- */

export function Review({
  claim,
  state,
  moves,
  next,
  opened,
  onOpened,
}: {
  claim: Claim;
  state: State;
  moves: Moves;
  next: Claim | undefined;
  opened: boolean;
  onOpened: (id: string) => void;
}) {
  const wide = useWide('64rem');
  const notify = useNotify();
  const { work, run } = useWork();
  const flags = flagsOf(state, claim);
  const open = undecided(state, claim);
  const outcome = outcomeOf(state, claim);
  const finished = state.finished[claim.id];
  const rows = results(state, claim);
  const [at, setAt] = useState<string | undefined>(flags[0]?.id);
  const [doc, setDoc] = useState(flags[0]?.evidence[0]?.doc ?? claim.docs[0]?.id ?? '');
  const [sheet, setSheet] = useState(false);
  const [dialog, setDialog] = useState<
    { kind: 'change' | 'dismiss'; flag: Flag } | { kind: 'own'; line: string } | null
  >(null);
  const [help, setHelp] = useState(false);
  const [keys, setKeys] = useShortcut();
  const active = flags.find((f) => f.id === at);
  const area = useRef<HTMLDivElement>(null);
  useKeepFocus(area, [
    '.flag[data-active][data-state="draft"]',
    '.flag[data-state="draft"]',
    '.verdict',
  ]);
  const reading = work !== null;
  usePageTitle(
    'Claim Review',
    `${claim.id}: ${finished ? finished.toLowerCase() : open.length === 0 ? 'ready to finish' : `${open.length} to decide`}`,
  );

  useEffect(() => {
    if (!opened)
      run(
        [
          'Reading the claim',
          `Reading ${claim.docs.length === 1 ? 'the record' : `${claim.docs.length} documents`}`,
          'Comparing each line with the record',
        ],
        () => onOpened(claim.id),
      );
  }, [opened, run, onOpened, claim]);

  const focusFlag = (f: Flag) => {
    if (f.id === at) return;
    setAt(f.id);
    if (f.evidence[0]) setDoc(f.evidence[0].doc);
  };
  const go = (f: Flag | undefined) => {
    if (!f) return;
    focusFlag(f);
    const el = document.getElementById(`flag-${f.id}`);
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({
      block: wide ? 'nearest' : 'start',
      behavior: calm() ? 'instant' : 'smooth',
    });
  };

  const decideOn = (flag: Flag, d: Decision) => {
    moves.decide(flag, d);
    const left = open.filter((f) => f.id !== flag.id);
    // Moves on to the next open flag, so the hands can stay where they are.
    if (left[0]) go(left[0]);
  };

  useEffect(() => {
    if (!keys || finished || reading) return;
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || t.closest('input, textarea, select, dialog'))
        return;
      const i = flags.findIndex((f) => f.id === at);
      const flag = flags[i];
      const key = e.key.toLowerCase();
      // A key that is held down may move through the flags. It must never decide on the next one.
      if (e.repeat && key !== 'j' && key !== 'k') return;
      if (key === 'j') go(flags[Math.min(i + 1, flags.length - 1)]);
      else if (key === 'k') go(flags[Math.max(i - 1, 0)]);
      else if (key === '?') setHelp(true);
      else if (flag && !state.decisions[flag.id]) {
        if (key === 'a') {
          if (flag.suggest) decideOn(flag, { by: 'agree' });
          else notify({ tone: 'check', text: 'The AI has no suggestion here. Press E to choose.' });
        } else if (key === 'e') setDialog({ kind: 'change', flag });
        else if (key === 'd' && flag.suggest) setDialog({ kind: 'dismiss', flag });
        else return;
      } else return;
      e.preventDefault();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  const back = (
    <a className="back" href="#/">
      <Icon name="arrowLeft" size="s" />
      All claims
    </a>
  );
  const title = (
    <Heading level={1} tile icon="claim" sub={`${claim.provider}. Visit on ${claim.visit}`}>
      {claim.id}
    </Heading>
  );

  if (work)
    return (
      <div className="stack stack--l">
        {back}
        {title}
        <div className="waiting">
          <WorkSteps work={work} title="The AI is reading this claim" />
        </div>
      </div>
    );

  if (finished) {
    const changed = rows.filter((r) => r.changed);
    const asked = rows.filter((r) => r.asked);
    return (
      <div className="stack stack--l">
        {back}
        {title}
        <div className="j-card">
          <Finish
            title={finished}
            recap={[
              [
                'Billed',
                <span key="b" className="num">
                  {money(billed(claim))}
                </span>,
              ],
              [
                'To pay',
                <span key="p" className="num">
                  {finished === 'Send for a second review'
                    ? 'On hold until a second person decides'
                    : finished === 'Ask the provider'
                      ? 'On hold until they answer'
                      : money(payable(state, claim))}
                </span>,
              ],
              ...(changed.length > 0
                ? [
                    [
                      'Changed',
                      changed
                        .map(
                          (r) =>
                            `${r.line.label}: ${r.removed ? 'removed' : `${r.line.units} to ${r.units} units`}`,
                        )
                        .join('. '),
                    ] as const,
                  ]
                : []),
              ...(asked.length > 0
                ? [['Your question', asked.map((r) => r.asked).join(' ')] as const]
                : []),
              ['Decided by', 'You. The AI only pointed'],
            ]}
            actions={
              next ? (
                <a className="j-btn" data-variant="primary" href={`#/claim/${next.id}`}>
                  Next claim: {next.id}
                  <Icon name="arrowRight" size="s" />
                </a>
              ) : (
                <a className="j-btn" data-variant="primary" href="#/">
                  Back to all claims
                </a>
              )
            }
          >
            {finished === 'Pay as billed'
              ? 'Every line holds up. Nothing changes.'
              : finished === 'Pay with changes'
                ? 'The provider will see each change with the reason beside it, and can appeal.'
                : finished === 'Send for a second review'
                  ? 'Removing every line would turn the claim down. One person can’t do that here, so someone else reads it next.'
                  : 'The claim waits for the provider’s answer. Nothing is turned down in the meantime.'}
          </Finish>
        </div>
        <History state={state} claim={claim} open />
      </div>
    );
  }

  const recordView = <Record claim={claim} active={active} doc={doc} onDoc={setDoc} />;
  return (
    <div className="stack stack--l" ref={area}>
      <div className="stack">
        {back}
        <div className="row row--between">
          {title}
          <Button
            variant="quiet"
            className="keys-btn"
            icon="keyboard"
            tip="Shows the keys for working without a mouse"
            onClick={() => setHelp(true)}
          >
            Keys
          </Button>
        </div>
      </div>

      <div className="bench">
        <div className="stack stack--l">
          <section className="stack stack--s" aria-labelledby="lines-h">
            <h2 id="lines-h">What was billed</h2>
            <table className="lines">
              <thead>
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col">Units</th>
                  <th scope="col">Amount</th>
                  <th scope="col">
                    <span className="vh">Flag it</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const mine = flags.filter((f) => f.lineId === r.line.id);
                  return (
                    <tr
                      key={r.line.id}
                      data-hot={mine.some((f) => f.id === at) || undefined}
                      data-removed={r.removed || undefined}
                    >
                      <th scope="row">
                        <span className="lines__label">
                          {i + 1}. {r.line.label}
                        </span>{' '}
                        <span className="small muted lines__code">{r.line.code}</span>
                        <span className="lines__flags">
                          {mine.map((f) => (
                            <button
                              key={f.id}
                              type="button"
                              className="j-badge lines__flag"
                              data-tone={state.decisions[f.id] ? 'person' : KINDS[f.kind].tone}
                              aria-describedby={`go-${f.id}`}
                              onClick={() => go(f)}
                            >
                              <Icon
                                name={state.decisions[f.id] ? 'check' : KINDS[f.kind].icon}
                                size="s"
                              />
                              {state.decisions[f.id] ? 'Decided' : KINDS[f.kind].word}
                              <span id={`go-${f.id}`} hidden>
                                Goes to this flag
                              </span>
                            </button>
                          ))}
                        </span>
                      </th>
                      <td className="num">
                        {r.units !== r.line.units && (
                          <>
                            <s>
                              <span className="vh">Billed </span>
                              {r.line.units}
                            </s>{' '}
                          </>
                        )}
                        <span>{r.removed ? <span className="small">Removed</span> : r.units}</span>
                      </td>
                      <td className="num">
                        {r.changed && (
                          <>
                            <s>
                              <span className="vh">Billed </span>
                              {money(r.line.units * r.line.cents)}
                            </s>
                            <br />
                          </>
                        )}
                        {money(r.cents)}
                      </td>
                      <td>
                        <Button
                          variant="quiet"
                          className="j-btn--icon"
                          aria-label={`Flag line ${i + 1} yourself`}
                          tip="The AI missed something? Flag this line yourself"
                          onClick={() => setDialog({ kind: 'own', line: r.line.id })}
                        >
                          <Icon name="flag" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <section className="stack" aria-labelledby="flags-h">
            <h2 id="flags-h">What to look at</h2>
            {flags.length === 0 ? (
              <div className="j-card">
                <StateMessage
                  icon="supported"
                  tone="supported"
                  title="The AI found nothing to flag"
                >
                  It can miss things. Read the record, and flag a line yourself if something looks
                  wrong.
                </StateMessage>
                {!wide && recordView}
              </div>
            ) : (
              <ol className="stack">
                {flags.map((f, i) => (
                  <FlagCard
                    key={f.id}
                    n={i + 1}
                    flag={f}
                    claim={claim}
                    decision={state.decisions[f.id]}
                    locked={false}
                    active={f.id === at}
                    wide={wide}
                    moves={{ ...moves, decide: decideOn }}
                    onFocus={() => focusFlag(f)}
                    onOpen={(d) => {
                      focusFlag(f);
                      if (d) setDoc(d);
                      if (!wide) setSheet(true);
                    }}
                    onChange={() => {
                      focusFlag(f);
                      setDialog({ kind: 'change', flag: f });
                    }}
                    onDismiss={() => {
                      focusFlag(f);
                      setDialog({ kind: 'dismiss', flag: f });
                    }}
                  />
                ))}
              </ol>
            )}
          </section>
          <History state={state} claim={claim} />
        </div>
        {wide && (
          <aside className="bench__record" aria-label="The record">
            <h2>The record</h2>
            {recordView}
          </aside>
        )}
      </div>

      <div
        className="verdict"
        data-keep
        tabIndex={-1}
        role="group"
        aria-label="Where this review stands"
      >
        {flags.length > 0 && (
          <Progress
            done={flags.length - open.length}
            total={flags.length}
            noun={flags.length === 1 ? 'flag decided' : 'flags decided'}
          />
        )}
        <p className="verdict__sum">
          <span className="small muted">Billed {money(billed(claim))}</span>
          <strong className="num" key={payable(state, claim)}>
            To pay {money(payable(state, claim))}
          </strong>
        </p>
        <Button
          variant="primary"
          icon={
            outcome === 'Ask the provider'
              ? 'send'
              : outcome === 'Send for a second review'
                ? 'team'
                : 'check'
          }
          blocked={
            !outcome &&
            `Decide on ${open.length === 1 ? 'the last flag' : `all ${open.length} flags`} first`
          }
          tip="Records the outcome and locks this claim"
          onClick={moves.finish}
        >
          {outcome ?? 'Finish review'}
        </Button>
      </div>

      {!wide && (
        <Dialog open={sheet} title="The record" icon="record" onClose={() => setSheet(false)}>
          {recordView}
        </Dialog>
      )}
      {dialog?.kind === 'change' && (
        <FixDialog
          title={dialog.flag.suggest ? 'Choose something else' : 'Choose what happens'}
          intro={dialog.flag.title}
          units={claim.lines.find((l) => l.id === dialog.flag.lineId)?.units ?? 1}
          options={['keep', 'units', 'ask', 'remove']}
          onClose={() => setDialog(null)}
          onSave={(fix, reason) => {
            decideOn(dialog.flag, { by: 'change', fix, reason });
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'dismiss' && (
        <DismissDialog
          flag={dialog.flag}
          onClose={() => setDialog(null)}
          onSave={(reason) => {
            decideOn(dialog.flag, { by: 'dismiss', reason });
            setDialog(null);
          }}
        />
      )}
      {dialog?.kind === 'own' && (
        <FixDialog
          title="Flag this line yourself"
          intro={claim.lines.find((l) => l.id === dialog.line)?.label ?? ''}
          units={claim.lines.find((l) => l.id === dialog.line)?.units ?? 1}
          options={['units', 'ask', 'remove']}
          onClose={() => setDialog(null)}
          onSave={(fix, reason) => {
            moves.addOwn(dialog.line, fix, reason);
            setDialog(null);
          }}
        />
      )}
      <Dialog
        open={help}
        title="Work from the keyboard"
        icon="keyboard"
        onClose={() => setHelp(false)}
      >
        <dl className="keys">
          {KEYS.map(([k, what]) => (
            <div key={k}>
              <dt>
                <kbd>{k}</kbd>
              </dt>
              <dd>{what}</dd>
            </div>
          ))}
        </dl>
        <label className="j-choice">
          <input type="checkbox" checked={keys} onChange={(e) => setKeys(e.target.checked)} />
          <span>
            Use single-letter keys
            <span className="small muted">
              <br />
              Turn this off if you speak to your computer or use other shortcuts.
            </span>
          </span>
        </label>
      </Dialog>
    </div>
  );
}

function History({ state, claim, open }: { state: State; claim: Claim; open?: boolean }) {
  const items = state.log.filter((l) => l.claim === claim.id);
  if (items.length === 0) return null;
  return (
    <More icon="history" title={`History (${items.length})`} open={open ?? false}>
      <Trail
        entries={items.map((l) => ({
          id: String(l.id),
          time: clock(l.minute),
          by: 'person',
          who: 'You',
          text: l.text,
        }))}
      />
    </More>
  );
}
