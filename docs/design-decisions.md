# Design decisions: Claim Review

Each row gives the choice, what was turned down, and what the choice gives up.

| # | Decision | Turned down | Why | What it gives up |
|---|---|---|---|---|
| 1 | One person can’t turn down a whole claim | A “deny” button behind a warning | A denial can affect someone’s care. An early version let a reviewer remove the only line, which was a denial under another name, and a safety review caught it | A second person’s time |
| 2 | No answer is pushed when a flag has no evidence | One main button on every flag | The loudest button is the one tired people press | One flag looks different from the others |
| 3 | The outcome follows from the decisions | A menu where the reviewer picks it | The outcome and the lines can’t contradict each other | No shortcut for a claim that’s obviously fine |
| 4 | “I can’t tell” is a kind of flag | A low confidence score | A person can act on a sentence. Few people know what to do with 0.42 | It has to be written well |
| 5 | Reasons are asked for only when the reviewer disagrees | A reason every time | Constant questions teach people to type anything | Agreement is recorded without a why |
| 6 | The record stays beside the flags on a laptop and opens as a sheet on a phone | A link to a separate page | Checking has to be easier than guessing | Less room for long documents |
| 7 | Undo stays on screen until it’s closed | Undo that fades after a few seconds | People notice mistakes late | Something stays at the bottom of the screen |
| 8 | The introduction says that one flag is wrong | Letting people find out | It’s a demonstration, and a warned reader looks harder | It says less about how unwarned reviewers behave |
| 9 | The opening band is amber, like a flag | A color that isn’t used anywhere else | Amber means “look closer” in this system, and that is the reviewer’s job | Amber is no longer only on flags, so every flag needs its word and its drawing |
| 10 | The units can only go down | Any number | Paying more than was billed isn’t a correction a reviewer should make alone. An early version allowed it | Someone who finds too few units billed has to ask the provider |
| 11 | A held key moves, and never decides | The same repeat for every key | A tired hand rests on a key, and the next flag has the same letter for yes | Someone who agrees with every flag has to press once for each |
| 12 | An open flag says “AI draft, not checked yet” | A dashed border alone | A border can’t be heard, and not everyone who sees it knows what it means | One more line on every open flag |
