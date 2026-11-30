import { screen, within } from '@testing-library/react';
import { renderWithFeatures as render } from '../../helpers/render-with-features';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { LocaleProvider } from '@/components/locale/LocaleProvider';
import { LocaleSwitcher } from '@/components/locale/LocaleSwitcher';
import { Header } from '@/components/layout/Header';

vi.mock('next-auth/react', () => ({
  useSession: () => ({ data: null, status: 'unauthenticated' }),
}));

describe('LocaleSwitcher menu', () => {
  beforeEach(() => {
    document.cookie = 'kit-locale=; path=/; max-age=0';
  });

  it('shows the current code and names the control after the current language', () => {
    render(
      <LocaleProvider initialLocale="pt">
        <LocaleSwitcher />
      </LocaleProvider>
    );
    const trigger = screen.getByRole('button', { name: 'Idioma: Português' });
    expect(trigger).toHaveTextContent('pt');
  });

  it('lists the languages in their own names, marks the current one and carries lang attributes', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider initialLocale="fr">
        <LocaleSwitcher />
      </LocaleProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Langue: Français' }));

    const options = screen.getAllByRole('menuitemradio');
    expect(options.map((option) => option.textContent)).toEqual(['Português', 'English', 'Français']);
    expect(options.map((option) => option.getAttribute('lang'))).toEqual(['pt', 'en', 'fr']);
    expect(screen.getByRole('menuitemradio', { name: 'Français' })).toBeChecked();
    expect(screen.getByRole('menuitemradio', { name: 'English' })).not.toBeChecked();
  });

  it('writes the kit-locale cookie, switches the chrome and announces the change', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider initialLocale="pt">
        <LocaleSwitcher />
      </LocaleProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Idioma: Português' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'Français' }));

    expect(document.cookie).toMatch(/kit-locale=fr/);
    expect(document.documentElement.lang).toBe('fr');
    expect(screen.getByRole('button', { name: 'Langue: Français' })).toBeInTheDocument();
    expect(screen.getByTestId('locale-announcement')).toHaveTextContent('Langue changée');
  });

  it('works from the keyboard: arrows move, Enter chooses, Escape closes and returns focus', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider initialLocale="pt">
        <LocaleSwitcher />
      </LocaleProvider>
    );
    const trigger = screen.getByRole('button', { name: 'Idioma: Português' });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}{Enter}');
    expect(document.cookie).toMatch(/kit-locale=en/);
    expect(document.documentElement.lang).toBe('en');
  });

  it('does nothing when the current language is chosen again', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider initialLocale="en">
        <LocaleSwitcher />
      </LocaleProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Language: English' }));
    await user.click(screen.getByRole('menuitemradio', { name: 'English' }));
    expect(screen.getByTestId('locale-announcement')).toBeEmptyDOMElement();
  });
});

describe('LocaleSwitcher in the header', () => {
  it('sits in the header next to Entrar, not only in the hamburger', () => {
    render(
      <LocaleProvider initialLocale="pt">
        <Header />
      </LocaleProvider>
    );

    expect(screen.getByRole('button', { name: 'Idioma: Português' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir menu' })).toBeInTheDocument();
  });

  it('also appears as a labelled list of languages in the mobile menu', async () => {
    const user = userEvent.setup();
    render(
      <LocaleProvider initialLocale="pt">
        <Header />
      </LocaleProvider>
    );
    await user.click(screen.getByRole('button', { name: 'Abrir menu' }));
    const dialog = screen.getByRole('dialog');
    const group = within(dialog).getByRole('group', { name: 'Idioma' });
    expect(within(group).getByRole('button', { name: 'Português' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(group).getByRole('button', { name: 'Français' }));
    expect(document.cookie).toMatch(/kit-locale=fr/);
  });

  it('is not in the header while english-locale is off', () => {
    render(
      <LocaleProvider initialLocale="pt">
        <Header />
      </LocaleProvider>,
      { features: [] }
    );
    expect(screen.queryByRole('button', { name: /^Idioma/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Programas públicos' })).not.toBeInTheDocument();
  });
});
