import { describe, expect, it } from 'vitest';
import { LocalizedError, apiErrorText, errorText } from '@/lib/errors/client-error';
import { getByPath, getMessages, type Locale } from '@/lib/locale/catalog';

const translator = (locale: Locale) => (path: string, vars?: Record<string, string | number>) =>
  getByPath(getMessages(locale), path, vars);

describe('errorText', () => {
  it.each([
    ['pt', 'Não foi possível eliminar o programa'],
    ['en', 'Could not delete the programme'],
    ['fr', 'Impossible de supprimer le programme'],
  ] as const)('shows our own errors in %s while the technical message stays English', (locale, expected) => {
    const error = new LocalizedError('errors.programDelete', 'Failed to delete program: Forbidden');
    expect(error.message).toBe('Failed to delete program: Forbidden');
    expect(errorText(error, translator(locale))).toBe(expected);
  });

  it('shows a failed fetch as a network error in the language', () => {
    expect(errorText(new TypeError('Failed to fetch'), translator('en'))).toBe('Network error');
    expect(errorText(new TypeError('Failed to fetch'), translator('pt'))).toBe('Erro de rede');
  });

  it('keeps an unknown error message as it is and falls back for non-errors', () => {
    expect(errorText(new Error('Mensagem do servidor'), translator('en'))).toBe('Mensagem do servidor');
    expect(errorText('boom', translator('fr'), 'export.unexpected')).toBe('Une erreur inattendue s’est produite.');
    expect(errorText(undefined, translator('pt'))).toBe('Erro desconhecido');
  });
});

describe('apiErrorText', () => {
  it('translates the default message of a generic error code', () => {
    const body = { code: 'AUTHORIZATION_ERROR', message: 'Acesso negado' };
    expect(apiErrorText(body, translator('pt'), 'errors.unknown')).toBe('Acesso negado');
    expect(apiErrorText(body, translator('en'), 'errors.unknown')).toBe('Access denied');
    expect(apiErrorText(body, translator('fr'), 'errors.unknown')).toBe('Accès refusé');
  });

  it('keeps a specific Portuguese server message as a documented exception', () => {
    const body = { code: 'AUTHORIZATION_ERROR', message: 'Acesso negado a este programa' };
    expect(apiErrorText(body, translator('en'), 'errors.unknown')).toBe('Acesso negado a este programa');
  });

  it('uses the fallback when there is no message or code', () => {
    expect(apiErrorText(undefined, translator('en'), 'orgo.createError')).toBe('Could not create the eAEP event.');
    expect(apiErrorText({ code: 'SOMETHING_ELSE' }, translator('en'), 'orgo.createError')).toBe(
      'Could not create the eAEP event.'
    );
  });

  it('uses the translated generic message when the code is generic and the message is missing', () => {
    expect(apiErrorText({ code: 'INTERNAL_ERROR' }, translator('fr'), 'errors.unknown')).toBe('Erreur interne du serveur');
  });

  it('is shown through a LocalizedError that carries an API error', () => {
    const error = new LocalizedError('errors.exportFailed', 'Acesso negado', { code: 'AUTHORIZATION_ERROR', message: 'Acesso negado' });
    expect(errorText(error, translator('en'))).toBe('Access denied');
    const specific = new LocalizedError('errors.exportFailed', 'x', { code: 'NOT_FOUND', message: 'Programa não encontrado' });
    expect(errorText(specific, translator('en'))).toBe('Programa não encontrado');
  });
});
