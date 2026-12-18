## 1. Audit and move the static text

- [x] 1.1 List every hard-coded user-visible text in `src/components` and `src/app` (components, pages, `offline`, `auth/error`, admin pages, UI primitives), in **any language** (Portuguese or English) and with or without accents: JSX text, `placeholder`, `aria-label`, `title`, `alt`, screen-reader text, toasts, `prompt` and `confirm` dialogs, and page `<title>` metadata. Classify each as chrome, comment or data, and save the list in this change folder; verify the list covers every file that a grep for accented literals and a second pass for unaccented and English text report
- [x] 1.2 List the API error messages that reach a screen unchanged and record, per message, whether the client can show a translated one or it stays Portuguese as a documented exception; verify the list is in the change folder
- [x] 1.3 Move the demo-path text (catalogue, activity detail, program builder and schedule, export, Orgo event dialog and participants picker, sign-in, about, privacy, offline and auth error pages, page titles, dialog and sheet close labels) into `pt.json` and `en.json`, keeping the Portuguese wording character for character; where the source text is English or missing in Portuguese, propose Portuguese copy and note it in the audit; verify the existing Portuguese unit and Playwright suites still pass
- [x] 1.4 Move every remaining hard-coded text (admin pages, activity editor, suggestions, error boundary and the rest of the audit list, Portuguese or English) the same way; verify both greps from 1.1 report only the documented comments, data and exceptions
- [x] 1.5 Show a translated message when a hook or mutation error reaches a toast or a page (the English technical messages from `src/hooks/**`: map them to catalogue keys, keep the technical text in the log), and let the client translate an API error whose message is the default for its `error.code`; the specific Portuguese server messages stay as documented exceptions; verify unit tests per language and that a Portuguese failure still shows the same text

## 2. Third language and formatting

- [x] 2.1 Add `fr` to `src/lib/locale/catalog.ts` with one list of locales (code, native name, `lang` tag), resolve unknown cookie values to Portuguese, and keep the flag-off rule; verify unit tests for `pt`, `en`, `fr`, an unknown value, no cookie, and flag on and off
- [x] 2.2 Locale-aware formatters for dates, numbers and durations (`pt-PT`, `en-GB`, `fr-FR`), with unit words in the message files, and use them where the app formats these today; verify unit tests per language and that Portuguese output is unchanged
- [x] 2.3 Set `<html lang>` from the active locale in the layout and in `LocaleProvider`; verify the existing layout test and a new case for `fr`
- [x] 2.4 Unit test that `pt.json`, `en.json` and `fr.json` have identical keys, no empty values, and identical values only in a documented list; verify it passes and fails when a key is removed from one file

## 3. Glossary and catalogues

- [x] 3.1 Draft `docs/translation-glossary.md` (divisions and sections, Scout method terms, *agrupamento*, *chefe*, programme, activity, *desafio*, risk levels, formats) from `docs/brand-handoff.md` and the current messages; get the user's approval; verify the file is committed with the approval noted (approved 2026-11-26: "update the glossary and continue", after checking against WOSM, UK, SGDF, EEDF and Belgian sources; French names still go through the 3.5 read-through)
- [x] 3.2 Glossary check as a unit test over the three catalogues for the terms the glossary covers; verify one passing and one failing example
- [x] 3.3 Review the whole English catalogue for wording, tone and consistency with the glossary, and fix it; verify the user has the changed keys listed for approval
- [x] 3.4 Draft `src/messages/fr.json` for all keys against the glossary; verify the parity test from 2.4 passes
- [ ] 3.5 Read-through of the English and French copy by a person who knows each language; verify their corrections are applied and noted in the change folder

## 4. Language selector

- [x] 4.1 Replace `LocaleSwitcher` with the language menu from design D5 (globe icon and code trigger, radio items in native names with `lang` attributes, check mark, keyboard and screen-reader behaviour, at least 44 px target); verify component tests for rendering, choosing a language, current language marked, and keyboard operation
- [x] 4.2 Place it in the header on desktop and phone, in the mobile menu, and on pages with no header menu (sign-in, error pages), and add the `locale.*` messages in all three languages; verify a Playwright test switches language from each place and keeps the choice after a reload
- [x] 4.3 Update the flag description in `src/lib/features.ts` ("non-default languages"); verify the feature-flag tests and `feature-routes-coverage` stay green

## 5. Walk and layout checks

- [x] 5.1 Playwright walk in English and in French (catalogue, activity, program builder, export, Orgo event dialog, sign-in, about, privacy, admin) with a stop-list of Portuguese words and the documented exceptions; verify it passes and fails when a Portuguese label is reintroduced
- [x] 5.2 Export labels (Excel column titles and sheet names, PDF headings and labels) follow the active language while catalogue and user text stay as stored; verify export tests for the three languages
- [x] 5.3 Layout check in French at 360 px and 768 px on the main screens, the selector and the dialogs; verify no overflow or cut-off buttons and fix with wrapping or shorter text

## 6. Showcase and wrap-up

- [x] 6.1 Turn `english-locale` on for the Preview (`FEATURES`) in the deployment settings and `docs/deployment.md`; verify the selector shows there and not in the MVP default
- [ ] 6.2 Demo run in all three languages on the Preview on a phone and a laptop; verify no console errors and no Portuguese chrome in English or French
- [x] 6.3 Update `CLAUDE.md` (three interface languages; catalogue and user content still as authored), `docs/architecture.md` and the `locale` spec via sync; verify `openspec validate multilingual-interface --strict` passes
- [x] 6.4 `npm run typecheck`, `npm run lint`, `npm run test:run`, `npm run test:e2e`; verify all pass
