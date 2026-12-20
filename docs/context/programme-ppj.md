# The youth programme (PPJ) and how the Kit uses it

**PPJ** is the AEP's youth programme, set out in the *Regulamento do Programa para Jovens* (v1.2, December 2024). The Kit links every activity to it, so a leader can see what an activity helps young people learn.

## Pieces of the programme

| PPJ piece | What it is | In the Kit |
|---|---|---|
| **Proposta Educativa** | The AEP's educational intent | Background only |
| **Áreas de Desenvolvimento** | Six areas: Física, Afetiva, do Carácter, Espiritual, Intelectual, Social | `MATRIX_AREAS` (codes F, A, C, E, I, S) in `drizzle/seeds/data/progress-matrix-structure.ts` |
| **Caminhos Educativos** | Paths inside each area (20 in total) | `MATRIX_PATHS` |
| **Objetivos Educativos Gerais** | What a young person should be able to do by the end of the path (codes like `1F`, `3S`) | Educational objectives |
| **Objetivos Educativos Específicos** | The general objectives adapted to each division | Objectives per division (`activity_educational_goals` carries the division) |
| **Desafios** | Concrete challenges a young person completes, grouped in the *Tronco Comum* by 7 types | `challenges`, with short titles and integration divisions (spec `desafio-integration`) |
| **Etapas** | Stages of personal progress: 9 *desafios* per stage, 13 for the 12th, with at least one of each type | Not modelled yet |
| **Matriz de Progresso Pessoal** | The table that links areas, objectives and *desafios* (v1.1 is the version the Kit loads) | `drizzle/seeds/data/progress-matrix.json`, spec `progress-matrix` |

The seven *desafio* types in the Kit: Estilo de Vida Ativo e Saudável, Vida ao Ar Livre, Comunidade e Cidadania, Valores e Atitudes, Vivência Escotista, Técnicas Úteis, Criatividade. The regulation's text names one type *Competências Pessoais* ("técnicas úteis e competências pessoais") **(confirm which name the AEP uses now)**.

Some *desafios* are mandatory to finish the first stage in a division (*integração*). The Kit marks them.

An activity links to a *desafio* when it genuinely helps towards it. Each link carries a match type (completes it, counts as one session, covers one part, or only shares objectives) and a note explaining the connection; see decision 18 in [`decisions.md`](decisions.md).

## Personal progress

Use **progresso pessoal**, never *progressão pessoal*. A young person can complete any *desafio* in any division, and what they complete moves with them to the next division.

## Other activity facets (product, not PPJ)

- **Formats** (8) and **focuses** (10): spec `activity-format-focus`. They describe the kind of activity and what it trains, and they come from the curated reference sheet, not from the PPJ.
- **ODS** (UN Sustainable Development Goals): 17, with the official icons in `public/sdg-icons/`.
- **Risks**: physical and psychological risk, five levels, with mitigation (see [`safety-and-safeguarding.md`](safety-and-safeguarding.md)).

## Rules for agents

- Do not invent objectives, *desafios*, codes or area names. They come from the regulation and the matrix, through the reference data.
- If the matrix or the regulation changes, the data changes through the reference loaders and a reviewed PR, never by hand in a hosted database.
