# Proofreading notes (task 3.5)

An expert proofreading pass (British English and French, Scout vocabulary) checked all 870 keys of `en.json` and `fr.json` against `pt.json` and the glossary on 2026-11-27. 32 must/should fixes were applied: the risk reminder meaning, the product name kept as "Kit de Atividades", "membership number", "Educational objectives", quote marks, French "Planning", "Programme des jeunes" and "Importer", and similar. About 40 "nice" suggestions (such as `...` to `…`) were not applied.

## Still for a Scout who knows each language

- English "division" or "section" for age groups. The UI mixes both (`filters.age` says "Age section", the editor says "Section").
- `activityDetail.integrationMandatory` ("Obrigatório para a integração"): "Mandatory for joining" in English, "intégration" in French. A natural Scout term is needed.
- `report.kindIncident`: "Incident" means a safeguarding report in UK Scouting; the field is for app problems.
- "Desafios" is translated as "Challenges" / "Défis" in headings and kept Portuguese in the eAEP strings.
- "Grupo" in the eAEP strings: local group or Scout Group (Agrupamento)?
- French "Planning" / "Déroulé" / "Horaire" for the programme schedule; gender-neutral forms for "connecté", "Prêt".
- `exportDoc.footerGenerated` still says "Scout Activities Platform" in Portuguese (left alone: Portuguese copy is unchanged by this change).
