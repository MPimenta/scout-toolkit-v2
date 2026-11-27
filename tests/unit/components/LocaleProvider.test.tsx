import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LocaleProvider, useLocale } from '@/components/locale/LocaleProvider';

function Probe() {
  const { locale, setLocale, t } = useLocale();
  return (
    <div>
      <span data-testid="locale">{locale}</span>
      <span data-testid="label">{t('productName')}</span>
      <button onClick={() => setLocale('fr')}>fr</button>
      <button onClick={() => setLocale('en')}>en</button>
      <button onClick={() => setLocale('pt')}>pt</button>
    </div>
  );
}

describe('LocaleProvider', () => {
  it('sets the document language and the cookie for each language', async () => {
    render(
      <LocaleProvider initialLocale="pt">
        <Probe />
      </LocaleProvider>
    );
    expect(document.documentElement.lang).toBe('pt');

    await act(async () => {
      screen.getByText('fr').click();
    });
    expect(screen.getByTestId('locale')).toHaveTextContent('fr');
    expect(document.documentElement.lang).toBe('fr');
    expect(document.cookie).toMatch(/kit-locale=fr/);

    await act(async () => {
      screen.getByText('en').click();
    });
    expect(document.documentElement.lang).toBe('en');

    await act(async () => {
      screen.getByText('pt').click();
    });
    expect(document.documentElement.lang).toBe('pt');
    expect(document.cookie).toMatch(/kit-locale=pt/);
  });

  it('starts in French when the server says so, and treats an unknown value as Portuguese', () => {
    const { unmount } = render(
      <LocaleProvider initialLocale="fr">
        <Probe />
      </LocaleProvider>
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('fr');
    unmount();

    render(
      <LocaleProvider initialLocale={'de' as never}>
        <Probe />
      </LocaleProvider>
    );
    expect(screen.getByTestId('locale')).toHaveTextContent('pt');
  });
});
