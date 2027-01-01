import { useMemo, useState, type ReactNode } from 'react';
import { useAuth } from 'react-oidc-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  createColumnHelper,
  flexRender,
  type SortingState,
  type OnChangeFn,
} from '@tanstack/react-table';
import type { TeableRecord } from '../api/teable';
import { useFrogOptions } from '../hooks/useFrogOptions';
import { frogIdsByName, frogPath } from '../utils/frogIds';
import OptionMenu, { type MenuOption } from './OptionMenu';
import WeeklySetImage from './WeeklySetImage';
import { fetchWeeklyCompletions, markWeeklyCompleted, clearWeeklyCompleted } from '../api/weeklyCompletions';

export interface WeeklyFields extends Record<string, unknown> {
  SetName?: string;
  SetDate?: string;
  Stamp?: number;
  LevelReq?: number;
  Name1?: string;
  Name2?: string;
  Name3?: string;
  Name4?: string;
  Name5?: string;
  Name6?: string;
  Name7?: string;
  Name8?: string;
}

// The eight frog-slot field keys / column ids, kept together so both the table
// and callers (e.g. breed filtering) reference one source of truth.
export const WEEKLY_FROG_FIELDS = [
  'Name1', 'Name2', 'Name3', 'Name4', 'Name5', 'Name6', 'Name7', 'Name8',
] as const;

const FROG_COL_IDS = new Set(['frog1', 'frog2', 'frog3', 'frog4', 'frog5', 'frog6', 'frog7', 'frog8']);

// ── Reward header icons ─────────────────────────────────────────────────────
// The "stamp" column shows a frog's reward, given as either potions or a
// postage stamp depending on the set, so the header pairs both icons.

function IconPotion() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 3h6" />
      <path d="M10 3v5L5.5 16a4 4 0 0 0 3.5 6h6a4 4 0 0 0 3.5-6L14 8V3" />
      <path d="M7 15h10" />
    </svg>
  );
}

function IconStamp() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
      <rect x="4" y="4" width="16" height="16" rx="1" strokeDasharray="2 2" />
      <rect x="8.5" y="8.5" width="7" height="7" />
    </svg>
  );
}

function RewardHeader() {
  return (
    <span className="weekly-reward-header" title="Potions/Stamps">
      <IconPotion />
      <span aria-hidden="true">/</span>
      <IconStamp />
    </span>
  );
}

const col = createColumnHelper<TeableRecord<WeeklyFields>>();

// Defined outside the component so the array reference is stable across renders
const columns = [
  col.accessor(r => r.fields.SetName ?? '', {
    id: 'name', header: 'Name',
    // Opens the Weekly Sets page on this set alone. It searches for the date because
    // some names are shared or also match other sets. A plain link, because that
    // page only reads its search from the URL when it loads.
    cell: ({ row, getValue }) => {
      const date = row.original.fields.SetDate;
      return date
        ? <a href={`/weekly?q=${encodeURIComponent(date)}`} className="plain-link">{getValue()}</a>
        : getValue();
    },
  }),
  col.accessor(r => r.fields.SetDate ?? '', { id: 'date',  header: 'Year-Set' }),
  col.accessor(r => r.fields.Stamp   ?? 0,  { id: 'stamp', header: () => <RewardHeader /> }),
  col.accessor(r => r.fields.LevelReq ?? '', { id: 'level', header: 'Min Lvl' }),
  col.accessor(r => r.fields.Name1 ?? '', { id: 'frog1', header: 'Frog 1', enableSorting: false }),
  col.accessor(r => r.fields.Name2 ?? '', { id: 'frog2', header: 'Frog 2', enableSorting: false }),
  col.accessor(r => r.fields.Name3 ?? '', { id: 'frog3', header: 'Frog 3', enableSorting: false }),
  col.accessor(r => r.fields.Name4 ?? '', { id: 'frog4', header: 'Frog 4', enableSorting: false }),
  col.accessor(r => r.fields.Name5 ?? '', { id: 'frog5', header: 'Frog 5', enableSorting: false }),
  col.accessor(r => r.fields.Name6 ?? '', { id: 'frog6', header: 'Frog 6', enableSorting: false }),
  col.accessor(r => r.fields.Name7 ?? '', { id: 'frog7', header: 'Frog 7', enableSorting: false }),
  col.accessor(r => r.fields.Name8 ?? '', { id: 'frog8', header: 'Frog 8', enableSorting: false }),
];

// The set's picture, shown after its name when the page asks for it.
const imageColumn = col.display({
  id: 'image',
  header: 'Set',
  cell: ({ row }) => (
    <WeeklySetImage
      setId={row.original.id}
      names={WEEKLY_FROG_FIELDS.flatMap(f => row.original.fields[f] || [])}
    />
  ),
});
const columnsWithImage = [columns[0], imageColumn, ...columns.slice(1)];

type CompletionFilter = 'all' | 'redeemed' | 'unredeemed';
const COMPLETION_FILTERS: MenuOption<CompletionFilter>[] = [
  { value: 'all',        label: 'All Sets' },
  { value: 'redeemed',   label: 'Redeemed Only' },
  { value: 'unredeemed', label: 'Unredeemed Only' },
];

interface WeeklyTableProps {
  // A heading above the table, followed by the number of sets showing.
  title?: ReactNode;
  // Sits at the far end of the heading's row, e.g. an export button. It's given the
  // sets that pass the filters, in the table's order.
  titleAction?: (showing: TeableRecord<WeeklyFields>[]) => ReactNode;
  data: TeableRecord<WeeklyFields>[];
  sorting: SortingState;
  onSortingChange: OnChangeFn<SortingState>;
  globalFilter?: string;
  onGlobalFilterChange?: OnChangeFn<string>;
  pageSize?: number;
  paginate?: boolean;
  // Frog fullnames to highlight in the frog-slot cells (e.g. the focused breed).
  highlightNames?: Set<string>;
  // Adds a column with each set's picture.
  showImages?: boolean;
  // Shown after the page indicator, e.g. "sets".
  countLabel?: string;
}

// Shared weekly-sets table — column layout and rendering live here so the
// Weekly Sets page and the Breed page box stay in sync.
export default function WeeklyTable({
  title,
  titleAction,
  data,
  sorting,
  onSortingChange,
  globalFilter,
  onGlobalFilterChange,
  pageSize = 25,
  paginate = true,
  highlightNames,
  showImages = false,
  countLabel = 'sets',
}: WeeklyTableProps) {
  const auth = useAuth();
  const idToken = auth.user?.id_token;
  const queryClient = useQueryClient();

  // The signed-in user's completed-set ids. Disabled (and the column/filter
  // below hidden entirely) for anonymous visitors — completion is account-bound.
  const completionsQuery = useQuery({
    queryKey: ['weekly-completions'],
    queryFn: () => fetchWeeklyCompletions(idToken!),
    enabled: auth.isAuthenticated && !!idToken,
  });
  const completedIds = useMemo(() => new Set(completionsQuery.data ?? []), [completionsQuery.data]);

  const toggleCompleted = useMutation({
    mutationFn: ({ id, completed }: { id: string; completed: boolean }) =>
      completed ? markWeeklyCompleted(idToken!, id) : clearWeeklyCompleted(idToken!, id),
    onSuccess: updated => queryClient.setQueryData(['weekly-completions'], updated),
  });

  const [completionFilter, setCompletionFilter] = useState<CompletionFilter>('all');

  // Prepend a "completed" checkbox column only when signed in; omitted (not just
  // visually hidden) for anonymous visitors since it can't do anything for them.
  const tableColumns = useMemo(() => {
    const shown = showImages ? columnsWithImage : columns;
    if (!auth.isAuthenticated) return shown;
    const completedColumn = col.accessor(r => (completedIds.has(r.id) ? 1 : 0), {
      id: 'completed',
      header: () => <span title="Redeemed">✓</span>,
      cell: ({ row }) => {
        const done = completedIds.has(row.original.id);
        return (
          <input
            type="checkbox"
            checked={done}
            disabled={toggleCompleted.isPending}
            onChange={() => toggleCompleted.mutate({ id: row.original.id, completed: !done })}
            aria-label={done ? 'Mark set as not redeemed' : 'Mark set as redeemed'}
          />
        );
      },
    });
    return [completedColumn, ...shown];
  }, [showImages, auth.isAuthenticated, completedIds, toggleCompleted]);

  // The sets name their frogs, while the frog pages go by Frog_ID. Names show
  // unlinked until the lookup loads, or if they don't match a frog.
  const { lookup } = useFrogOptions();
  const frogIds = useMemo(() => {
    if (!lookup) return null;
    return frogIdsByName(new Set(data.flatMap(r => WEEKLY_FROG_FIELDS.flatMap(f => r.fields[f] || []))), lookup);
  }, [data, lookup]);

  const visibleData = useMemo(() => {
    if (!auth.isAuthenticated || completionFilter === 'all') return data;
    const wantRedeemed = completionFilter === 'redeemed';
    return data.filter(r => completedIds.has(r.id) === wantRedeemed);
  }, [data, auth.isAuthenticated, completionFilter, completedIds]);

  const table = useReactTable({
    data: visibleData,
    columns: tableColumns,
    state: { sorting, globalFilter },
    onSortingChange,
    onGlobalFilterChange,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    // Only paginate when asked; without this row model getRowModel() returns the
    // full filtered set, so paginate={false} callers see every row.
    getPaginationRowModel: paginate ? getPaginationRowModel() : undefined,
    initialState: { pagination: { pageSize } },
  });

  const { pageIndex } = table.getState().pagination;
  const pageCount = table.getPageCount();
  const filteredCount = table.getFilteredRowModel().rows.length;
  const rows = table.getRowModel().rows;
  const leafColumns = table.getAllLeafColumns();

  // Goes by the unfiltered sets, so a filter that matches nothing can be undone.
  const filterMenu = auth.isAuthenticated && data.length > 0 && (
    <OptionMenu label="Filter weekly sets" options={COMPLETION_FILTERS} value={completionFilter} onChange={setCompletionFilter} />
  );

  return (
    <>
      {title ? (
        <div className="breed-weekly-head">
          <h2 className="breed-weekly-title">
            {title} <span className="breed-weekly-count">({filteredCount})</span>
          </h2>
          {filterMenu}
          {titleAction?.(table.getPrePaginationRowModel().rows.map(r => r.original))}
        </div>
      ) : filterMenu}
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              {table.getFlatHeaders().map(header => (
                <th
                  key={header.id}
                  className={
                    `${header.column.getCanSort() ? 'sortable' : ''} ${header.column.id === 'completed' ? 'weekly-complete-cell' : ''}`
                      .trim() || undefined
                  }
                  onClick={header.column.getToggleSortingHandler()}
                >
                  {flexRender(header.column.columnDef.header, header.getContext())}
                  {header.column.getIsSorted() === 'asc'  && ' ↑'}
                  {header.column.getIsSorted() === 'desc' && ' ↓'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              // Keep the table visible (headers + a blank row) when there are no
              // matches, so an empty result reads as "0 sets" rather than a void.
              <tr className="weekly-empty-row">
                {leafColumns.map(c => (
                  <td key={c.id}>&nbsp;</td>
                ))}
              </tr>
            ) : (
              rows.map(row => (
                <tr key={row.id}>
                  {row.getVisibleCells().map(cell => {
                    const frog = FROG_COL_IDS.has(cell.column.id) ? String(cell.getValue()) : null;
                    const match = frog !== null && highlightNames?.has(frog);
                    const id = frog && frogIds?.get(frog);
                    return (
                      <td
                        key={cell.id}
                        className={match ? 'weekly-frog-match' : cell.column.id === 'completed' ? 'weekly-complete-cell' : undefined}
                      >
                        {/* A plain link, because the Frog page's pickers undo an in-app move to another frog. */}
                        {id
                          ? <a href={frogPath(id)} className="plain-link">{frog}</a>
                          : flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {paginate && (
        <div className="table-pagination">
          <button onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>←</button>
          <span>Page {pageIndex + 1} of {pageCount}</span>
          <button onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>→</button>
          <span className="pagination-count">{filteredCount} {countLabel}</span>
        </div>
      )}
    </>
  );
}
