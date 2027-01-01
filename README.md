<img src="public/favicon.svg" width="56" alt="">

# Claim Review

[![Check and publish](https://github.com/j2project/claim-review-workbench/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/j2project/claim-review-workbench/actions/workflows/check.yml)

AI points at the lines of a medical claim worth a second look. A person reads the record and decides.

**[Try it](https://j2project.github.io/claim-review-workbench/)** · [Technical specification](docs/technical-specification.md) · [Design decisions](docs/design-decisions.md) · [Release notes](docs/releases/1.2.1.md)

![Five claims, each with a word and a drawing for what the AI noticed](docs/images/claims.png)

> Demonstration with made-up data. Not for clinical use.

## The problem

A claim reviewer has a bill on one screen and forty pages of notes on another. AI can find the line that doesn’t add up in seconds. The harder question is what the reviewer does next, because a confident wrong answer is easy to approve at four in the afternoon.

## What I designed

Each flag sits beside the sentence that caused it, so checking takes one look. The reviewer agrees, chooses something else, or turns the flag down with a reason. The total updates as they go, and every decision is written into the claim’s history. Undo takes the last step out again, along with its line in the history.

Two of the flags are there to test you. In one the AI is wrong, because the note describes the treatment in different words. In the other it can’t tell, and says so. When the AI has no evidence to show, the screen doesn’t push any answer: all the choices look the same.

One person can’t turn down a whole claim here. If every line is removed, the claim goes to a second reviewer. Removing a single line still means not paying for something, so a person has to do it, and the provider sees the reason and can appeal.

![Flags beside the medical record, with one decided and one still open](docs/images/two-flags-one-decided.png)

## See it in two minutes

1. Open **Northside Physical Therapy**. The first flag is right. Read the note before you decide on the second.
2. Open **Fairview Imaging**, where the AI says it can’t tell.
3. Inside a claim, press **?** and try it without a mouse.
4. Finish a claim, then choose **Undo**.

## What this shows

| Skill | Where to look |
|---|---|
| Designing against blind agreement | One flag is wrong on purpose, and no choice is pushed when the evidence is missing |
| Dense work that stays calm | Bill, flags, record and running total on one screen, and a sheet for the record on a phone |
| Speed for people who do this all day | Single-letter keys, which can be turned off for people who use speech input |
| Rules that hold | No finish while a flag is open, and no way for one person to turn down a whole claim. See `test/domain.test.ts` |

## Run it

You need Node 22 or newer. There’s no account to create and no key to add.

```console
npm ci
npm run dev
```

`npm run check` runs everything: formatting, types, lint, unit tests, the build and the browser tests. The browser tests look for WCAG 2.2 AA problems in light and dark, and they check the layout at five widths from 320 to 1440 px. They use the Chrome on your computer.

## Limits

- The flags are written in advance. No AI model is running.
- The claims, codes and prices are invented, and they follow no real plan’s rules.
- Claim reviewers haven’t tested it, so the claim that it’s faster or safer is still a hope.
- Automated accessibility checks pass, but nobody has gone through it with a screen reader yet.

## Related work

The parts come from [Healthcare AI Components](https://github.com/j2project/healthcare-ai-components), which four prototypes share. See more at [j2pro.net/portfolio](https://j2pro.net/portfolio/).

## Credits

Designed and directed by Julian Gutierrez, built with AI coding tools, reviewed and tested. MIT license. Fonts: Inter and Space Grotesk, under the SIL Open Font License.
