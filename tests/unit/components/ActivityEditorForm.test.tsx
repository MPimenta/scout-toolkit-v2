import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ActivityEditorForm, pruneObjectives } from '@/components/features/activities/ActivityEditorForm';

const area = { id: 'a1', name: 'Social' };
const general = { id: 'g1', code: '1S', title: 'Demonstrar competências de comunicação' };
const taxonomies: Record<string, unknown> = {
  '/api/taxonomies/activity-formats': {
    activity_formats: [
      { id: 'fmt-jogo', name: 'Jogo', description: 'Atividade lúdica com regras, em geral com movimento.' },
      { id: 'fmt-quebra', name: 'Quebra-gelo', description: 'Dinâmica curta para apresentar e descontrair.' },
    ],
  },
  '/api/taxonomies/activity-focuses': {
    activity_focuses: [
      { id: 'foc-coop', name: 'Cooperação', description: 'Trabalhar em conjunto.' },
      { id: 'foc-lider', name: 'Liderança', description: 'Orientar e decidir.' },
    ],
  },
  '/api/taxonomies/educational-goals': {
    educational_goals: [
      { id: 'goal-scouts', code: '1S.2', title: 'Expressar as suas ideias', age_groups: ['scouts'], area, general_objective: general },
      { id: 'goal-rovers', code: '1S.4', title: 'Comunicar com empatia', age_groups: ['rovers'], area, general_objective: general },
    ],
  },
  '/api/taxonomies/sdgs': { sdgs: [{ id: 'sdg-3', number: 3, name: 'Saúde de Qualidade' }] },
  '/api/taxonomies/challenges': {
    challenges: [
      { id: 'ch-1', code: 'EVAS-B', title: 'Participa em 3 jogos.', age_group: 'scouts', type: { code: 'EVAS', name: 'Estilo de Vida' } },
      { id: 'ch-2', code: 'VE-O', title: 'Participa num ciclo de planificação.', age_group: 'rovers', type: { code: 'VE', name: 'Vida em Equipa' } },
    ],
  },
  '/api/taxonomies/activity-sources': { activity_sources: [{ id: 'src-1', name: 'Online Scout Manager' }] },
};

describe('pruneObjectives', () => {
  it('drops the rows of removed divisions and lists their codes once', () => {
    const rows = [
      { goal_id: 'a', age_group: 'scouts', behaviour: 'x' },
      { goal_id: 'b', age_group: 'rovers', behaviour: '' },
      { goal_id: 'b', age_group: 'leaders', behaviour: '' },
    ];
    expect(pruneObjectives(rows, ['scouts'], (id) => id.toUpperCase())).toEqual({
      kept: [rows[0]],
      removedCodes: ['B'],
    });
  });

  it('keeps everything when every division is still selected', () => {
    const rows = [{ goal_id: 'a', age_group: 'scouts', behaviour: '' }];
    expect(pruneObjectives(rows, ['scouts', 'rovers'], (id) => id)).toEqual({ kept: rows, removedCodes: [] });
  });
});

describe('ActivityEditorForm', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method) return { ok: true, json: async () => ({}) };
      return { ok: true, json: async () => taxonomies[url] ?? {} };
    });
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    fetchMock.mockReset();
  });

  it('offers the safety fields and the six steps', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" />);
    for (const label of ['1. Essencial', '2. Instruções', '3. Segurança', '4. Objetivos', '5. ODS', '6. Desafios']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole('button', { name: '3. Segurança' }));
    expect(screen.getAllByLabelText('O que pode correr mal')).toHaveLength(2);
    expect(screen.getAllByLabelText('Como reduzir')).toHaveLength(2);
  });

  it('shows an objective picker and a behaviour field for each selected division', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ age_groups: ['scouts', 'rovers'] }} />);
    fireEvent.click(screen.getByRole('button', { name: '4. Objetivos' }));
    await waitFor(() => expect(screen.getByText('1S.2')).toBeInTheDocument());
    const scouts = screen.getByTestId('objectives-scouts');
    expect(scouts).toHaveTextContent('1S.2');
    expect(scouts).not.toHaveTextContent('1S.4');
    expect(screen.getByTestId('objectives-rovers')).toHaveTextContent('1S.4');
  });

  it('offers no objectives for Dirigentes and says why', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ age_groups: ['rovers', 'leaders'] }} />);
    fireEvent.click(screen.getByRole('button', { name: '4. Objetivos' }));
    await waitFor(() => expect(screen.getByTestId('objectives-rovers')).toBeInTheDocument());
    expect(screen.queryByTestId('objectives-leaders')).not.toBeInTheDocument();
    expect(screen.getByText(/Os Dirigentes não têm objetivos educativos/)).toBeInTheDocument();
  });

  it('offers only the desafios of the selected divisions, and drops them with their division', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ age_groups: ['scouts', 'rovers'], challenge_ids: ['ch-2'] }} />);
    fireEvent.click(screen.getByRole('button', { name: '6. Desafios' }));
    await waitFor(() => expect(screen.getByText('VE-O')).toBeInTheDocument());
    expect(screen.getByText('EVAS-B')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '1. Essencial' }));
    fireEvent.click(screen.getAllByRole('checkbox', { name: /Caminheiros/ })[0]!);
    fireEvent.click(screen.getByRole('button', { name: '6. Desafios' }));
    expect(screen.queryByText('VE-O')).not.toBeInTheDocument();
    expect(screen.getByText('EVAS-B')).toBeInTheDocument();
  });

  it('edits the match type and the note of a chosen desafio', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ age_groups: ['scouts'], challenge_ids: ['ch-1'] }} />);
    fireEvent.click(screen.getByRole('button', { name: '6. Desafios' }));
    const type = await screen.findByLabelText('Tipo de ligação EVAS-B');
    fireEvent.change(type, { target: { value: 'session' } });
    fireEvent.change(screen.getByLabelText('Nota para os dirigentes EVAS-B'), { target: { value: 'Conta como um dos 3 jogos' } });
    expect(type).toHaveValue('session');
    expect(screen.getByLabelText('Nota para os dirigentes EVAS-B')).toHaveValue('Conta como um dos 3 jogos');
  });

  it('sends objectives per division, SDG justifications and desafios', async () => {
    render(
      <ActivityEditorForm
        action="/api/admin/activities"
        submitLabel="Criar"
        defaults={{
          name: 'Jogo',
          description: 'd',
          materials: 'm',
          approximate_duration_minutes: 30,
          age_groups: ['scouts'],
          format_id: 'fmt-jogo',
          focus_id: 'foc-coop',
          secondary_focus_id: null,
          duration_min_minutes: 15,
          duration_max_minutes: 40,
          objectives: [{ goal_id: 'goal-scouts', age_group: 'scouts', behaviour: 'Partilha a vez' }],
          sdgs: [{ sdg_id: 'sdg-3', justification: 'Mantém o corpo ativo' }],
          challenge_ids: ['ch-1'],
          challenge_links: [{ challenge_id: 'ch-1', match_type: 'part', note: 'Treina um jogo de sentidos' }],
          physical_risk_level: 'medium',
          physical_risk: 'Quedas',
        }}
      />
    );
    // The chosen format and focus only count once the options have loaded (a required select).
    await screen.findByRole('option', { name: 'Quebra-gelo' });
    await screen.findAllByRole('option', { name: 'Cooperação' });
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    await waitFor(() => expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'PATCH')).toBe(true));
    const [, init] = fetchMock.mock.calls.find(([, call]) => call?.method === 'PATCH')!;
    const body = JSON.parse(init.body as string);
    expect(body.objectives).toEqual([{ goal_id: 'goal-scouts', age_group: 'scouts', behaviour: 'Partilha a vez' }]);
    expect(body.sdgs).toEqual([{ sdg_id: 'sdg-3', justification: 'Mantém o corpo ativo' }]);
    expect(body.challenge_ids).toEqual(['ch-1']);
    expect(body.challenge_links).toEqual([{ challenge_id: 'ch-1', match_type: 'part', note: 'Treina um jogo de sentidos' }]);
    expect(body.physical_risk_level).toBe('medium');
    expect(body.physical_risk).toBe('Quedas');
    expect(body).toMatchObject({
      format_id: 'fmt-jogo',
      focus_id: 'foc-coop',
      secondary_focus_id: null,
      duration_min_minutes: 15,
      duration_max_minutes: 40,
    });
  });

  it('offers the formats and focuses with the description of the chosen value', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" />);
    const format = await screen.findByLabelText('Formato');
    await waitFor(() => expect(screen.getByRole('option', { name: 'Quebra-gelo' })).toBeInTheDocument());
    fireEvent.change(format, { target: { value: 'fmt-quebra' } });
    expect(screen.getByText('Dinâmica curta para apresentar e descontrair.')).toBeInTheDocument();
    expect(screen.getByLabelText('Foco principal')).toBeRequired();
    expect(screen.getByLabelText('Foco secundário (opcional)')).not.toBeRequired();
  });

  it('does not offer the main focus as the secondary focus', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ focus_id: 'foc-coop' }} />);
    const secondary = await screen.findByLabelText('Foco secundário (opcional)');
    await waitFor(() => expect(within(secondary).getByRole('option', { name: 'Liderança' })).toBeInTheDocument());
    expect(within(secondary).queryByRole('option', { name: 'Cooperação' })).not.toBeInTheDocument();
  });

  it('blocks the save and lists the missing format and main focus', async () => {
    render(
      <ActivityEditorForm
        action="/api/admin/activities"
        submitLabel="Criar"
        defaults={{ name: 'Jogo', description: 'd', materials: 'm', approximate_duration_minutes: 30 }}
      />
    );
    fireEvent.submit(screen.getByRole('button', { name: 'Criar' }).closest('form')!);
    const summary = await screen.findByRole('alert');
    expect(within(summary).getByText('Corrige estes campos antes de guardar:')).toBeInTheDocument();
    expect(within(summary).getByRole('button', { name: 'Formato: campo obrigatório.' })).toBeInTheDocument();
    expect(within(summary).getByRole('button', { name: 'Foco principal: campo obrigatório.' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST' || init?.method === 'PATCH')).toBe(false);
  });

  it('chooses the effort from translated labels, never typed as free text', () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ effort_level: 'high' }} />);
    const effort = screen.getByLabelText('Esforço') as HTMLSelectElement;
    expect(effort.tagName).toBe('SELECT');
    expect(Array.from(effort.options).map((option) => option.textContent)).toEqual(['Baixo', 'Médio', 'Alto']);
    expect(effort.value).toBe('high');
    expect(document.querySelector('input[name="effort_level"]')).toBeNull();
  });

  it('uses multi-line fields for long text and marks the required ones', () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" />);
    expect(screen.getByLabelText(/^Descrição/).tagName).toBe('TEXTAREA');
    expect(screen.getByLabelText(/^Nome/)).toBeRequired();
    // The marking is announced to a screen reader, not only drawn.
    expect(screen.getAllByText('(obrigatório)', { exact: false }).length).toBeGreaterThan(0);
  });

  it('does not move on from step 1 while a required field is empty, and focuses it', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" />);
    fireEvent.click(screen.getByRole('button', { name: 'Seguinte' }));
    const summary = await screen.findByRole('alert');
    expect(within(summary).getByRole('button', { name: 'Nome: campo obrigatório.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1. Essencial' })).toHaveAttribute('aria-current', 'step');
    await waitFor(() => expect(screen.getByLabelText(/^Nome/)).toHaveFocus());
  });

  it('goes back to the step with the problem and focuses the field when saving from a later step', async () => {
    render(<ActivityEditorForm action="/api/admin/activities" submitLabel="Criar" defaults={{ description: 'd', materials: 'm', approximate_duration_minutes: 30, format_id: 'fmt-jogo', focus_id: 'foc-coop' }} />);
    // The first step is only checked when leaving it forward, so jump with the later step's own button once the name is filled.
    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: 'Jogo' } });
    fireEvent.click(screen.getByRole('button', { name: '4. Objetivos' }));
    expect(screen.getByRole('button', { name: '4. Objetivos' })).toHaveAttribute('aria-current', 'step');
    fireEvent.change(screen.getByLabelText(/^Nome/), { target: { value: '' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Criar' }).closest('form')!);
    expect(await screen.findByRole('button', { name: 'Nome: campo obrigatório.' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1. Essencial' })).toHaveAttribute('aria-current', 'step');
    await waitFor(() => expect(screen.getByLabelText(/^Nome/)).toHaveFocus());
  });
});
