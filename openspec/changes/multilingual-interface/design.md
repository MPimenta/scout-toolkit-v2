## Context

See `proposal.md` for the motivation. What exists today, found by reading the repository:

- **Mechanism:** `src/lib/locale/catalog.ts` holds `LOCALES = ['pt', 'en']`, the cookie name (`kit-locale`) and a path lookup with `{var}` interpolation. `LocaleProvider` keeps the locale in state, writes the cookie, sets `document.documentElement.lang` and refreshes the router. `src/app/layout.tsx` reads the cookie on the server and uses Portuguese when the `english-locale` flag is off.
- **Catalogues:** `src/messages/pt.json` and `en.json` have 533 keys each, with the same key set, and 8 values identical in both on purpose (product name, "eAEP", "GitHub" and similar). 45 files use the translation hooks.
- **Switcher today:** `LocaleSwitcher.tsx` renders two buttons ("PT", "EN") in a bordered group in the header, next to the sign-in button, only when `english-locale` is on. It has no room for a third language, shows codes instead of names, and is not in the mobile menu.
- **Gap:** about 25 components and pages still contain accented Portuguese literals (program builder and schedule, Orgo event dialog and participants picker, activity detail and editor, rating, reply thread, suggestions, several admin pages, offline and auth error pages). Some are comments or data; the audit decides which.
- **Rule that stays:** catalogue and user-written content are shown as authored (`openspec/specs/locale/spec.md`, `CLAUDE.md`). This change does not touch that rule.

## Goals / Non-Goals

**Goals:**
- A visitor can use the whole interface in Portuguese, English or French without meeting another language in the labels, except the product name.
- A selector that is easy to find, readable by name, usable by keyboard and on a phone.
- Portuguese stays exactly as it is.
- Adding a fourth language later means one more catalogue file and one more entry in a list.

**Non-Goals:**
- Translating the catalogue (activities, objectives, *desafios*, taxonomies), or any database change. This is a follow-up change.
- Translating what users write, or the Orgo event text.
- URL-prefixed locales, or detecting the language from the browser.
- A translation management tool or paid translation service.

## Decisions

### D1. Keep the existing mechanism; add `fr` to it

Cookie, no URL prefix, `pt.json` / `en.json` / `fr.json`, one lookup. `LOCALES` becomes `['pt', 'en', 'fr']`, and the list of locales (code, native name, `lang` tag) lives in one place in `catalog.ts` so the selector, `<html lang>` and tests read the same list. `Messages` stays typed from `pt.json`, so a missing key in `en.json` or `fr.json` is a type error and a test failure.

*Alternative:* a library (next-intl, i18next). Rejected: the app already has a working, small mechanism used in 45 files, and a migration adds risk days before the Congress with no gain for three static catalogues.

### D2. Hard-coded text is moved by an audit, not left to a lint rule

First produce a list of every hard-coded user-visible text under `src/components` and `src/app` (Portuguese or English, with or without accents, including `aria-label`, `title`, `alt`, screen-reader text, toasts, dialogs and page titles), classified as chrome (move), comment (ignore) or data (leave, with the reason). Moving keeps the Portuguese wording character for character; where the source text is English (it happens), Portuguese copy is proposed and noted in the audit. So the existing Portuguese Playwright suite keeps passing. Key names follow the existing nesting (`feature.section.label`).

Server-side API error messages are user-facing Portuguese by project rule. The audit lists the ones that reach a screen unchanged. Where the response already carries a stable code or field the client can show a translated message from the catalogue; where it does not, the message stays Portuguese and is recorded as a documented exception rather than rewriting the error layer in this change.

### D3. Dates, numbers and durations follow the locale

A small formatter module takes the active locale and uses `Intl.DateTimeFormat` and `Intl.NumberFormat` with `pt-PT`, `en-GB` and `fr-FR`. Existing ad-hoc formatting (hard-coded `pt-PT` calls, "min" and "h" suffixes written in templates) moves onto it, with the unit words in the message files. `en-GB` is chosen over `en-US` for day-first dates, which matches both Portuguese and French readers.

### D4. French and English copy: a glossary, then a read-through

`docs/translation-glossary.md` fixes the terms that must not drift: divisions (Lobitos, Exploradores, Pioneiros, Caminheiros and the section names), Scout method words, "chefe", "agrupamento", "programa", "atividade", "desafio", risk levels, formats. The user approves it before the catalogues are drafted. English and French are drafted from the Portuguese against the glossary, in this repository's normal workflow (no external translation API, no key, no cost), then read by a person who knows the language before the Congress. A unit test compares each catalogue to the glossary for the terms it covers.

*Alternative:* a runtime translation widget or service. Rejected: the labels are fixed text, one review is enough, and a widget would also translate Portuguese catalogue content badly in front of the audience.

### D5. The language selector

One component replaces `LocaleSwitcher`:

- **Trigger:** a ghost button with a globe icon and the current code in capitals ("PT"), at least 44 px high, with an accessible name from the catalogue ("Idioma" / "Language" / "Langue").
- **Menu:** the existing dropdown component, a radio group with one item per language written in its own language (Português, English, Français), each carrying its own `lang` attribute, the active one with a check mark. Arrow keys move, Enter or Space chooses, Escape closes and returns focus to the trigger.
- **Placement:** header next to sign-in on desktop; on a phone the trigger shows the icon and code only. The same choice also appears as a labelled section at the bottom of the mobile sheet menu. The control is also on pages with no header menu (sign-in and error pages).
- **Behaviour:** choosing a language writes the cookie, updates `<html lang>` and refreshes the route, as today, and announces the change politely to screen readers.
- **Visibility:** still controlled by `english-locale`.

*Alternative:* three inline buttons ("PT EN FR"). Rejected: crowded on a phone, grows with each language, and codes alone are cryptic for visitors.

### D6. The flag keeps its name

`english-locale` stays the switch for every non-default language. Renaming would touch the flag list, middleware coverage test, deployment settings and docs for no user-visible benefit. The spec text says "non-default languages" and the flag description in `src/lib/features.ts` is updated.

### D7. Checking quality

- A unit test that `pt.json`, `en.json` and `fr.json` have identical key sets, that no value is empty, and that identical values across languages appear only in a short documented list.
- A Playwright walk in English and in French over the main flows (catalogue, activity, program builder, export, Orgo event dialog, sign-in, about, privacy, admin) that fails on text from a short stop-list of Portuguese words and accented forms, outside documented exceptions (product name, catalogue and user-written text).
- A layout check at 360 px and 768 px in French, the longest language, for truncated or overflowing buttons and menus.

## Risks / Trade-offs

- [Wrong Scout terms or awkward phrasing] → glossary approved first, a person reads both languages, French gets a native reader.
- [French is longer and breaks layouts] → phone-width check in French; fix with wrapping or shorter keys rather than shrinking text.
- [A hard-coded string is missed] → the audit lists every accented literal and a grep re-check closes the list; the English and French walks catch what a visitor would see.
- [Moving strings changes Portuguese by accident] → values copied verbatim; the existing Portuguese Playwright suite and unit tests must stay green.
- [Time before 1 December] → the work is split so the demo path (catalogue, activity, program builder, export, Orgo dialog, sign-in, about) is done and walked first; admin pages follow.
- [English or French chrome around Portuguese activities looks mixed] → accepted for now and noted in the showcase notes; the catalogue translation change closes it later.

## Migration Plan

No data migration.

1. Ship the audit fixes and the new selector with `english-locale` still off; Portuguese must be unchanged.
2. Add `fr` and the glossary-checked catalogues.
3. Turn `english-locale` on for the Azure Preview (`FEATURES`), keep it off everywhere else.
4. Rollback is turning the flag off, or reverting; no stored data depends on the new language.

## Open Questions

- Who reads the French and English copy before 1 December, and by when.
- Glossary terms to confirm with the user: English and French names for the divisions and sections, and for "agrupamento" and "chefe".
- Whether the mobile menu should list the languages inline or behind the same dropdown (design leans to inline).
