import { test, expect } from '@playwright/test';
import postgres from 'postgres';
import { E2E_DATABASE_URL } from '../e2e-env';
import { firstActivityId } from '../helpers/activity';
import { signInE2E, signOutE2E } from '../helpers/session';

/**
 * The review queue: an admin sees a proposal, accepts one finding and rejects another with a reason.
 * The proposal is written straight into the e2e database, because no model key is set in e2e.
 */
test.describe('Activity review queue', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'The review queue runs on desktop Chromium only');
  });

  test('a member cannot open it', async ({ page }) => {
    const login = await signInE2E(page.request, { name: 'Chefe Comum' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');
    try {
      await page.goto('/admin/revisoes');
      await expect(page.getByRole('heading', { name: 'Acesso recusado' })).toBeVisible();
    } finally {
      await signOutE2E(page.request);
    }
  });

  test('an admin accepts one finding and rejects another with a reason', async ({ page, request }) => {
    const login = await signInE2E(page.request, { name: 'Revisor E2E', role: 'admin' });
    test.skip(login.status() === 404, 'E2E session helper is disabled (production)');

    const activityId = await firstActivityId(request);
    const sql = postgres(E2E_DATABASE_URL, { max: 1 });
    const [before] = await sql<{ physical_mitigation: string | null; updated_at: Date }[]>`
      select physical_mitigation, updated_at from activities where id = ${activityId}`;
    const [run] = await sql<{ id: string }[]>`
      insert into activity_review_runs (model, rubric_version, requested, completed, status)
      values ('e2e', '1.0', 1, 1, 'done') returning id`;
    const [proposal] = await sql<{ id: string }[]>`
      insert into activity_review_proposals (run_id, activity_id, activity_updated_at, summary)
      values (${run!.id}, ${activityId}, ${before!.updated_at}, 'Resumo E2E') returning id`;
    await sql`
      insert into activity_review_findings (proposal_id, dimension, kind, source, target, suggested_value, rationale, confidence, severity)
      values (${proposal!.id}, 'risks', 'change', 'model', 'physical_mitigation', 'Mitigação E2E concreta e específica.', 'Proposta E2E aceitar', 'high', 'medium')`;
    await sql`
      insert into activity_review_findings (proposal_id, dimension, kind, source, target, suggested_value, rationale, confidence, severity)
      values (${proposal!.id}, 'risks', 'change', 'model', 'physical_risk_level', 'high', 'Proposta E2E rejeitar', 'low', 'low')`;

    try {
      await page.goto('/admin/revisoes');
      await expect(page.getByRole('heading', { name: 'Revisão de atividades' })).toBeVisible();
      await expect(page.getByText('Resumo E2E')).toBeVisible();

      // No model key in e2e, so a new batch cannot be started and the page says why.
      await expect(page.getByRole('button', { name: /Rever próximo lote/ })).toBeDisabled();
      await expect(page.getByText('A chave do modelo não está configurada no servidor.')).toBeVisible();

      // The finding is the innermost list item that holds its text.
      const accepting = page.locator('li', { hasText: 'Proposta E2E aceitar' }).last();
      await accepting.getByRole('button', { name: 'Aceitar' }).click();
      await expect(accepting.getByText('Aceite', { exact: true })).toBeVisible();
      const [accepted] = await sql<{ physical_mitigation: string | null }[]>`
        select physical_mitigation from activities where id = ${activityId}`;
      expect(accepted!.physical_mitigation).toBe('Mitigação E2E concreta e específica.');

      const rejecting = page.locator('li', { hasText: 'Proposta E2E rejeitar' }).last();
      await rejecting.getByRole('button', { name: 'Rejeitar' }).click();
      await rejecting.getByLabel(/Motivo/).fill('o nível atual é adequado');
      await rejecting.getByRole('button', { name: 'Confirmar rejeição' }).click();
      // With every finding decided the proposal leaves the open tab and shows under Decididas.
      await expect(page.getByText('Não há propostas neste filtro.')).toBeVisible();
      await page.getByRole('tab', { name: 'Decididas' }).click();
      await expect(page.locator('li', { hasText: 'Proposta E2E rejeitar' }).last().getByText('Rejeitada')).toBeVisible();
      const [row] = await sql<{ status: string; decision_reason: string | null }[]>`
        select status, decision_reason from activity_review_findings where proposal_id = ${proposal!.id} and target = 'physical_risk_level'`;
      expect(row).toMatchObject({ status: 'rejected', decision_reason: 'o nível atual é adequado' });
    } finally {
      await sql`delete from activity_review_runs where id = ${run!.id}`;
      await sql`update activities set physical_mitigation = ${before!.physical_mitigation}, updated_at = ${before!.updated_at} where id = ${activityId}`;
      await sql.end();
      await signOutE2E(page.request);
    }
  });
});
