# Audit of hard-coded Portuguese (tasks 1.1 and 1.2)

Method: `grep -rnE "[áàâãéêíóôõúçÁÀÂÃÉÊÍÓÔÕÚÇ]"` over `src/components` and `src/app` (excluding `api`, tests), run 2026-11-26. It finds accented literals only. Portuguese words without accents ("Entrar", "Criar", "Guardar") are not found by it, so they are caught by the English and French walk (task 5.1) and by reading each file while moving it. Today the catalogues hold 533 keys in 29 namespaces (`programs`, `orgo`, `activities` and others), so most screens already use `t()`; the list below is what is left.

Classes: **chrome** (move to the message files), **comment** (leave), **data** (leave, reason given), **server** (API or `lib`, see section 2).

## 1. Components and pages

### Demo path (task 1.3)

| File | What is hard-coded | Class | Namespace for the new keys |
|---|---|---|---|
| `features/activities/ActivityDetail.tsx:201` | `aria-label="Avaliações"` | chrome | `ratings` |
| `features/activities/ActivityRating.tsx` | 18 literals: eight toast errors and the success toast, heading "Avaliações", average and count (singular/plural), comment label and placeholder, submit/sending labels, star hint, sign-in prompt, "first to rate" | chrome | `ratings` (extend; some keys exist) |
| `features/activities/AddToProgramModal.tsx` | fallback error, sign-in prompt and button, empty state, name placeholder | chrome | `activities` / `programs` |
| `features/activities/ReplyThread.tsx:150` | "Inicia sessão" | chrome | `ratings` |
| `features/activities/discussion.ts` | reaction labels "Gosto", "Triste" and others | chrome | `ratings.reactions` |
| `features/programs/ProgramBuilder.tsx` | `prompt('Título do bloco:')`, `prompt('Duração (minutos):')`, "Não especificada", "Data inválida", Orgo-not-configured title, "Início", "Duração", "Programa Público" | chrome | `programs` |
| `features/programs/ProgramCard.tsx` | "Data não definida", "Início:", "Duração:", "Público" | chrome | `programs` |
| `features/programs/ProgramScheduleRow.tsx` | "Sem título", "Esforço:", "Descrição", "Nenhuma descrição disponível.", "Materiais Necessários" | chrome | `programs` |
| `features/programs/ProgramScheduleTable.tsx` | empty-state sentence, table heads "Início", "Duração", "Ações" | chrome | `programs` |
| `features/programs/ProgramSummary.tsx` | "Duração Total", "Início:", "ODS (Objetivos de Desenvolvimento Sustentável)" | chrome | `programs` |
| `features/programs/EditProgramModal.tsx` | validation messages, success toast, description, "Hora de Início", public-program label and help, save button states | chrome | `programs` |
| `features/programs/DeleteProgramModal.tsx:52` | irreversible-action warning | chrome | `programs` |
| `features/programs/CreateOrgoEventDialog.tsx:48` | comment only; the dialog text already uses `orgo.*` | comment | none |
| `features/programs/OrgoParticipantsPicker.tsx:57` | comment only | comment | none |
| `features/programs/OrgoStepsResult.tsx:14` | symbols `✓ ! –` | data | none (not words) |
| `app/auth/error/page.tsx` | four error messages, heading, back link | chrome | `auth` |
| `app/offline/page.tsx` | page `title` metadata ("Sem ligação - Kit de Atividades"); body already uses `offline.*` | chrome (metadata) | `offline` |
| `app/programs/[id]/page.tsx`, `app/programs/[id]/edit/page.tsx` | "Programa não encontrado" and its sentence, loading texts, "Só pode editar programas que criou", edit lead | chrome | `programs`, `errors` |
| `app/programs/public/[id]/page.tsx` | not-found heading, loading, back label, sign-in prompt, copy button states | chrome | `publicPrograms` |
| `app/atividades/minhas/page.tsx:31` | "Ainda não submeteu propostas." | chrome | `activities` |
| `components/pwa/InstallEntry.tsx:9`, `ui/brand-blocks.tsx:36` | comments | comment | none |
| `ui/DivisionPill.tsx:51`, `ui/IconDisplay.tsx:34` | em dash and an emoji | data | none |
| `features/activities/filters/DurationRange.tsx:99` | `–` separator | data | none |
| `features/activities/__tests__/ActivitiesTable.test.tsx` | test data | data | none |

### Remaining chrome (task 1.4)

| File | What is hard-coded | Class | Namespace |
|---|---|---|---|
| `features/activities/ActivityEditorForm.tsx` | 24 literals: section titles, instructions template, risk-level options, errors, field labels (description, duration, effort, section, source link), upload hints, instructions help, risk titles, SDG label | chrome (the instructions template is **data** that is written into the activity as Portuguese and stays Portuguese) | `activityEditor` |
| `features/activities/SuggestEditForm.tsx` | field labels, success/failure message, heading, placeholder, button | chrome | `activities.suggest` |
| `app/admin/taxonomias/page.tsx` | tab labels, placeholders, legend, read-only badge | chrome | `admin` |
| `app/admin/sugestoes/page.tsx:37` | heading | chrome | `admin` |
| `app/admin/utilizadores/page.tsx:41` | row summary with counts ("programas", "avaliações", "atividades") | chrome | `admin` |
| `app/admin/atividades/[id]/page.tsx:21` | loading text | chrome | `common` |
| `app/admin/forbidden.tsx:6` | access message | chrome | `admin` / `errors` |
| `app/admin/reportes/page.tsx:57` | em dash separator and raw status values | data | none |
| `app/admin/utilizacao/page.tsx:65` | dash and percent | data | none |

## 2. Server-side and library strings (task 1.2)

All of `src/app/api/**` (about 55 files), `src/lib/errors/*`, `src/lib/orgo/*`, `src/lib/activities/*`, `src/lib/export/*`, `src/lib/suggestions`, `src/lib/reports`, `src/lib/auth`, and `src/types/errors.ts` contain Portuguese. Project rule: user-facing API errors are Portuguese. Findings:

- **Every API error carries a stable `error.code`** (`ErrorCode` in `src/types/errors.ts`, mapped to messages in `src/lib/errors/error-messages.ts`, around 40 codes such as `VALIDATION_ERROR`, `NOT_FOUND`, `ACTIVITY_NOT_FOUND`, `AUTHORIZATION_ERROR`). Components read `payload.error.message` in `ActivityEditorForm`, `AddToProgramModal`, `CreateOrgoEventDialog`, `EditProgramModal`, `ExportButton`, `PDFExportButton`.
  **Decision:** the client shows a catalogue message for a known `error.code` (new `apiErrors.<CODE>` keys in all three languages) and falls back to the server's Portuguese `message` for unknown codes and for field-level validation text. This leaves the server and its tests unchanged.
- **Stay Portuguese (documented exceptions, added to the stop-list exceptions in task 5.1):**
  - Zod and field-level messages from `api/**` routes (about 50 literals, for example `FIELD_MESSAGES` in the Orgo create route) when they reach a screen.
  - Orgo step results and the event description built from a program (`lib/orgo/*`): this is the text written into eAEP, out of scope by design.
  - `lib/activities/baseline-*`, `write.ts`, `instructions.ts`: import and data code, not interface.
  - `lib/design/*`: design tokens and documentation strings.
  - Media route 404 text.
- **Moves to the message files in a later task:** `lib/export/labels.ts` and `pdf-html.ts` (Excel and PDF labels) — task 5.2.
- `lib/errors/error-boundary.tsx` and the client-side parts of `error-handler.ts` (about 6 literals) are interface and move with task 1.4.

## 3. Second pass: literals without accents (added while applying 1.3)

A heuristic over JSX text and `placeholder`, `aria-label`, `title`, `label` and `alt` props found Portuguese that has no accented letter, so the first pass missed it. Files not listed in section 1 are marked **new**; counts are approximate lines to review.

`ActivityEditorForm` 17, `app/programs/[id]/edit/page` 16, `AddCustomBlockModal` 13 (**new**), `ProgramScheduleRow` 12, `AddToProgramModal` 11, `admin/taxonomias/page` 10, `EditProgramModal` 8, `ProgramScheduleTable` 7, `ProgramBuilder` 6, `SuggestEditForm` 6, `ProgramSummary` 5, `ProgramCard` 5, `app/programs/[id]/page` 5, `ProgramEntryCard` 4 (**new**), `DeleteProgramModal` 3, `programs/public/[id]/page` 3, `auth/error/page` 3, `atividades/minhas/page` 3, `admin/sugestoes/page` 3, `ReviewPost` 2 (**new**), `ReplyThread` 2, `admin/utilizadores/page` 2, `admin/forbidden` 2, `admin/atividades/page` 2 (**new**), and one each in `ui/sheet`, `ui/dialog` (screen-reader text), `layout/Header`, `ActivityDetail`, `auth/SignInPageCopy` (**new**). `app/test/page.tsx` is a test page, not shipped interface: data.

Total to move is therefore about 180 more strings than the accent grep showed. The English and French walk (task 5.1) remains the final check for anything this still misses.

## Progress log

- `ActivityRating.tsx` moved to `ratings.*` (22 keys added to `pt.json` and `en.json`; Portuguese values identical to the old literals). Typecheck passes.
- Moved to message keys (Portuguese values identical to the old literals; English added): `ProgramCard`, `ProgramSummary`, `ProgramScheduleTable`, `ProgramScheduleRow`, `ProgramBuilder`, `EditProgramModal`, `DeleteProgramModal`, `AddToProgramModal`, `ReplyThread`, `ReviewPost`, `app/programs/[id]/page`, `app/programs/[id]/edit/page`, `app/programs/public/[id]/page`, `app/atividades/minhas/page`, `app/auth/error/page`.
- **Found while moving: `AddCustomBlockModal.tsx` is written in English** ("Add Custom Block", "Block Title *", "Hours", ...) and is live in the program builder, so Portuguese users see English there today. It is the one place where "keep the Portuguese wording" has no Portuguese to keep. It needs approved Portuguese copy (proposal below) and is left for the user to confirm.
- `ProgramEntryCard.tsx` is English too but is not used by the builder (only exported from `src/index.ts` and type files): treated as dead code, not converted.
- Page `<title>` metadata is still Portuguese (`app/layout.tsx` `generateMetadata`, `app/offline/page.tsx`): to be made locale-aware from the cookie (new item under 1.3).
- Date and number formatting still hard-codes `pt-PT` in `ProgramBuilder`, `ProgramCard`, `ActivityRating`: task 2.2.
- Also moved: `AddCustomBlockModal` (Portuguese copy **proposed**, was English: "Adicionar Bloco Personalizado", "Título do Bloco *", "Descrição (opcional)", "Duração *", "Horas", "Minutos", "Local (opcional)", "Participantes (opcional)", "Adicionar Bloco"), `ExportButton`, `PDFExportButton` toasts, `ProgramCard` and `ProgramSummary` remaining headings, `ui/sheet` and `ui/dialog` close labels (the dialog's screen-reader text was the English word "Close"; it now reads "Fechar"), `app/atividades/propor`, `ActivityEditorForm` (steps, fields, risk levels, upload, errors), `SuggestEditForm`, `ReactionPicker` labels, all `app/admin/*` pages, `ErrorBoundary` fallback, `useActivity` and `usePrograms` messages (`useActivity`'s English "Activity ID is required" is now Portuguese "Falta o identificador da atividade"; its test was updated), and the page titles (`app/layout.tsx` and `app/offline/page.tsx` read the language on the server through the new `src/lib/locale/server.ts`).
- **Left as data on purpose:** `INSTRUCTIONS_TEMPLATE` in the editor (a Portuguese placeholder showing the headings that the activity text itself uses), the `alt` text "Escoteiros de Portugal" (an organisation name), `ProgramEntryCard` (unused), `app/test/page.tsx` (test page), dashes, symbols and emoji.
- **Still hard-coded, tracked as task 1.5:** English technical messages thrown by the query and mutation hooks (`Failed to create program: ...`, `Unauthorized - please sign in`, ...) when they reach a toast, and Portuguese messages built on the server (API routes, Orgo, Zod). The server messages stay Portuguese by project rule; the client shows them as received.
