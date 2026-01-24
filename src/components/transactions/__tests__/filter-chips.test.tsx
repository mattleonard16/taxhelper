import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FilterChips } from '../filter-chips';
import type { TransactionFilters } from '@/hooks/use-persisted-filters';

const defaultFilters: TransactionFilters = {
  fromDate: '',
  toDate: '',
  typeFilter: 'all',
  search: '',
  minAmount: '',
  maxAmount: '',
  category: 'all',
  isDeductible: 'all',
  priority: 'all',
};

describe('FilterChips', () => {
  it('renders nothing when no filters are active', () => {
    const onRemove = vi.fn();
    const { container } = render(
      <FilterChips filters={defaultFilters} onRemove={onRemove} />
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders priority filter chip when priority is set', () => {
    const onRemove = vi.fn();
    const filters: TransactionFilters = {
      ...defaultFilters,
      priority: 'HIGH',
    };

    render(<FilterChips filters={filters} onRemove={onRemove} />);

    expect(screen.getByText('Priority: High')).toBeInTheDocument();
  });

  it('calls onRemove with correct args when priority chip is clicked', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const filters: TransactionFilters = {
      ...defaultFilters,
      priority: 'MEDIUM',
    };

    render(<FilterChips filters={filters} onRemove={onRemove} />);

    const chip = screen.getByTestId('filter-chip-priority');
    await user.click(chip);

    expect(onRemove).toHaveBeenCalledWith('priority', 'all');
  });

  it('renders all priority levels correctly', () => {
    const onRemove = vi.fn();

    // Test HIGH
    const { rerender } = render(
      <FilterChips filters={{ ...defaultFilters, priority: 'HIGH' }} onRemove={onRemove} />
    );
    expect(screen.getByText('Priority: High')).toBeInTheDocument();

    // Test MEDIUM
    rerender(
      <FilterChips filters={{ ...defaultFilters, priority: 'MEDIUM' }} onRemove={onRemove} />
    );
    expect(screen.getByText('Priority: Medium')).toBeInTheDocument();

    // Test LOW
    rerender(
      <FilterChips filters={{ ...defaultFilters, priority: 'LOW' }} onRemove={onRemove} />
    );
    expect(screen.getByText('Priority: Low')).toBeInTheDocument();
  });

  it('renders multiple filter chips including priority', () => {
    const onRemove = vi.fn();
    const filters: TransactionFilters = {
      ...defaultFilters,
      typeFilter: 'SALES_TAX',
      priority: 'HIGH',
      search: 'test',
    };

    render(<FilterChips filters={filters} onRemove={onRemove} />);

    expect(screen.getByText('Type: Sales Tax')).toBeInTheDocument();
    expect(screen.getByText('Priority: High')).toBeInTheDocument();
    expect(screen.getByText('Search: "test"')).toBeInTheDocument();
  });
});
