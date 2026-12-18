import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PageLoading } from '@/components/ui/PageLoading';

describe('PageLoading', () => {
  it('announces a text label, not only a spinner', () => {
    render(<PageLoading />);
    expect(screen.getByRole('status')).toHaveTextContent('A carregar...');
  });

  it('takes a more specific label', () => {
    render(<PageLoading label="A carregar o programa" />);
    expect(screen.getByRole('status')).toHaveTextContent('A carregar o programa');
  });
});
