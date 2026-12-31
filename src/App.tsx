import { useReducer, useState } from 'react';
import {
  Badge,
  Icon,
  IconTile,
  Shell,
  StateMessage,
  Tabs,
  useFreshPage,
  useNotify,
  usePageTitle,
  useRoute,
  useUndoable,
} from './system';
import { CLAIMS, claimById } from './claims';
import {
  EMPTY,
  addOwn,
  billed,
  decide,
  describe,
  finish,
  flagsOf,
  money,
  payable,
  removeOwn,
  reopen,
  results,
  undecided,
} from './domain';
import type { Claim, Outcome, State } from './domain';
import { KINDS, Review } from './Review';
import type { Moves } from './Review';

const DONE: Record<
  Outcome,
  { tone: 'supported' | 'check' | 'person'; icon: 'supported' | 'edit' | 'send' | 'team' }
> = {
  'Pay as billed': { tone: 'supported', icon: 'supported' },
  'Pay with changes': { tone: 'person', icon: 'edit' },
  'Ask the provider': { tone: 'check', icon: 'send' },
  'Send for a second review': { tone: 'check', icon: 'team' },
};

function ClaimRow({ claim, state }: { claim: Claim; state: State }) {
  const flags = flagsOf(state, claim);
  const done = state.finished[claim.id];
  const left = undecided(state, claim).length;
  const started = Boolean(done) || left < flags.length;
  return (
    <li>
      <a className="claim" href={`#/claim/${claim.id}`}>
        <IconTile
          icon={
            done
              ? DONE[done].icon
              : flags.length === 0
                ? 'claim'
                : KINDS[flags[0]?.kind ?? 'missing'].icon
          }
          tone={
            done
              ? DONE[done].tone
              : flags.length === 0
                ? 'plain'
                : KINDS[flags[0]?.kind ?? 'missing'].tone
          }
        />
        <span className="claim__who">
          <strong>{claim.provider}</strong>
          <span className="small muted">
            {claim.id}. Visit on {claim.visit}
          </span>
        </span>
        <span className="claim__flags">
          {done ? (
            <Badge tone={DONE[done].tone} icon={DONE[done].icon}>
              {done}
            </Badge>
          ) : flags.length === 0 ? (
            <Badge tone="plain" icon="check">
              No flags
            </Badge>
          ) : left === 0 ? (
            <Badge tone="person" icon="check">
              Ready to finish
            </Badge>
          ) : (
            flags.map((f) =>
              state.decisions[f.id] ? (
                <Badge key={f.id} tone="person" icon="check">
                  Decided
                </Badge>
              ) : (
                <Badge key={f.id} tone={KINDS[f.kind].tone} icon={KINDS[f.kind].icon}>
                  {KINDS[f.kind].word}
                </Badge>
              ),
            )
          )}
        </span>
        <span className="claim__sum">
          <strong className="num">{money(started ? payable(state, claim) : billed(claim))}</strong>
          <span className="small muted">
            {done === 'Ask the provider' || done === 'Send for a second review'
              ? 'on hold'
              : started
                ? 'to pay'
                : 'billed'}
          </span>
        </span>
        <Icon name="arrowRight" size="s" className="claim__go" />
      </a>
    </li>
  );
}

const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five'];

function Queue({ state }: { state: State }) {
  const [view, setView] = useState<'open' | 'done'>('open');
  const open = CLAIMS.filter((c) => !state.finished[c.id]);
  const done = CLAIMS.filter((c) => state.finished[c.id]);
  const list = view === 'open' ? open : done;
  usePageTitle('Claim Review', 'Claims to review', open.length);
  return (
    <div className="stack stack--l">
      <header className="intro">
        <h1>The AI points at a line. You read the record and decide.</h1>
        <p>
          {open.length === 0
            ? 'Every claim is decided.'
            : open.length === 1
              ? 'One claim is waiting.'
              : `${COUNT[open.length] ?? open.length} claims are waiting.`}{' '}
          Each flag sits beside the sentence that caused it, so you can check it in seconds. One
          flag is wrong, and one the AI couldn’t work out.
        </p>
        <div className="sheet" aria-hidden="true">
          <i />
          <i />
          <i data-marked>
            <IconTile icon="flag" tone="check" />
          </i>
          <i />
        </div>
      </header>
      <div className="stack">
        <Tabs
          label="Claims"
          idBase="queue"
          value={view}
          onChange={setView}
          items={[
            { key: 'open', label: 'To review', icon: 'inbox', count: open.length, tone: 'person' },
            { key: 'done', label: 'Finished', icon: 'supported', count: done.length },
          ]}
        />
        <div role="tabpanel" id={`queue-panel-${view}`} aria-labelledby={`queue-tab-${view}`}>
          {list.length > 0 ? (
            <ul className="claims j-enter" key={view}>
              {list.map((c) => (
                <ClaimRow key={c.id} claim={c} state={state} />
              ))}
            </ul>
          ) : view === 'open' ? (
            <div className="j-card">
              <StateMessage level={2} icon="supported" tone="supported" title="That’s all of them">
                You decided every claim. Look under Finished to see how each one ended.
              </StateMessage>
            </div>
          ) : (
            <div className="j-card">
              <StateMessage level={2} icon="inbox" title="Nothing finished yet">
                Claims move here when you finish them, with what changed and why.
              </StateMessage>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Workbench() {
  const route = useRoute();
  const { state, change, undo } = useUndoable<State>(EMPTY);
  const [opened, markOpened] = useReducer(
    (seen: ReadonlySet<string>, id: string) => new Set(seen).add(id),
    new Set<string>(),
  );
  const notify = useNotify();
  useFreshPage(route);
  const claim = route.startsWith('claim/') ? claimById(route.slice(6)) : undefined;
  if (!claim) return route === '' ? <Queue state={state} /> : <Lost />;

  const moves: Moves = {
    decide: (flag, d) => {
      const after = decide(state, claim, flag.id, d);
      if (after === state) return;
      const line = results(after, claim).find((r) => r.line.id === flag.lineId);
      const fix = d.by === 'agree' ? flag.suggest : d.by === 'change' ? d.fix : null;
      const text = fix
        ? `Decided: ${describe(fix).toLowerCase()}.`
        : line?.changed
          ? 'Flag turned down. Another flag still changes this line.'
          : line?.asked
            ? 'Flag turned down. The question about this line stays.'
            : 'Flag turned down. The line is paid as billed.';
      change((s) => decide(s, claim, flag.id, d), text);
      notify({ tone: 'person', text, undo });
    },
    reopen: (flag) => {
      const yours = flag.kind === 'yours';
      const text = yours ? 'Your flag was removed.' : 'Decision taken back.';
      change((s) => (yours ? removeOwn(s, claim, flag.id) : reopen(s, claim, flag.id)), text);
      notify({ tone: 'person', icon: 'undo', text, undo });
    },
    addOwn: (line, fix, reason) => {
      change((s) => addOwn(s, claim, line, fix, reason), 'Your flag was added.');
      notify({ tone: 'person', icon: 'flag', text: 'Your flag was added.', undo });
    },
    finish: () => {
      change((s) => finish(s, claim), 'Claim finished.');
      notify({ tone: 'supported', text: `${claim.id} is finished.`, undo });
      window.scrollTo({ top: 0 });
    },
  };
  const next = CLAIMS.find((c) => c.id !== claim.id && !state.finished[c.id]);
  return (
    <Review
      key={claim.id}
      claim={claim}
      state={state}
      moves={moves}
      next={next}
      opened={opened.has(claim.id)}
      onOpened={markOpened}
    />
  );
}

function Lost() {
  usePageTitle('Claim Review', 'Page not found');
  return (
    <div className="stack">
      <h1>That claim isn’t here</h1>
      <p>
        The link may be old. <a href="#/">See all claims</a>
      </p>
    </div>
  );
}

export function App() {
  return (
    <Shell
      name="Claim Review"
      slug="claim-review-workbench"
      purpose="A claim reviewer checks whether each billed line is backed by the medical record. The AI reads first and points at lines worth a second look. The reviewer sees the sentence behind each flag, then agrees, chooses something else, or turns it down."
      tryThis={[
        'Open Northside Physical Therapy. The second flag is wrong. Read the note and find out why.',
        'Open Fairview Imaging, where the AI says it can’t tell.',
        'Press ? inside a claim to work without a mouse.',
      ]}
      limits={[
        'The flags are written in advance. No AI model is running.',
        'The claims, codes and prices are invented and follow no real plan’s rules.',
        'It has not been tested with claim reviewers.',
      ]}
    >
      <Workbench />
    </Shell>
  );
}
