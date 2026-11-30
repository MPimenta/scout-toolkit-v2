## Why

The Kit will be shown at the World Scout Education Congress (starting 1 December 2026), where most of the audience reads English or French, not Portuguese. Today only part of the interface can be English: the switcher exists (`english-locale`, archived 2026-09-06) but it is off in MVP mode, it offers two languages, it looks like an afterthought in the header, and about 25 components and pages still carry hard-coded Portuguese. A visitor who switches language meets a mixed screen.

This change makes the **interface** fully multilingual: every label, button, message and page title in Portuguese, English and French, in the locale files, with a switcher that is quick to find and pleasant to use. The catalogue itself (activities, objectives, *desafios*) stays in Portuguese for now. Translating it is a separate, larger piece of work that needs its own review of the content first.

## What Changes

- **All static text lives in the locale files.** Audit every screen for hard-coded Portuguese (about 25 components and pages: program builder and schedule, Orgo event dialog and participants picker, activity detail and editor, ratings, replies, suggestions, admin pages, offline and auth error pages), and move it into `src/messages/pt.json` and `en.json`, keeping today's Portuguese wording.
- **French added.** A third catalogue, `src/messages/fr.json`, with the same keys. The three files stay key-for-key identical, enforced by a test. English and French are drafted from the Portuguese with a short committed glossary of Scout terms, then read by a person before they ship.
- **A better language selector.** The two side-by-side "PT | EN" buttons become one compact control: a globe icon with the current language code that opens a small menu listing each language by its own name (Português, English, Français), with the current one marked. It works from the keyboard and on a phone, shows on every page a guest can reach (including sign-in), and sits in the mobile menu too. The choice is still a cookie, with no URL prefix.
- **The whole page follows the language.** `<html lang>`, dates, numbers and durations the app formats, and the labels in Excel and PDF exports use the active language. French text is checked at phone width, because it is longer.
- **Showcase setting.** The `english-locale` flag stays the switch for all non-default languages and is turned on for the Azure Preview. Default for everyone else stays Portuguese, with no browser-language detection.
- **Unchanged on purpose.** Catalogue text (activities, objectives, *desafios*, taxonomies) and everything leaders write (program names, notes, ratings, replies, suggestions) show as authored. No database change.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `locale`: from two languages to three; the header control becomes a language menu; every screen has chrome in the active language; export labels, dates and numbers follow it; message catalogues must stay identical in keys.

## Impact

- **Code:** about 25 components and pages touched to use the translation hooks; `src/lib/locale/catalog.ts` (add `fr`), `LocaleProvider`, `LocaleSwitcher` and its place in `Header.tsx`; the export labels; date and number formatting helpers.
- **Messages:** `pt.json` grows by the keys moved out of components; `en.json` and the new `fr.json` match it. The Portuguese copy is not rewritten.
- **Docs:** `docs/translation-glossary.md` (interface terms, approved by the user), `docs/deployment.md` (flag on the Preview), `docs/architecture.md` and `CLAUDE.md` (three languages, catalogue still Portuguese).
- **Tests:** unit (key parity across three catalogues, formatters, locale resolution), component (selector), Playwright (walk in English and French with a stop-list of Portuguese words, switcher by keyboard, phone-width layout in French).
- **No database, no migration, no external API, no cost.** The translations are drafted in this repository's own workflow and reviewed by a person.
- **Out of scope (moved to the later change `catalogue-translations`):** translating catalogue content (activities, taxonomies, *desafios*, objectives), the translation tables and batch script, admin review screens, translated search and filter labels, and translated exports of catalogue text. Also out of scope: languages beyond these three, URL-prefixed locales, automatic language detection, translating user-generated content or the Orgo event text.
- **Open decisions:** who reads the French (and English) copy before the Congress; glossary approval.
