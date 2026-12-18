import { NextResponse, after } from 'next/server';
import { apiErrors, withApiErrorHandler } from '@/lib/errors';
import { requireReviewerApi } from '@/lib/review/access';
import { createReviewRun, processReviewRun, ReviewRunBusyError } from '@/lib/review/run';
import { reviewModelFromEnv } from '@/lib/review/reviewer';

export const maxDuration = 300;

/** Starts a batch review of the next unreviewed activities. The work continues after the response. */
export const POST = withApiErrorHandler(async () => {
  const gate = await requireReviewerApi();
  if ('error' in gate) return gate.error;

  if (!process.env['ANTHROPIC_API_KEY']) {
    return apiErrors.conflict('A chave do modelo (ANTHROPIC_API_KEY) não está configurada');
  }
  const model = reviewModelFromEnv();

  let started;
  try {
    started = await createReviewRun(gate.user.id, model.name);
  } catch (error) {
    if (error instanceof ReviewRunBusyError) return apiErrors.conflict(error.message);
    throw error;
  }
  if (!started) return NextResponse.json({ data: { started: false, message: 'Não há atividades por rever' } });

  after(() => processReviewRun(started.runId, started.activityIds, model));
  return NextResponse.json({ data: { started: true, run_id: started.runId, requested: started.activityIds.length } }, { status: 202 });
});
