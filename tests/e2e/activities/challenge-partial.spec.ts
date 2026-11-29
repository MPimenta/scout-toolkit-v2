import { expect, test, type Page } from '@playwright/test';
import postgres from 'postgres';
import { E2E_DATABASE_URL } from '../e2e-env';

/**
 * An activity that covers three of a challenge's five objectives shows "Parcial: 3 de 5 objetivos"
 * and names the two it lacks, even when the objective titles are long. The rows are written
 * straight into the e2e database and removed afterwards.
 */
const LONG_TITLE =
  'Reconhece e valoriza a contribuição de cada pessoa da equipa, incluindo quem fala menos, e propõe formas de a incluir nas decisões do grupo';

async function pageOverflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

for (const width of [360, 768]) {
  test.describe(`Partial challenge match at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test.beforeEach(({}, testInfo) => {
      test.skip(testInfo.project.name !== 'chromium', 'The layout check runs once, on desktop Chromium with a set viewport');
    });

    test('shows the partial label and lists the missing objectives without overflowing', async ({ page }) => {
      const sql = postgres(E2E_DATABASE_URL, { max: 1 });
      const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8);
      let activityId = '';
      let challengeId = '';
      let areaId = '';
      let typeId = '';
      try {
        const [area] = await sql<{ id: string }[]>`
          insert into educational_areas (name, icon, code) values (${'Área E2E ' + suffix}, 'users', ${'Z' + suffix.slice(-6)}) returning id`;
        areaId = area!.id;
        const goalIds: string[] = [];
        for (let i = 1; i <= 5; i += 1) {
          const [goal] = await sql<{ id: string }[]>`
            insert into educational_goals (area_id, title, code)
            values (${areaId}, ${i <= 3 ? `Objetivo coberto ${i}` : `${LONG_TITLE} (${i})`}, ${`9Z.${i}.${suffix.slice(0, 4)}`}) returning id`;
          goalIds.push(goal!.id);
        }
        const [type] = await sql<{ id: string }[]>`
          insert into challenge_types (code, name) values (${'ZP' + suffix.slice(-5)}, 'Tipo E2E') returning id`;
        typeId = type!.id;
        const [challenge] = await sql<{ id: string }[]>`
          insert into challenges (code, type_id, age_group, title, integration_age_groups)
          values (${'ZP-' + suffix.slice(-5)}, ${typeId}, 'scouts', 'Desafio parcial E2E', '{}') returning id`;
        challengeId = challenge!.id;
        for (const goalId of goalIds) {
          await sql`insert into challenge_goals (challenge_id, goal_id) values (${challengeId}, ${goalId})`;
        }
        const [activity] = await sql<{ id: string }[]>`
          insert into activities (name, description, materials, instructions, approximate_duration_minutes, effort_level)
          values ('Atividade parcial E2E', 'Descrição', 'Nada', 'Montar o jogo, jogar e conversar no fim.', 20, 'medium') returning id`;
        activityId = activity!.id;
        await sql`insert into activity_age_groups (activity_id, age_group) values (${activityId}, 'scouts')`;
        for (const goalId of goalIds.slice(0, 3)) {
          await sql`insert into activity_educational_goals (activity_id, goal_id, age_group) values (${activityId}, ${goalId}, 'scouts')`;
        }
        await sql`insert into activity_challenges (activity_id, challenge_id) values (${activityId}, ${challengeId})`;

        await page.goto(`/activities/${activityId}`);
        // The challenges sit in a collapsed section.
        await page.getByText('Desafios', { exact: true }).first().click();
        const partial = page.getByTestId('coverage-partial').first();
        await expect(partial).toContainText('Parcial: 3 de 5 objetivos');
        // The missing objectives are behind a details element.
        await partial.getByText('Objetivos em falta').click();
        await expect(page.getByText(`${LONG_TITLE} (4)`).first()).toBeVisible();
        expect(await pageOverflow(page), `the page scrolls sideways at ${width}px`).toBeLessThanOrEqual(1);
      } finally {
        if (activityId) await sql`delete from activities where id = ${activityId}`;
        if (challengeId) {
          await sql`delete from challenge_goals where challenge_id = ${challengeId}`;
          await sql`delete from challenges where id = ${challengeId}`;
        }
        if (typeId) await sql`delete from challenge_types where id = ${typeId}`;
        if (areaId) {
          await sql`delete from educational_goals where area_id = ${areaId}`;
          await sql`delete from educational_areas where id = ${areaId}`;
        }
        await sql.end();
      }
    });
  });
}
