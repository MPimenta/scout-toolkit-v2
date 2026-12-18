import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithFeatures } from '../../helpers/render-with-features';
import { ReleaseNotesView } from '@/components/features/admin/ReleaseNotesView';
import { parseReleaseNotes } from '@/lib/admin/release-notes';

const NOTES = parseReleaseNotes(`## 2026.12 · 2026-12 · planeada
### Novo
- Planeado (alteração: catalogue-translations)

## 2026.11 · 2026-11-11 · lançada
Resumo.
### Novo
- <script>window.__ran = true</script> e [link](https://evil.example)
### Corrigido
- Um erro
`);

describe('ReleaseNotesView', () => {
  it('lists releases newest first, with the status in words and the items under Novo, Melhorado and Corrigido', () => {
    renderWithFeatures(<ReleaseNotesView notes={NOTES} missing={false} />);
    const releases = screen.getAllByRole('listitem').filter((item) => item.querySelector('h2'));
    expect(releases.map((item) => within(item).getByRole('heading', { level: 2 }).textContent)).toEqual(['2026.12', '2026.11']);
    expect(within(releases[0]!).getByText('Planeada')).toBeInTheDocument();
    expect(within(releases[1]!).getByText('Lançada')).toBeInTheDocument();
    expect(within(releases[1]!).getByRole('heading', { level: 3, name: 'Novo' })).toBeInTheDocument();
    expect(within(releases[1]!).getByRole('heading', { level: 3, name: 'Corrigido' })).toBeInTheDocument();
    expect(screen.getByText('Alteração: catalogue-translations')).toBeInTheDocument();
  });

  it('prints markup as text: nothing runs and no link appears', () => {
    renderWithFeatures(<ReleaseNotesView notes={NOTES} missing={false} />);
    expect(screen.getByText(/<script>window.__ran = true<\/script>/)).toBeInTheDocument();
    expect(document.querySelector('script[src], a[href^="https://evil"]')).toBeNull();
    expect((window as unknown as { __ran?: boolean }).__ran).toBeUndefined();
  });

  it('copies a release as plain text', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    renderWithFeatures(<ReleaseNotesView notes={NOTES} missing={false} />);
    const second = screen.getAllByRole('button', { name: 'Copiar como texto' })[1]!;
    await userEvent.click(second);
    expect(writeText).toHaveBeenCalledWith(['2026.11 · 2026-11-11 · lançada', 'Resumo.', '', 'Novo', '- <script>window.__ran = true</script> e [link](https://evil.example)', '', 'Corrigido', '- Um erro'].join('\n'));
    expect(await screen.findByText('Copiado.')).toBeInTheDocument();
  });

  it('says so when the file is missing, and shows the lines it could not read', () => {
    const { unmount } = renderWithFeatures(<ReleaseNotesView notes={null} missing />);
    expect(screen.getByText('As notas de versão não estão disponíveis nesta versão da aplicação.')).toBeInTheDocument();
    unmount();
    render(<span />);
    renderWithFeatures(<ReleaseNotesView notes={{ releases: NOTES.releases, skipped: ['## 1.0 · 2026-01-01 · talvez'] }} missing={false} />);
    expect(screen.getByText('Linhas que não foram lidas (1):')).toBeInTheDocument();
    expect(screen.getByText('## 1.0 · 2026-01-01 · talvez')).toBeInTheDocument();
  });
});
