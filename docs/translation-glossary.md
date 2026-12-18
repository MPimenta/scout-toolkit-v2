# Translation glossary (interface)

**Status: APPROVED DEFAULTS** (change `multilingual-interface`, task 3.1). Checked against WOSM's GPS handbook (age sections), The Scouts (UK), SGDF, EEDF and Les Scouts (Belgium). The French section names are the closest equivalents, not official translations; a French-speaking Scout should still read the French catalogue (task 3.5). The English and French catalogues (`src/messages/en.json`, `fr.json`) follow this list, and a unit test checks them against it.

Rules for the interface copy:

- Product name: **Kit de Atividades** in Portuguese, **Activity Kit** in English, **Kit d’activités** in French ("the Activity Kit", "le Kit d’activités" in running text). **eAEP**, **Orgo**, **GitHub**: never translated. The installable-app manifest, the eAEP event text and the PDF sent to eAEP stay Portuguese.
- The association is *Escoteiros de Portugal* / *Associação dos Escoteiros de Portugal* (AEP): the name stays Portuguese in every language; a short English or French description may follow where it helps.
- Address the reader directly and plainly (volunteer leaders, not specialists). English: "you". French: "vous" in forms and instructions, no "tu".
- Activity text, objectives, *desafios* and anything users wrote stay as stored (Portuguese) in every language.
- Keep numbers, ages and units as they are (`6-10`, `min`).
- English is British (`programme`, `organisation`, `colour`), matching the `en-GB` date format.

## Divisions and sections

| Portuguese (app value) | Ages | English | French | Note |
|---|---|---|---|---|
| Alcateia / Lobitos (`cub_scouts`) | 6–10 | Cub Scouts | Louveteaux | Same name at SGDF (8–11), EEDF (8–11) and Les Scouts (8–12) |
| Tribo de Escoteiros / Escoteiros (`scouts`) | 10–14 | Scouts | Éclaireurs | EEDF 11–15, Les Scouts 12–16 (SGDF says "Scouts-Guides") |
| Tribo de Exploradores / Exploradores (`adventurers`) | 14–17 | Venturers | Pionniers | WOSM names this fourth section "Venturers". Not "Explorers": in the UK that means 14–18. SGDF "Pionniers-Caravelles" is 14–17 |
| Clã / Caminheiros (`rovers`) | 17–21 | Rovers | Compagnons | SGDF "Compagnons" is 17–21. "Routiers" is the older name |
| Chefia / Dirigentes (`leaders`) | 21+ | Leaders | Responsables | Adult volunteers; "responsables" is gender-neutral and used in SGDF and EEDF material |

The enum values (`cub_scouts`, `adventurers`, …) are internal codes and never shown.

## Scout words used in the interface

| Portuguese | English | French |
|---|---|---|
| Atividade | Activity | Activité |
| Programa | Programme | Programme |
| Dirigente / Chefe | Leader | Responsable |
| Grupo (the AEP's local unit; never *Agrupamento*, which is the CNE's word) | Scout Group | Groupe |
| Método Escotista (never *Escutista*) | Scout Method | Méthode scoute |
| Matriz de Progresso (Pessoal) | Personal Progress Matrix | Matrice de progression (personnelle) |
| Objetivo educativo | Educational objective | Objectif éducatif |
| Área de desenvolvimento (PPJ term; short label "Área") | Development area | Domaine de développement |
| Desafio | Challenge | Défi |
| Formato / Foco | Format / Focus | Format / Axe principal |
| Foco secundário | Secondary focus | Axe secondaire |
| ODS (Objetivos de Desenvolvimento Sustentável) | SDGs (Sustainable Development Goals) | ODD (Objectifs de développement durable) |
| Risco físico / psicológico | Physical / psychological risk | Risque physique / psychologique |
| Nível de esforço | Effort level | Niveau d'effort |
| Tamanho do grupo | Group size | Taille du groupe |
| Interior / Exterior | Indoors / Outdoors | Intérieur / Extérieur |
| Avaliação | Review (rating and comment) | Avis |
| Sugestão | Suggestion | Suggestion |
| Proposta | Proposal | Proposition |
| Bloco personalizado | Custom block | Bloc personnalisé |
| Criar evento no eAEP | Create event in eAEP | Créer un événement dans eAEP |
| Utilizador / Associado | User / Member | Utilisateur / Membre |
| Entrar / Sair | Sign in / Sign out | Se connecter / Se déconnecter (the short header button says "Connexion" to fit a 360 px phone) |

## Style decisions

1. **British English**, so `programme`, `organisation`.
2. **"Programme"**, never "program", in every English string.
3. **Divisions** are translated in labels and running text (Cub Scouts, Louveteaux, …); *Alcateia* and *Tribo de …* stay Portuguese where the structure's own name is meant (for example data coming from Orgo).
4. **French reader:** someone from the French-speaking Scout community confirms the French catalogue (task 3.5); until then the section names above are provisional.
