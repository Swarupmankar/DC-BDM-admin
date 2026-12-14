import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Empty, Loading } from "./bits";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Right-align numbers. */
  align?: "right";
  className?: string;
  /** Hide on narrow screens (below 640px). */
  hideOnMobile?: boolean;
}

/**
 * A plain table that scrolls sideways inside its own box on narrow screens,
 * so the page itself never scrolls sideways.
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading,
  empty,
  onRowClick,
  rowClassName,
  className,
}: {
  columns: Column<T>[];
  rows: T[] | undefined;
  rowKey: (row: T) => string | number;
  loading?: boolean;
  empty?: ReactNode;
  onRowClick?: (row: T) => void;
  rowClassName?: (row: T) => string | undefined;
  className?: string;
}) {
  if (loading && !rows) return <Loading />;
  if (!rows || rows.length === 0) return <Empty>{empty ?? "Nothing here yet."}</Empty>;
  return (
    <div className={cn("w-full overflow-x-auto", className)}>
      <table className="dc-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={cn(c.align === "right" && "r", c.hideOnMobile && "hidden sm:table-cell", c.className)}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} onClick={onRowClick ? () => onRowClick(row) : undefined} className={cn(onRowClick && "cursor-pointer", rowClassName?.(row))}>
              {columns.map((c) => (
                <td key={c.key} className={cn(c.align === "right" && "r", c.hideOnMobile && "hidden sm:table-cell", c.className)}>
                  {c.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Previous / next for paged lists. */
export function Pager({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5 text-[12.5px] text-muted-foreground">
      <span>
        {(page - 1) * limit + 1}–{Math.min(page * limit, total)} of {total}
      </span>
      <div className="flex gap-1">
        <button className="rounded-md border px-2.5 py-1 hover:bg-muted disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <button className="rounded-md border px-2.5 py-1 hover:bg-muted disabled:opacity-40" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}
