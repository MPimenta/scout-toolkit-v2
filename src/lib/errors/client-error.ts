import type { Translate } from '@/lib/locale/catalog';
import { ERROR_MESSAGES } from './error-messages';

/** The `error` object of an API error response (`{ error: { code, message } }`). */
export type ApiErrorBody = { code?: string; message?: string };

/** Generic API error codes that have a translated message (`apiErrors.*`). */
const GENERIC_CODES = [
  'VALIDATION_ERROR',
  'AUTHENTICATION_ERROR',
  'AUTHORIZATION_ERROR',
  'NOT_FOUND',
  'CONFLICT',
  'INTERNAL_ERROR',
  'NETWORK_ERROR',
  'TIMEOUT_ERROR',
] as const;

/**
 * An error from client code that the user will see. `message` stays the technical text for logs
 * and tests; `messageKey` is the catalogue key shown to the user, and `apiError` is the error
 * object of the failed API response, when there was one.
 */
export class LocalizedError extends Error {
  readonly messageKey: string;
  readonly apiError?: ApiErrorBody;

  constructor(messageKey: string, technicalMessage: string, apiError?: ApiErrorBody) {
    super(technicalMessage);
    this.name = 'LocalizedError';
    this.messageKey = messageKey;
    this.apiError = apiError;
  }
}

/**
 * Text for an API error. A message that is only the default for its error code is shown in the
 * active language; a specific server message (always Portuguese, documented exception) is shown
 * as it is; with neither, the fallback key.
 */
export function apiErrorText(error: ApiErrorBody | null | undefined, t: Translate, fallbackKey: string): string {
  const code = error?.code;
  const message = error?.message?.trim();
  if (code && (GENERIC_CODES as readonly string[]).includes(code)) {
    const isDefault = !message || message === ERROR_MESSAGES[code as keyof typeof ERROR_MESSAGES];
    if (isDefault) return t(`apiErrors.${code}`);
  }
  return message || t(fallbackKey);
}

/** The text to show for anything caught in a `catch`: translated for our own errors. */
export function errorText(error: unknown, t: Translate, fallbackKey = 'errors.unknown'): string {
  if (error instanceof LocalizedError) {
    return error.apiError ? apiErrorText(error.apiError, t, error.messageKey) : t(error.messageKey);
  }
  // A failed fetch (offline, DNS) reaches us as a TypeError with an English browser message.
  if (error instanceof TypeError) return t('apiErrors.NETWORK_ERROR');
  if (error instanceof Error && error.message) return error.message;
  return t(fallbackKey);
}
