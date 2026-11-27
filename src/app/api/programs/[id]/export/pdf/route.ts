import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/lib/auth/config';
import { renderProgramPdf } from '@/lib/export/pdf';
import { canAccessProgramExport } from '@/lib/export/access';
import { loadProgramForExport } from '@/lib/export/load-program';
import { buildExportFilename } from '@/lib/export/labels';
import {
  apiErrors,
  logApiRequest,
  logApiResponse,
  withApiErrorHandler,
} from '@/lib/errors';
import { getRequestLocale } from '@/lib/locale/server';
import { validateUUID } from '@/lib/errors/error-handler';

/**
 * PDF export endpoint for programs
 * Renders print-optimized HTML to PDF with Playwright Chromium, in the active language
 */
export const GET = withApiErrorHandler(async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  logApiRequest('GET', '/api/programs/[id]/export/pdf');

  const session = await auth();
  if (!session?.user?.id) {
    return apiErrors.unauthorized();
  }

  const { id: programId } = await params;

  const uuidValidation = validateUUID(programId);
  if (!uuidValidation.success) {
    return apiErrors.validation('id', 'ID do programa inválido');
  }

  const program = await loadProgramForExport(programId);
  if (!program) {
    return apiErrors.notFound('Programa não encontrado');
  }

  if (!canAccessProgramExport(program, session.user.id)) {
    return apiErrors.forbidden('Acesso negado a este programa');
  }

  try {
    const pdfBuffer = await renderProgramPdf(program, getRequestLocale(request));
    const filename = buildExportFilename(program.name, 'pdf');

    const response = new NextResponse(pdfBuffer as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });

    logApiResponse('GET', '/api/programs/[id]/export/pdf', 200, { filename });
    return response;
  } catch (error) {
    logApiResponse('GET', '/api/programs/[id]/export/pdf', 500, {
      error: error instanceof Error ? error.message : String(error),
    });
    return apiErrors.internal('Erro ao gerar PDF');
  }
});
