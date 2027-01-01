# Technical specification: Claim Review

Version 1.2.1. A prototype on made-up data. Not for clinical use.

## 1. Purpose and scope

Show how AI can help a claim reviewer without making the decision for them.

**In scope:** the list of claims, the review of one claim, the record, decisions with reasons, history and undo.

**Out of scope:** a live AI model, real billing codes or plan rules, sign-in, storage, messages to providers, and the second review itself.

## 2. Requirements

| ID | The app must | Checked by |
|---|---|---|
| C1 | Change nothing about a payment until a person decides | Unit test |
| C2 | Refuse to finish while a flag is undecided | Unit test |
| C3 | Offer nothing to agree with when the AI can’t tell | Unit test and type |
| C4 | Ask for a reason when the reviewer disagrees | Unit and browser tests |
| C5 | Send a claim to a second reviewer if every line was removed, and never finish it as paid | Unit test across every claim |
| C6 | Let the reviewer flag what the AI missed, and remove that flag again | Unit test |
| C7 | Lock decisions once a claim is finished, and allow Undo until it’s closed | Unit and browser tests |
| C8 | Work without a mouse, and let people turn single-letter keys off | Browser test |
| C9 | On a phone, open the evidence over the claim and return focus afterwards | Browser test |
| C10 | Meet WCAG 2.2 AA in automated checks, light and dark, on a phone and a laptop, and fit 320 to 1440 px | Browser tests with axe |
| C11 | Move focus to the next open flag after a decision, or to the finish bar | Browser test |
| C12 | Never cover the finish bar with a message on a phone | Browser test |
| C13 | Decide on one flag for each press of a key, also when the key is held | Browser test |
| C14 | Accept fewer units than were billed, and never more | Unit and browser tests |
| C15 | Keep every question about a line, and none about a line that was removed | Unit test |
| C16 | Say in words that a flag is the AI’s draft until a person decides, and never say it of a person’s own flag | Browser test |

## 3. How it’s built

React 19, strict TypeScript and Vite, with plain CSS. The only packages the finished app needs are `react` and `react-dom`.

```mermaid
flowchart LR
  A[Made-up claims and flags] --> R[Rules: decide, reopen, finish]
  P[Reviewer’s decision] --> R
  R --> S[(State, with undo)]
  S --> L[Lines and total]
  S --> O[Outcome]
  S --> H[History]
```

| File | Job |
|---|---|
| `src/domain.ts` | Types and rules. No React |
| `src/claims.ts` | Five made-up claims |
| `src/Review.tsx` | One claim: lines, flags, record, decisions |
| `src/App.tsx` | The list, the routes and undo |
| `src/system/` | J2Pro components, copied from `healthcare-ai-components` |

The rules are plain functions that take a state and return a new one. They know nothing about the screen, so they can be read and tested alone.

## 4. State

A flag is undecided until the reviewer agrees, changes it or turns it down. The outcome isn’t stored while a review is open. It’s worked out from the decisions each time:

| When | Outcome |
|---|---|
| Any flag is undecided | None. The claim can’t be finished |
| Every line was removed | Send for a second review |
| Any line has a question for the provider | Ask the provider |
| Any line was removed or its units changed | Pay with changes |
| Otherwise | Pay as billed |

Money is kept in whole cents, so totals never pick up rounding errors.

## 5. Data

The claims are constants in `claims.ts`, with invented codes. The theme and the keyboard setting are saved in the browser. Nothing is sent over a network.

## 6. Accessibility

- Each flag has a word, a drawing and a color.
- A flag that nobody has checked says so in words, not only with its dashed border.
- Single-letter keys work only outside text fields and dialogs, and there is a switch to turn them off (WCAG 2.1.4).
- After a decision, focus moves to the next open flag.
- A crossed-out number is also read out as “Billed”.
- The finish button stays reachable while it’s blocked, and says why.

Still to do: a full pass with a screen reader, and a test with people who use assistive technology.

## 7. Interaction

| Moment | What happens |
|---|---|
| A new screen or panel | It glides in, in about a quarter of a second |
| A notification | It bounces in at the bottom. It leaves after six seconds, unless it offers Undo or reports a problem |
| The AI is working | Each step is named. There’s never a bare spinner |
| A job is finished | A check draws itself, then a recap says what was decided and what comes next |
| First load on a slow connection | The app’s mark appears after 0.4 seconds |
| The person asks for less motion | The content is the same, with no movement and no staged wait |

## 8. Tests

| Layer | Tool | Covers |
|---|---|---|
| Rules | Vitest | Each rule in the table above, including what must be refused |
| Whole tasks | Playwright | The main path, keyboard use, focus and page titles |
| Accessibility | Playwright with axe | Each view in light and dark, on a phone and a laptop |
| Layout | Playwright | Five widths: no sideways scroll, no clipped text, full-size targets |

GitHub runs the same checks on every push, and publishes the demo only if they pass.

## 9. What a real version would need

- A model behind the same `Flag` shape, tested against claims that reviewers have already judged. Measure what it misses as well as what it gets wrong.
- Plan rules and codes owned by people who know them.
- Sign-in, a history nobody can edit, and a privacy review.
- A study with reviewers. The first thing to measure is how often they agree with a wrong flag.
