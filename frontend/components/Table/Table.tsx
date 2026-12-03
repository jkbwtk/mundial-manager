import { A } from '@solidjs/router';
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  type JSX,
  mergeProps,
  on,
  onMount,
  Show,
  splitProps,
} from 'solid-js';
import { MaterialSymbol } from '#components/MaterialSymbol';
import type { SupportedMaterialSymbol } from '#shared/materialSymbols';
import type { RequiredDefaults } from '#shared/utils';
import style from './Table.module.scss';

export type TableCardSlot =
  | 'head'
  | 'title'
  | 'field'
  | 'wide'
  | 'actions'
  | 'hidden';

export type TableLayout = 'table' | 'cards';

export type TableCardFields = 'grid' | 'collapsed';

export type Column<T = string> = {
  key: T;
  header: string | (() => JSX.Element);
  minWidth?: number | 'auto';
  width?: number | 'auto';
  maxWidth?: number | 'auto';
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
  cardSlot?: TableCardSlot | null;
  // biome-ignore lint/suspicious/noExplicitAny: yeah
  transform?: ((value: any, row: any) => JSX.Element) | null;
};

export interface TableSorting<S extends string = string> {
  field: S;
  direction: 'asc' | 'desc';
}

export type TableBaseProps<
  S extends string = string,
  R extends Record<string, unknown> = Record<string, unknown>,
> = {
  columns: Column[];
  data: R[];
  sorting?: TableSorting<S> | null;
  onSort?: (sorting: TableSorting<S>) => void;
  onRowClick?: ((row: R) => void) | null;
  getRowHref?: ((row: R) => string) | null;
  getRowLabel?: ((row: R) => string) | null;
  getRowClassList?: ((row: R) => Record<string, boolean>) | null;
  emptyLabel?: JSX.Element;
  pending?: boolean;
  layout?: TableLayout;
  cardFields?: TableCardFields;
  getGroupKey?: ((row: R) => string) | null;
  getRowKey?: ((row: R) => unknown) | null;
};

export interface TableProps<
  S extends string = string,
  R extends Record<string, unknown> = Record<string, unknown>,
> extends Omit<JSX.HTMLAttributes<HTMLTableElement>, 'children'>,
    TableBaseProps<S, R> {}

interface TableColumnEntry {
  column: Column;
  isLast: boolean;
  slot: TableCardSlot;
  isRight: boolean;
}

export const TABLE_SSR_ROW_LIMIT = 50;

const defaultColumn: RequiredDefaults<Column> = {
  align: 'left',
  minWidth: 'auto',
  width: 'auto',
  maxWidth: 'auto',
  sortable: false,
  cardSlot: null,
  transform: null,
};

const defaultProps: RequiredDefaults<TableBaseProps> = {
  sorting: null,
  onSort: () => {},
  onRowClick: null,
  getRowHref: null,
  getRowLabel: null,
  getRowClassList: null,
  emptyLabel: 'Nothing here yet',
  pending: false,
  layout: 'table',
  cardFields: 'grid',
  getGroupKey: null,
  getRowKey: null,
};

const TABLE_INTERACTIVE_SELECTOR = 'a, button, input, select, textarea, label';

function getTableCardSlot(column: Column, index: number): TableCardSlot {
  if (column.cardSlot) return column.cardSlot;
  if (column.key === 'actions') return 'actions';
  if (index === 0) return 'title';

  return 'field';
}

function getTableHeaderWidth(header: Column['header']): number {
  return typeof header === 'function' ? 2 : header.length;
}

function isTableInteractiveTarget(ev: Event, row: Element): boolean {
  for (const node of ev.composedPath()) {
    if (node === row) return false;
    if (node instanceof Element && node.matches(TABLE_INTERACTIVE_SELECTOR)) {
      return true;
    }
  }

  return false;
}

export const Table = <
  S extends string = string,
  R extends Record<string, unknown> = Record<string, unknown>,
>(
  userProps: TableProps<S, R>,
): JSX.Element => {
  const mergedProps = mergeProps(defaultProps, userProps);
  const [props, tableProps] = splitProps(mergedProps, [
    'columns',
    'data',
    'sorting',
    'onSort',
    'onRowClick',
    'getRowHref',
    'getRowLabel',
    'getRowClassList',
    'emptyLabel',
    'pending',
    'layout',
    'cardFields',
    'getGroupKey',
    'getRowKey',
    'class',
    'classList',
  ]);

  const [sorting, setSorting] = createSignal(props.sorting ?? null);
  const [mounted, setMounted] = createSignal(false);
  const [expanded, setExpanded] = createSignal(new Set<unknown>());

  const rows = () =>
    mounted() ? props.data : props.data.slice(0, TABLE_SSR_ROW_LIMIT);

  onMount(() => setMounted(true));

  createEffect(
    on(
      () => props.sorting,
      (current) => setSorting(current ?? null),
      { defer: true },
    ),
  );

  const columnEntries = createMemo((): TableColumnEntry[] => {
    let fieldIndex = 0;

    return props.columns.map((column, index) => {
      const slot = getTableCardSlot(column, index);
      const isRight = slot === 'field' && fieldIndex % 2 === 1;

      if (slot === 'field') fieldIndex += 1;

      return {
        column,
        isLast: index === props.columns.length - 1,
        slot,
        isRight,
      };
    });
  });

  const isCards = () => props.layout === 'cards';

  const isLinked = () => props.getRowHref !== null;

  const columnSpan = () => props.columns.length + (isLinked() ? 1 : 0);

  const isCollapsible = () => isCards() && props.cardFields === 'collapsed';

  const fieldEntries = () =>
    columnEntries().filter(
      (entry) => entry.slot === 'field' || entry.slot === 'wide',
    );

  const getLabelWidth = (filter: (entry: TableColumnEntry) => boolean) =>
    Math.max(
      0,
      ...fieldEntries()
        .filter(filter)
        .map((entry) => getTableHeaderWidth(entry.column.header)),
    );

  const getRowKey = (row: R) => props.getRowKey?.(row) ?? row;

  const isExpanded = (row: R) => expanded().has(getRowKey(row));

  const toggleExpanded = (row: R) => {
    const next = new Set(expanded());
    const key = getRowKey(row);

    if (next.has(key)) {
      next.delete(key);
    } else {
      next.add(key);
    }

    setExpanded(next);
  };

  const getGroupLabel = (index: number) => {
    if (props.getGroupKey === null) return null;

    const list = rows();
    const row = list[index];
    const previous = list[index - 1];

    if (row === undefined) return null;

    const key = props.getGroupKey(row);

    if (previous !== undefined && props.getGroupKey(previous) === key) {
      return null;
    }

    return key;
  };

  const sortSymbol = (): SupportedMaterialSymbol => {
    switch (sorting()?.direction) {
      case 'asc':
        return 'arrow_upward';

      case 'desc':
        return 'arrow_downward';

      default:
        return 'swap_vert';
    }
  };

  const handleRowClick = (
    ev: MouseEvent & { currentTarget: HTMLTableRowElement },
    row: R,
  ) => {
    if (props.onRowClick === null) return;
    if (isTableInteractiveTarget(ev, ev.currentTarget)) return;

    props.onRowClick(row);
  };

  const handleRowKeyDown = (
    ev: KeyboardEvent & { currentTarget: HTMLTableRowElement },
    row: R,
  ) => {
    if (props.onRowClick === null || isLinked()) return;
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (ev.target !== ev.currentTarget) return;

    ev.preventDefault();
    props.onRowClick(row);
  };

  const handleSort = (column: Column) => {
    if (!!column.sortable === false) {
      return;
    }

    const current = sorting();
    const next: TableSorting<S> = {
      field: column.key as S,
      direction:
        current?.direction === 'asc' && current.field === column.key
          ? 'desc'
          : 'asc',
    };

    setSorting(next);
    props.onSort(next);
  };

  return (
    <table
      {...tableProps}
      aria-busy={props.pending}
      style={{
        '--card-label-width': getLabelWidth(
          (entry) => entry.slot === 'field' && !entry.isRight,
        ),
        '--card-label-width-right': getLabelWidth((entry) => entry.isRight),
        '--card-label-width-wide': getLabelWidth(
          (entry) => entry.slot === 'wide',
        ),
      }}
      classList={{
        [style.table]: true,
        [style.cards]: isCards(),
        [style.collapsible]: isCollapsible(),
        [style.pending]: props.pending,

        [props.class ?? '']: !!props.class,
        ...(props.classList ?? {}),
      }}
    >
      <thead>
        <tr>
          <For each={columnEntries()}>
            {({ column, isLast }) => {
              return (
                <th
                  style={{
                    '--min-width': column.minWidth ?? defaultColumn.minWidth,
                    '--width': column.width ?? defaultColumn.width,
                    '--max-width': column.maxWidth ?? defaultColumn.maxWidth,
                  }}
                  classList={{
                    [style.valignBottom]: true,
                    [style.sortable]: column.sortable,
                    [style.alignLeft]: column.align === 'left',
                    [style.alignCenter]: column.align === 'center',
                    [style.alignRight]: column.align === 'right',
                    [style.verticalBorder]: !isLast,
                    [`data-column-${column.key}`]: true,
                  }}
                  onClick={() => handleSort(column)}
                >
                  {typeof column.header === 'function'
                    ? column.header()
                    : column.header}

                  <Show
                    when={
                      column.sortable &&
                      (sorting() === null || sorting()?.field === column.key)
                    }
                  >
                    <MaterialSymbol symbol={sortSymbol()} interactive={true} />
                  </Show>
                </th>
              );
            }}
          </For>
        </tr>
      </thead>

      <tbody>
        <Show when={rows().length === 0}>
          <tr class={style.emptyRow}>
            <td colSpan={columnSpan()}>{props.emptyLabel}</td>
          </tr>
        </Show>

        <For each={rows()}>
          {(row, rowIndex) => (
            <>
              <Show when={getGroupLabel(rowIndex())}>
                {(label) => (
                  <tr class={style.groupRow}>
                    <th colSpan={columnSpan()} scope="colgroup">
                      {label()}
                    </th>
                  </tr>
                )}
              </Show>

              <tr
                tabIndex={
                  props.onRowClick === null || isLinked() ? undefined : 0
                }
                classList={{
                  [style.row]: true,
                  [style.clickable]: props.onRowClick !== null || isLinked(),
                  [style.linked]: isLinked(),
                  [style.expanded]: isCollapsible() && isExpanded(row),
                  [`data-row-${rowIndex()}`]: true,
                  ...(props.getRowClassList?.(row) ?? {}),
                }}
                onClick={(ev) => handleRowClick(ev, row)}
                onKeyDown={(ev) => handleRowKeyDown(ev, row)}
              >
                <Show when={isCollapsible() && fieldEntries().length > 0}>
                  <td class={style.cardToggle}>
                    <button
                      type="button"
                      aria-expanded={isExpanded(row)}
                      onClick={() => toggleExpanded(row)}
                    >
                      {isExpanded(row) ? (
                        <>
                          <MaterialSymbol
                            symbol="keyboard_arrow_up"
                            color="primary"
                          />
                          less
                        </>
                      ) : (
                        <>
                          <MaterialSymbol
                            symbol="keyboard_arrow_down"
                            color="primary"
                          />
                          {fieldEntries().length} more
                        </>
                      )}
                    </button>
                  </td>
                </Show>

                <For each={columnEntries()}>
                  {({ column, isLast, slot, isRight }) => {
                    const value = column.transform
                      ? column.transform(row[column.key], row)
                      : (row[column.key] as JSX.Element);
                    const content = value ?? (
                      <span class={style.placeholder}>-</span>
                    );

                    return (
                      <td
                        classList={{
                          [style.valignTop]: true,
                          [style.alignLeft]: column.align === 'left',
                          [style.alignCenter]: column.align === 'center',
                          [style.alignRight]: column.align === 'right',
                          [style.sortable]: column.sortable,
                          [style.verticalBorder]: !isLast,
                          [style.slotHead]: slot === 'head',
                          [style.slotTitle]: slot === 'title',
                          [style.slotField]:
                            slot === 'field' || slot === 'wide',
                          [style.slotWide]: slot === 'wide',
                          [style.slotRight]: isRight,
                          [style.slotActions]: slot === 'actions',
                          [style.slotHidden]: slot === 'hidden',
                          [`data-column-${column.key}`]: true,
                        }}
                      >
                        <Show
                          when={
                            isCards() && (slot === 'field' || slot === 'wide')
                          }
                        >
                          <span class={style.cellLabel}>
                            {typeof column.header === 'function'
                              ? column.header()
                              : column.header}
                          </span>
                        </Show>

                        {content}
                      </td>
                    );
                  }}
                </For>

                <Show when={props.getRowHref}>
                  {(getRowHref) => (
                    <td class={style.rowLinkCell}>
                      <A
                        class={style.rowLink}
                        href={getRowHref()(row)}
                        aria-label={props.getRowLabel?.(row)}
                      />
                    </td>
                  )}
                </Show>
              </tr>
            </>
          )}
        </For>
      </tbody>
    </table>
  );
};
