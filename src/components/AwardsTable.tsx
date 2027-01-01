import { useState } from 'react';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, createColumnHelper, flexRender, type SortingState,
} from '@tanstack/react-table';
import type { AwardFields, TeableRecord } from '../api/teable';
import { useFrogOptions } from '../hooks/useFrogOptions';
import { formatNum } from '../utils/format';
import { frogNameFromId, frogPath } from '../utils/frogIds';

// Shortened to one line until opened; it mostly repeats the associated frogs.
function Description({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const label = open ? 'Shorten description' : 'Show full description';
  return (
    <div className={`award-description${open ? ' is-open' : ''}`}>
      <span>{text}</span>
      <button type="button" aria-expanded={open} aria-label={label} title={label} onClick={() => setOpen(!open)}>▾</button>
    </div>
  );
}

const col = createColumnHelper<TeableRecord<AwardFields>>();

const baseColumns = [
  col.accessor(r => r.fields.awardNumber ?? 0, { id: 'number', header: 'Number' }),
  col.accessor(r => r.fields.awardName ?? '', { id: 'name', header: 'Name' }),
  col.accessor(r => r.fields.awardDescription ?? '', { id: 'description', header: 'Description', enableSorting: false, cell: c => <Description text={c.getValue()} /> }),
  col.accessor(r => r.fields.awardXP, {
    id: 'reward', header: 'Reward', cell: c => (c.getValue() == null ? '—' : `${formatNum(c.getValue())} XP`),
  }),
];

// The game's awards. The associated frogs follow the other columns, one to a cell
// as in the weekly table, under a single header. `highlightIds` are the record
// ids of the frogs to pick out among them.
export default function AwardsTable({ data, highlightIds }: { data: TeableRecord<AwardFields>[]; highlightIds?: Set<string> }) {
  const [sorting, setSorting] = useState<SortingState>([{ id: 'number', desc: false }]);
  const { lookup } = useFrogOptions();
  const table = useReactTable({
    data,
    columns: baseColumns,
    state: { sorting },
    getRowId: r => r.id,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  const rows = table.getRowModel().rows;
  const frogCells = Math.max(1, ...data.map(r => r.fields.awardFrogs?.length ?? 0));

  return (
    <div className="table-wrapper">
      <table>
        <thead>
          <tr>
            {table.getFlatHeaders().map(header => (
              <th
                key={header.id}
                className={header.column.getCanSort() ? 'sortable' : undefined}
                onClick={header.column.getToggleSortingHandler()}
              >
                {flexRender(header.column.columnDef.header, header.getContext())}
                {header.column.getIsSorted() === 'asc'  && ' ↑'}
                {header.column.getIsSorted() === 'desc' && ' ↓'}
              </th>
            ))}
            <th colSpan={frogCells}>Associated Frogs</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            // A blank row, as in the weekly table, so no matches reads as "0 awards".
            <tr className="weekly-empty-row">
              {table.getAllLeafColumns().map(c => <td key={c.id}>&nbsp;</td>)}
              <td />
            </tr>
          ) : rows.map(row => (
            <tr key={row.id}>
              {row.getVisibleCells().map(cell => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
              ))}
              {Array.from({ length: frogCells }, (_, i) => {
                const frog = row.original.fields.awardFrogs?.[i];
                return (
                  <td key={i} className={frog && highlightIds?.has(frog.id) ? 'weekly-frog-match' : undefined}>
                    {/* A plain link, because the Frog page's pickers undo an in-app move to another frog. */}
                    {frog?.title && <a href={frogPath(frog.title)} className="plain-link">{frogNameFromId(frog.title, lookup)}</a>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
