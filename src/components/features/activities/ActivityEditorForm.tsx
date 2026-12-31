'use client';

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useLocale } from '@/components/locale/LocaleProvider';
import { enumLabel } from '@/lib/locale/labels';
import { ObjectivePicker, type PickerGoal } from './ObjectivePicker';
import { AGE_GROUP_VALUES, GROUP_SIZE_VALUES, LOCATION_VALUES } from '@/lib/activities/category-values';
import { apiErrorText, type ApiErrorBody } from '@/lib/errors/client-error';

export interface ObjectiveDraft {
  goal_id: string;
  age_group: string;
  behaviour: string;
}

export interface SdgDraft {
  sdg_id: string;
  justification: string;
}

interface SdgOption {
  id: string;
  number: number;
  name: string;
}

export interface ChallengeLinkDraft {
  challenge_id: string;
  match_type: 'complete' | 'session' | 'part' | 'objectives' | null;
  note: string;
}

const CHALLENGE_MATCH_OPTIONS = [
  ['complete', 'activityDetail.challengeMatchComplete'],
  ['session', 'activityDetail.challengeMatchSession'],
  ['part', 'activityDetail.challengeMatchPart'],
  ['objectives', 'activityDetail.challengeMatchObjectives'],
] as const;

interface ChallengeOption {
  id: string;
  code: string;
  title: string;
  short_title?: string | null;
  integration_age_groups?: string[];
  age_group: string;
  type: { code: string; name: string };
}

interface SourceOption {
  id: string;
  name: string;
}

const STEPS = ['basics', 'instructions', 'safety', 'objectives', 'sdgs', 'challenges'] as const;
type Step = (typeof STEPS)[number];

const STEP_LABEL_KEYS: Record<Step, string> = {
  basics: 'activityEditor.stepBasics',
  instructions: 'activityEditor.stepInstructions',
  safety: 'activityEditor.stepSafety',
  objectives: 'activityEditor.stepObjectives',
  sdgs: 'activityEditor.stepSdgs',
  challenges: 'activityEditor.stepChallenges',
};

const EFFORT_VALUES = ['low', 'medium', 'high'] as const;

interface FieldProblem {
  step: Step;
  /** An element id, or a CSS selector for a group of checkboxes. */
  target: string;
  message: string;
}

const INSTRUCTIONS_TEMPLATE = 'Preparação\n…\n\nDesenvolvimento\n1. …\n2. …\n\nFecho e debriefing\n…';

const RISK_LEVELS = [
  { value: '', labelKey: null },
  { value: 'low', labelKey: 'activityEditor.levelLow' },
  { value: 'low_medium', labelKey: 'activityEditor.levelLowMedium' },
  { value: 'medium', labelKey: 'activityEditor.levelMedium' },
  { value: 'medium_high', labelKey: 'activityEditor.levelMediumHigh' },
  { value: 'high', labelKey: 'activityEditor.levelHigh' },
];

/** Drops the rows of divisions that are no longer selected. Returns what was kept and removed. */
export function pruneObjectives(
  rows: ObjectiveDraft[],
  ageGroups: readonly string[],
  codeFor: (goalId: string) => string
): { kept: ObjectiveDraft[]; removedCodes: string[] } {
  const kept = rows.filter((row) => ageGroups.includes(row.age_group));
  const removedCodes = [
    ...new Set(rows.filter((row) => !ageGroups.includes(row.age_group)).map((row) => codeFor(row.goal_id))),
  ];
  return { kept, removedCodes };
}

export function ActivityEditorForm({
  action,
  defaults,
  submitLabel,
  redirectTo = '/admin/atividades',
}: {
  action: string;
  redirectTo?: string;
  method?: string;
  defaults?: Partial<{
    name: string;
    description: string;
    materials: string;
    instructions: string | null;
    approximate_duration_minutes: number;
    group_sizes: string[];
    effort_level: string;
    locations: string[];
    age_groups: string[];
    format_id: string | null;
    focus_id: string | null;
    secondary_focus_id: string | null;
    duration_min_minutes: number | null;
    duration_max_minutes: number | null;
    educational_goal_ids: string[];
    objectives: ObjectiveDraft[];
    sdgs: SdgDraft[];
    challenge_ids: string[];
    challenge_links?: ChallengeLinkDraft[];
    physical_risk_level: string | null;
    physical_risk: string | null;
    physical_mitigation: string | null;
    psychological_risk_level: string | null;
    psychological_risk: string | null;
    psychological_mitigation: string | null;
    source_id: string | null;
    source_url: string | null;
    image_url: string;
  }>;
  submitLabel: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [problems, setProblems] = useState<FieldProblem[]>([]);
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [step, setStep] = useState<Step>('basics');
  const [imageUrl, setImageUrl] = useState(defaults?.image_url ?? '');
  const [uploading, setUploading] = useState(false);
  const { t } = useLocale();

  async function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const response = await fetch('/api/uploads/activity-image', { method: 'POST', body });
      const payload = (await response.json().catch(() => null)) as { url?: string; error?: ApiErrorBody } | null;
      if (!response.ok || !payload?.url) {
        // Keep the previous image on failure.
        setError(apiErrorText(payload?.error, t, 'activityEditor.errImage'));
      } else {
        setImageUrl(payload.url);
      }
    } catch {
      setError(t('activityEditor.errImage'));
    } finally {
      setUploading(false);
      input.value = '';
    }
  }
  const [groupSizes, setGroupSizes] = useState<string[]>(defaults?.group_sizes ?? ['medium']);
  const [locations, setLocations] = useState<string[]>(defaults?.locations ?? ['outside']);
  const [ageGroups, setAgeGroupsState] = useState<string[]>(defaults?.age_groups ?? ['scouts']);
  const [formatId, setFormatId] = useState(defaults?.format_id ?? '');
  const [focusId, setFocusId] = useState(defaults?.focus_id ?? '');
  const [secondaryFocusId, setSecondaryFocusId] = useState(defaults?.secondary_focus_id ?? '');
  const [formatOptions, setFormatOptions] = useState<ValueChoice[]>([]);
  const [focusOptions, setFocusOptions] = useState<ValueChoice[]>([]);
  const [objectives, setObjectives] = useState<ObjectiveDraft[]>(defaults?.objectives ?? []);
  const [goals, setGoals] = useState<PickerGoal[]>([]);
  const [removedNotice, setRemovedNotice] = useState<string | null>(null);
  const [sdgOptions, setSdgOptions] = useState<SdgOption[]>([]);
  const [sdgRows, setSdgRows] = useState<SdgDraft[]>(defaults?.sdgs ?? []);
  const [challengeOptions, setChallengeOptions] = useState<ChallengeOption[]>([]);
  const [challengeIds, setChallengeIds] = useState<string[]>(defaults?.challenge_ids ?? []);
  const [challengeLinks, setChallengeLinks] = useState<Record<string, ChallengeLinkDraft>>(() =>
    Object.fromEntries((defaults?.challenge_links ?? []).map((link) => [link.challenge_id, link]))
  );
  const linkFor = (id: string): ChallengeLinkDraft => challengeLinks[id] ?? { challenge_id: id, match_type: null, note: '' };
  const updateLink = (id: string, patch: Partial<ChallengeLinkDraft>) =>
    setChallengeLinks((links) => ({ ...links, [id]: { ...linkFor(id), ...patch } }));
  /** Desafios of the selected youth divisions only (Dirigentes have none), plus any already linked so it can be unticked. */
  const availableChallenges = challengeOptions.filter(
    (challenge) => (challenge.age_group !== 'leaders' && ageGroups.includes(challenge.age_group)) || challengeIds.includes(challenge.id)
  );
  const [sources, setSources] = useState<SourceOption[]>([]);

  useEffect(() => {
    const load = (url: string, apply: (data: Record<string, unknown>) => void) =>
      fetch(url)
        .then((response) => response.json())
        .then(apply)
        .catch(() => undefined);
    load('/api/taxonomies/activity-formats', (data) => setFormatOptions((data.activity_formats as ValueChoice[]) ?? []));
    load('/api/taxonomies/activity-focuses', (data) => setFocusOptions((data.activity_focuses as ValueChoice[]) ?? []));
    load('/api/taxonomies/educational-goals', (data) => setGoals((data.educational_goals as PickerGoal[]) ?? []));
    load('/api/taxonomies/sdgs', (data) => setSdgOptions((data.sdgs as SdgOption[]) ?? []));
    load('/api/taxonomies/challenges', (data) => setChallengeOptions((data.challenges as ChallengeOption[]) ?? []));
    load('/api/taxonomies/activity-sources', (data) => setSources((data.activity_sources as SourceOption[]) ?? []));
  }, []);

  /** Changing the divisions drops the objectives of divisions that were removed, and says which. */
  function setAgeGroups(next: string[]) {
    setAgeGroupsState(next);
    // Desafios of a division that was removed go with it (Dirigentes have none).
    setChallengeIds((ids) =>
      ids.filter((id) => {
        const challenge = challengeOptions.find((option) => option.id === id);
        return !challenge || (challenge.age_group !== 'leaders' && next.includes(challenge.age_group));
      })
    );
    const { kept, removedCodes } = pruneObjectives(
      objectives,
      next,
      (goalId) => goals.find((goal) => goal.id === goalId)?.code ?? goalId
    );
    if (removedCodes.length > 0) {
      setObjectives(kept);
      setRemovedNotice(t('activityEditor.objectivesRemoved', { codes: removedCodes.join(', ') }));
    } else {
      setRemovedNotice(null);
    }
  }

  function setDivisionGoals(division: string, ids: string[]) {
    setObjectives((current) => {
      const others = current.filter((row) => row.age_group !== division);
      const own = ids.map((goal_id) => current.find((row) => row.goal_id === goal_id && row.age_group === division) ?? { goal_id, age_group: division, behaviour: '' });
      return [...others, ...own];
    });
  }

  function setBehaviour(division: string, goalId: string, behaviour: string) {
    setObjectives((current) =>
      current.map((row) => (row.goal_id === goalId && row.age_group === division ? { ...row, behaviour } : row))
    );
  }

  function toggleSdg(id: string) {
    setSdgRows((rows) => (rows.some((row) => row.sdg_id === id) ? rows.filter((row) => row.sdg_id !== id) : [...rows, { sdg_id: id, justification: '' }]));
  }

  /** Every required field of every step, so a problem in a hidden step is found too. */
  function validate(form: FormData): FieldProblem[] {
    const list: FieldProblem[] = [];
    const text = (name: string) => String(form.get(name) ?? '').trim();
    const required = (name: string, label: string) => {
      if (!text(name)) list.push({ step: 'basics', target: name, message: t('activityEditor.requiredField', { field: label }) });
    };
    required('name', t('activityEditor.fName'));
    required('description', t('activityEditor.fDescription'));
    required('materials', t('activityEditor.fMaterials'));
    if (!(Number(text('approximate_duration_minutes')) > 0)) {
      list.push({ step: 'basics', target: 'approximate_duration_minutes', message: t('activityEditor.durationInvalid') });
    }
    if (!groupSizes.length) list.push({ step: 'basics', target: '[data-testid="field-group_sizes"] input', message: t('activityEditor.errChoose') });
    if (!locations.length) list.push({ step: 'basics', target: '[data-testid="field-locations"] input', message: t('activityEditor.errChoose') });
    if (!ageGroups.length) list.push({ step: 'basics', target: '[data-testid="field-age_groups"] input', message: t('activityEditor.errChoose') });
    if (!formatId) list.push({ step: 'basics', target: 'format_id', message: t('activityEditor.requiredField', { field: t('activityEditor.format') }) });
    if (!focusId) list.push({ step: 'basics', target: 'focus_id', message: t('activityEditor.requiredField', { field: t('activityEditor.focus') }) });
    if (secondaryFocusId && secondaryFocusId === focusId) {
      list.push({ step: 'basics', target: 'secondary_focus_id', message: t('activityEditor.secondaryDiffers') });
    }
    return list;
  }

  /** Shows the summary, opens the step of the first problem and puts the focus on its field. */
  function showProblems(found: FieldProblem[]) {
    setProblems(found);
    setError(null);
    focusProblem(found[0]!);
  }

  function focusProblem(problem: FieldProblem) {
    setStep(problem.step);
    // The step is hidden until React has rendered it.
    requestAnimationFrame(() => {
      const element = problem.target.startsWith('[')
        ? document.querySelector<HTMLElement>(problem.target)
        : document.getElementById(problem.target);
      element?.focus();
    });
  }

  /** Moving forward checks the step being left; moving back is always allowed. */
  function goTo(next: Step) {
    if (STEPS.indexOf(next) > STEPS.indexOf(step) && formRef.current) {
      const found = validate(new FormData(formRef.current)).filter((problem) => problem.step === step);
      if (found.length > 0) {
        showProblems(found);
        return;
      }
    }
    setProblems([]);
    setStep(next);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    const found = validate(new FormData(event.currentTarget));
    if (found.length > 0) {
      showProblems(found);
      setBusy(false);
      return;
    }
    setProblems([]);
    const form = new FormData(event.currentTarget);
    const body: Record<string, unknown> = Object.fromEntries(form.entries());
    body.approximate_duration_minutes = Number(body.approximate_duration_minutes);
    body.group_sizes = groupSizes;
    body.locations = locations;
    body.age_groups = ageGroups;
    body.format_id = formatId;
    body.focus_id = focusId;
    body.secondary_focus_id = secondaryFocusId || null;
    body.duration_min_minutes = body.duration_min_minutes === '' ? null : Number(body.duration_min_minutes);
    body.duration_max_minutes = body.duration_max_minutes === '' ? null : Number(body.duration_max_minutes);
    body.objectives = objectives.map((row) => ({ goal_id: row.goal_id, age_group: row.age_group, behaviour: row.behaviour.trim() || null }));
    body.sdgs = sdgRows.map((row) => ({ sdg_id: row.sdg_id, justification: row.justification.trim() || null }));
    body.challenge_ids = challengeIds;
    body.challenge_links = challengeIds.map((id) => {
      const link = linkFor(id);
      return { challenge_id: id, match_type: link.match_type, note: link.note.trim() || null };
    });
    const response = await fetch(action, {
      method: defaults?.name ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const detail = (await response.json().catch(() => null)) as { error?: ApiErrorBody } | null;
      setError(apiErrorText(detail?.error, t, 'activityEditor.errSave'));
      setBusy(false);
      return;
    }
    window.location.href = redirectTo;
  }

  const stepIndex = STEPS.indexOf(step);
  const hidden = (name: Step) => name !== step;

  return (
    <form ref={formRef} className="max-w-2xl space-y-6" onSubmit={onSubmit} noValidate>
      <nav aria-label={t('activityEditor.stepsNav')} className="flex flex-wrap gap-2">
        {STEPS.map((name) => (
          <Button
            key={name}
            type="button"
            variant={name === step ? 'default' : 'outline'}
            size="sm"
            aria-current={name === step ? 'step' : undefined}
            onClick={() => goTo(name)}
          >
            {t(STEP_LABEL_KEYS[name])}
          </Button>
        ))}
      </nav>

      {/* All steps stay in the DOM (hidden) so the browser keeps every field value. */}
      <section hidden={hidden('basics')} className="space-y-4" aria-label={t(STEP_LABEL_KEYS.basics)}>
        <Field name="name" label={t('activityEditor.fName')} defaultValue={defaults?.name} />
        <Field name="description" label={t('activityEditor.fDescription')} defaultValue={defaults?.description} multiline />
        <Field name="materials" label={t('activityEditor.fMaterials')} defaultValue={defaults?.materials} />
        <Field name="approximate_duration_minutes" label={t('activityEditor.fDuration')} type="number" defaultValue={defaults?.approximate_duration_minutes} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="duration_min_minutes" label={t('activityEditor.durationMin')} type="number" required={false} defaultValue={defaults?.duration_min_minutes ?? undefined} />
          <Field name="duration_max_minutes" label={t('activityEditor.durationMax')} type="number" required={false} defaultValue={defaults?.duration_max_minutes ?? undefined} />
        </div>
        <CheckboxGroup
          legend={t('activityEditor.fGroup')}
          name="group_sizes"
          options={GROUP_SIZE_VALUES.map((value) => ({ value, label: enumLabel(t, 'groupSize', value) }))}
          selected={groupSizes}
          onChange={setGroupSizes}
        />
        <div className="space-y-1">
          <Label htmlFor="effort_level">{t('activityEditor.fEffort')}</Label>
          <select
            id="effort_level"
            name="effort_level"
            defaultValue={defaults?.effort_level ?? 'medium'}
            className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm md:h-10"
          >
            {EFFORT_VALUES.map((value) => (
              <option key={value} value={value}>
                {enumLabel(t, 'effort', value)}
              </option>
            ))}
          </select>
        </div>
        <CheckboxGroup
          legend={t('activityEditor.fLocation')}
          name="locations"
          options={LOCATION_VALUES.map((value) => ({ value, label: enumLabel(t, 'location', value) }))}
          selected={locations}
          onChange={setLocations}
        />
        <CheckboxGroup
          legend={t('activityEditor.fSection')}
          name="age_groups"
          options={AGE_GROUP_VALUES.map((value) => ({ value, label: enumLabel(t, 'ageGroup', value) }))}
          selected={ageGroups}
          onChange={setAgeGroups}
        />
        <ValueSelect id="format_id" label={t('activityEditor.format')} options={formatOptions} value={formatId} onChange={setFormatId} required noneLabel={t('activityEditor.choose')} />
        <ValueSelect id="focus_id" label={t('activityEditor.focus')} options={focusOptions} value={focusId} onChange={setFocusId} required noneLabel={t('activityEditor.choose')} />
        <ValueSelect
          id="secondary_focus_id"
          label={t('activityEditor.secondaryFocus')}
          options={focusOptions.filter((option) => option.id !== focusId)}
          value={secondaryFocusId}
          onChange={setSecondaryFocusId}
          noneLabel={t('activityEditor.noSecondary')}
        />
        <div className="space-y-1">
          <Label htmlFor="source_id">{t('activityEditor.fSource')}</Label>
          <select
            id="source_id"
            name="source_id"
            defaultValue={defaults?.source_id ?? ''}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="">{t('activityEditor.noSource')}</option>
            {sources.map((source) => (
              <option key={source.id} value={source.id}>
                {source.name}
              </option>
            ))}
          </select>
        </div>
        <Field name="source_url" label={t('activityEditor.fSourceUrl')} defaultValue={defaults?.source_url ?? ''} required={false} />
        <div className="space-y-1">
          <Label htmlFor="image_url">{t('activityEditor.imageUrl')}</Label>
          <Input id="image_url" name="image_url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} />
          <div className="space-y-1">
            <Label htmlFor="image_file">{t('activityEditor.imageUpload')}</Label>
            <input
              id="image_file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={uploading}
              onChange={handleImageFile}
              className="block w-full text-sm file:mr-3 file:rounded-md file:border file:border-input file:bg-background file:px-3 file:py-2"
            />
            <p className="text-xs text-muted-foreground">
              {uploading ? t('activityEditor.uploading') : t('activityEditor.imageHint')}
            </p>
            {imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={imageUrl} alt={t('activityEditor.imagePreviewAlt')} className="mt-2 h-32 w-auto rounded-md border object-cover" />
            ) : null}
          </div>
        </div>
      </section>

      <section hidden={hidden('instructions')} className="space-y-2" aria-label={t(STEP_LABEL_KEYS.instructions)}>
        <Label htmlFor="instructions">{t('activityEditor.instructionsLabel')}</Label>
        <p className="text-sm text-muted-foreground">
          {t('activityEditor.instructionsHelp')}
        </p>
        <Textarea id="instructions" name="instructions" rows={14} defaultValue={defaults?.instructions ?? ''} placeholder={INSTRUCTIONS_TEMPLATE} />
      </section>

      <section hidden={hidden('safety')} className="space-y-4" aria-label={t(STEP_LABEL_KEYS.safety)}>
        <p className="text-sm text-muted-foreground">
          {t('activityEditor.safetyHelp')}
        </p>
        <RiskFields prefix="physical" title={t('activityEditor.riskPhysical')} defaults={defaults} />
        <RiskFields prefix="psychological" title={t('activityEditor.riskPsychological')} defaults={defaults} />
      </section>

      <section hidden={hidden('objectives')} className="space-y-6" aria-label={t(STEP_LABEL_KEYS.objectives)}>
        {ageGroups.length === 0 && <p className="text-sm text-muted-foreground">{t('activityEditor.objectivesHint')}</p>}
        {ageGroups.includes('leaders') && (
          <p className="text-sm text-muted-foreground">{t('activityEditor.leadersNoObjectives')}</p>
        )}
        {AGE_GROUP_VALUES.filter((division) => division !== 'leaders' && ageGroups.includes(division)).map((division) => {
          const rows = objectives.filter((row) => row.age_group === division);
          return (
            <div key={division} className="space-y-3 rounded-lg border p-4" data-testid={`objectives-${division}`}>
              <h3 className="font-bold">{enumLabel(t, 'ageGroup', division)}</h3>
              <ObjectivePicker
                goals={goals}
                ageGroups={[division]}
                selected={rows.map((row) => row.goal_id)}
                onChange={(ids) => setDivisionGoals(division, ids)}
              />
              {rows.map((row) => {
                const goal = goals.find((item) => item.id === row.goal_id);
                return (
                  <div key={row.goal_id} className="space-y-1">
                    <Label htmlFor={`behaviour-${division}-${row.goal_id}`}>
                      {t('activityEditor.observe', { code: goal?.code ?? '' })}
                    </Label>
                    <Textarea
                      id={`behaviour-${division}-${row.goal_id}`}
                      rows={2}
                      value={row.behaviour}
                      onChange={(event) => setBehaviour(division, row.goal_id, event.target.value)}
                    />
                  </div>
                );
              })}
            </div>
          );
        })}
        {removedNotice ? (
          <p role="status" className="text-sm text-muted-foreground">
            {removedNotice}
          </p>
        ) : null}
      </section>

      <section hidden={hidden('sdgs')} className="space-y-4" aria-label={t(STEP_LABEL_KEYS.sdgs)}>
        <fieldset className="space-y-1">
          <legend className="text-sm font-bold">{t('activityEditor.sdgLegend')}</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {sdgOptions.map((sdg) => (
              <label key={sdg.id} className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
                <input type="checkbox" className="size-5 md:size-4" checked={sdgRows.some((row) => row.sdg_id === sdg.id)} onChange={() => toggleSdg(sdg.id)} />
                {sdg.number}. {sdg.name}
              </label>
            ))}
          </div>
        </fieldset>
        {sdgRows.map((row) => {
          const sdg = sdgOptions.find((item) => item.id === row.sdg_id);
          return (
            <div key={row.sdg_id} className="space-y-1">
              <Label htmlFor={`sdg-${row.sdg_id}`}>{t('activityEditor.sdgWhy', { number: sdg?.number ?? '' })}</Label>
              <Textarea
                id={`sdg-${row.sdg_id}`}
                rows={2}
                value={row.justification}
                onChange={(event) =>
                  setSdgRows((rows) => rows.map((item) => (item.sdg_id === row.sdg_id ? { ...item, justification: event.target.value } : item)))
                }
              />
            </div>
          );
        })}
      </section>

      <section hidden={hidden('challenges')} className="space-y-4" aria-label={t(STEP_LABEL_KEYS.challenges)}>
        {[...new Set(availableChallenges.map((challenge) => challenge.type.name))].map((type) => (
          <fieldset key={type} className="space-y-1">
            <legend className="text-sm font-bold text-primary">{type}</legend>
            {availableChallenges
              .filter((challenge) => challenge.type.name === type)
              .map((challenge) => (
                <div key={challenge.id}>
                  <label className="flex min-h-11 items-start gap-2 py-2.5 text-sm md:min-h-0 md:py-0">
                    <input
                      type="checkbox"
                      className="mt-0.5 size-5 md:mt-1 md:size-4"
                      checked={challengeIds.includes(challenge.id)}
                      onChange={() =>
                        setChallengeIds((ids) => (ids.includes(challenge.id) ? ids.filter((id) => id !== challenge.id) : [...ids, challenge.id]))
                      }
                    />
                    <span>
                      <span className="mr-1 font-bold">{challenge.code}</span>
                      <span className="mr-1 text-muted-foreground">({enumLabel(t, 'ageGroup', challenge.age_group)})</span>
                      {challenge.short_title || challenge.title}
                    </span>
                  </label>
                  {challengeIds.includes(challenge.id) && (
                    <div className="mb-2 ml-7 grid gap-2 md:ml-6 md:grid-cols-[12rem_1fr]">
                      <select
                        className="h-11 rounded-md border bg-background px-2 text-sm md:h-9"
                        aria-label={`${t('activityEditor.challengeMatch')} ${challenge.code}`}
                        value={linkFor(challenge.id).match_type ?? ''}
                        onChange={(event) =>
                          updateLink(challenge.id, { match_type: (event.target.value || null) as ChallengeLinkDraft['match_type'] })
                        }
                      >
                        <option value="">{t('activityEditor.challengeMatchNone')}</option>
                        {CHALLENGE_MATCH_OPTIONS.map(([value, key]) => (
                          <option key={value} value={value}>
                            {t(key)}
                          </option>
                        ))}
                      </select>
                      <textarea
                        className="min-h-11 rounded-md border bg-background px-2 py-1 text-sm"
                        rows={2}
                        maxLength={400}
                        aria-label={`${t('activityEditor.challengeNote')} ${challenge.code}`}
                        placeholder={t('activityEditor.challengeNotePlaceholder')}
                        value={linkFor(challenge.id).note}
                        onChange={(event) => updateLink(challenge.id, { note: event.target.value })}
                      />
                    </div>
                  )}
                </div>
              ))}
          </fieldset>
        ))}
      </section>

      {problems.length > 0 ? (
        <div role="alert" className="rounded-md border border-destructive p-4 text-destructive">
          <p className="font-bold">{t('activityEditor.errorSummary')}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {problems.map((problem, index) => (
              <li key={`${problem.target}-${index}`}>
                <button type="button" className="min-h-11 text-left underline md:min-h-0" onClick={() => focusProblem(problem)}>
                  {problem.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {error ? <p role="alert" className="text-destructive">{error}</p> : null}
      <div className="flex flex-wrap gap-3">
        <Button type="button" variant="outline" disabled={stepIndex === 0} onClick={() => setStep(STEPS[stepIndex - 1]!)}>
          {t('activityEditor.prevStep')}
        </Button>
        <Button type="button" variant="outline" disabled={stepIndex === STEPS.length - 1} onClick={() => goTo(STEPS[stepIndex + 1]!)}>
          {t('activityEditor.nextStep')}
        </Button>
        <Button type="submit" disabled={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function RiskFields({
  prefix,
  title,
  defaults,
}: {
  prefix: 'physical' | 'psychological';
  title: string;
  defaults?: Record<string, unknown>;
}) {
  const { t } = useLocale();
  const value = (suffix: string) => String(defaults?.[`${prefix}_${suffix}`] ?? '');
  return (
    <fieldset className="space-y-2 rounded-lg border p-4">
      <legend className="px-1 font-bold">{title}</legend>
      <div className="space-y-1">
        <Label htmlFor={`${prefix}_risk_level`}>{t('activityEditor.riskLevel')}</Label>
        <select
          id={`${prefix}_risk_level`}
          name={`${prefix}_risk_level`}
          defaultValue={value('risk_level')}
          className="h-10 rounded-md border border-input bg-background px-3 text-sm"
        >
          {RISK_LEVELS.map((level) => (
            <option key={level.value} value={level.value}>
              {level.labelKey ? t(level.labelKey) : '—'}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${prefix}_risk`}>{t('activityEditor.riskWhat')}</Label>
        <Textarea id={`${prefix}_risk`} name={`${prefix}_risk`} rows={3} defaultValue={value('risk')} />
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${prefix}_mitigation`}>{t('activityEditor.riskHow')}</Label>
        <Textarea id={`${prefix}_mitigation`} name={`${prefix}_mitigation`} rows={3} defaultValue={value('mitigation')} />
      </div>
    </fieldset>
  );
}

type ValueChoice = { id: string; name: string; description?: string | null };

/** A single choice (format or focus) with the description of the chosen value as help text. */
function ValueSelect({
  id,
  label,
  options,
  value,
  onChange,
  noneLabel,
  required = false,
}: {
  id: string;
  label: string;
  options: ValueChoice[];
  value: string;
  onChange: (next: string) => void;
  noneLabel: string;
  required?: boolean;
}) {
  const chosen = options.find((option) => option.id === value);
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        aria-describedby={chosen?.description ? `${id}-help` : undefined}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
      >
        <option value="">{noneLabel}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      {chosen?.description && (
        <p id={`${id}-help`} className="text-xs text-muted-foreground">
          {chosen.description}
        </p>
      )}
    </div>
  );
}

function Field({
  name,
  label,
  defaultValue,
  type = 'text',
  required = true,
  multiline = false,
}: {
  name: string;
  label: string;
  defaultValue?: string | number;
  type?: string;
  required?: boolean;
  multiline?: boolean;
}) {
  const { t } = useLocale();
  return (
    <div className="space-y-1">
      <Label htmlFor={name}>
        {label}
        {required ? (
          <>
            <span aria-hidden="true"> *</span>
            <span className="sr-only"> ({t('activityEditor.requiredMark')})</span>
          </>
        ) : null}
      </Label>
      {multiline ? (
        <Textarea id={name} name={name} rows={6} defaultValue={defaultValue} required={required} />
      ) : (
        <Input id={name} name={name} type={type} defaultValue={defaultValue} required={required} />
      )}
    </div>
  );
}

/** A required multi-select: one checkbox per option, at least one must stay selected on submit. */
function CheckboxGroup({
  legend,
  name,
  options,
  selected,
  onChange,
}: {
  legend: string;
  name: string;
  options: Array<{ value: string; label: string }>;
  selected: string[];
  onChange: (next: string[]) => void;
}) {
  function toggle(value: string) {
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value]);
  }
  return (
    <fieldset className="space-y-1" data-testid={`field-${name}`}>
      <legend className="text-sm font-bold">{legend}</legend>
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        {options.map((option) => (
          <label key={option.value} className="flex min-h-11 items-center gap-2 text-sm md:min-h-0">
            <input
              type="checkbox"
              className="size-5 md:size-4"
              name={name}
              value={option.value}
              checked={selected.includes(option.value)}
              onChange={() => toggle(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
