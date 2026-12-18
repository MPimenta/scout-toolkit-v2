# Safety and safeguarding

The Kit's users plan activities for children from 6 years old. Activity content and the data the app keeps must be safe.

## What the AEP asks of activities

Sources: AEP *Política de Proteção de Crianças e Jovens* (v1.0, 2017), *Código de Conduta* (v1.1, 2017), PPJ regulation. The quoted rules the activity reviewer uses are in `src/lib/review/knowledge/safeguarding.ts`, each with its source.

- **Supervision**: the division's adult ratio, and at least 2 adults at activities. No adult alone with one young person out of sight of others.
- **Autonomy**: activities young people do on their own (Patrulha, project) need a prior risk analysis. The leader stays responsible for safety.
- **Physical contact**: only when needed, with care, and with a no-touch alternative and the option to step out.
- **No humiliation**: no physical punishment, no forfeits (*prendas*), no public shaming, no elimination that leaves a child exposed, no bullying.
- **Privacy and body**: changing, washing, sleeping and toilets get clear rules. Adults sleep apart from young people.
- **Images and phones**: photos and videos only with consent and without invading privacy.
- **Emotions**: reflection and trust activities can lead a young person to share something serious. Have an adult ready and close the activity with care.
- **No alcohol, tobacco or drugs** at activities.

A good risk entry names the concrete situation that could hurt a child; a good mitigation says who does what, when, and by which rule.

At world level, WOSM is rewriting its Safe from Harm policy. Draft 1 (October 2026) is under consultation until 11 January 2027: call it provisional if you cite it.

## Rules for this repo

- **No real cases.** Never put a real safeguarding situation, report or concern in code, data, tests, issues or commits. If one comes up, the person goes to the AEP's own channels.
- **No personal data of young people.** The Kit stores leaders' sign-in data only. Test data and fixtures use made-up names and units (`Agrupamento 123` in Orgo mocks is a fixture; use `Grupo 123` in new ones).
- **The reviewer only proposes.** The assisted activity reviewer suggests changes to objectives, *desafios* and risks; an admin decides (spec `activity-review-agent`). It sends activity text only to the model API, never user data (`docs/security.md`).
- **Activity text is reviewed content.** Do not generate or rewrite catalogue activities in bulk without the admin review path.
- **Secrets** (`ORGO_CLIENT_SECRET`, `ORGO_API_TOKEN`, model keys) stay in environment variables and Key Vault. Never read or print `.env.local`.
- Usage statistics are pseudonymous, kept 13 months, with an opt-out (`docs/security.md`, `/privacy`). Do not add tracking that identifies a person.
