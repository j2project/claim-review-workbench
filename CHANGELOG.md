# Changelog

Notable changes to Claim Review. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [1.2.1] - 2027-01-01

### Changed

- The shared parts are version 1.3.0 of the library. Closing a message with the keyboard puts focus back on the control you came from, a tooltip keeps clear of the control in use where there’s room, and tabs wrap on a phone.

### Fixed

- No words on the card said that a flag was an AI draft that nobody had checked. The card now says “AI draft, not checked yet” until a person decides.

## [1.2.0] - 2026-12-30

### Added

- A contributing guide, a security policy and a pull request template.

### Changed

- “Change the units” accepts a number from 1 up to one less than was billed. On a line with one unit it isn’t offered, because “Pay as billed” and “Remove this line” cover it.
- The shared parts are version 1.2.0 of the library. A double-click on Undo takes back one change, a message that needs an answer stays, and the second half of a double-click presses nothing new.
- Prettier formats every file, the lint rules use type information, and GitHub measures how much of the rules the unit tests run.

### Fixed

- Holding down A agreed with one flag after the other.
- More units than were billed could be approved, and so could the same number as a “change”.
- When two flags on one line asked a question, only the first was kept. A line that was removed still showed its question.
- The message after turning a flag down said “paid as billed” even when another flag had changed the line.
- If a screen breaks, a message and a button appear instead of an empty page.

## [1.1.0] - 2026-12-28

### Added

- An opening band in amber, with a drawing of a claim and its marked line on wide screens.
- Colors for the band in light, dark and high contrast mode.

## [1.0.0] - 2026-12-27

The first release.

### Added

- A list of claims with what the AI noticed on each one.
- Flags linked both to the billed line and to the passage in the record.
- Three ways to decide, each with a reason when you disagree.
- Flags you can add yourself when the AI misses something.
- Totals that update with each decision, and an outcome that follows from them.
- Keyboard control, history, undo, and a recap when a claim is finished.
- Light and dark themes. Light is the default.

### Known limits

- The flags are written in advance. No AI model is running.
- The claims, codes and prices are invented, and they follow no real plan’s rules.
- Claim reviewers haven’t tested it, so the claim that it’s faster or safer is still a hope.
- Automated accessibility checks pass, but nobody has gone through it with a screen reader yet.
