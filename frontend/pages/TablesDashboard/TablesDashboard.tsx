import { useAction } from '@solidjs/router';
import { batch, getOwner, Show } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { Button } from '#components/Button';
import { ColorBlock } from '#components/ColorBlock';
import { useConfirmModal } from '#components/ConfirmModal';
import { FilterField, FilterWidget } from '#components/FilterWidget';
import { Paginator } from '#components/Paginator';
import { SearchInput } from '#components/SearchInput';
import { type Column, Table } from '#components/Table';
import { TableCreatorModal } from '#components/TableCreatorModal';
import { TextMarquee } from '#components/TextMarquee';
import { Divider } from '#components/Widget';
import { useCopyToClipboard } from '#flib/clipboard';
import { useCan } from '#flib/identity';
import { createResilientAsync } from '#flib/resilientAsync';
import {
  useSearchParamsHref,
  useSearchParamsState,
} from '#flib/searchParamsState';
import { useHandleButtonAction } from '#flib/solidHelpers';
import { actionDeleteTable, queryTables } from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { tablesDashboardSearchState } from '#preloaders/TablesDashboard';
import { useModal } from '#providers/ModalProvider';
import { useToast } from '#providers/ToastProvider';
import { PermissionEnum } from '#shared/permissions';
import type {
  TableQueryMeta,
  Table as TableType,
} from '#shared/types/api/table';
import { shortUUID } from '#shared/utils';
import style from './TablesDashboard.module.scss';

export const TablesDashboard: Component = () => {
  const [, actions] = useToast();
  const [, { open }] = useModal();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    tablesDashboardSearchState,
  );
  const getPageHref = useSearchParamsHref(tablesDashboardSearchState);

  const tables = createResilientAsync(queryMeta, queryTables);

  const deleteTable = useAction(actionDeleteTable);
  const openConfirmModal = useConfirmModal();
  const owner = getOwner();
  const can = useCan();
  const copyToClipboard = useCopyToClipboard();

  const handleCreateTable = () => {
    open({
      props: {
        component: TableCreatorModal,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleOnSort = (sorting: NonNullable<TableQueryMeta['sorting']>) => {
    batch(() => {
      setQueryMeta('sorting', sorting);
      setQueryMeta('pagination', 'offset', 0);
    });
  };

  const handleSearch = (search: string | undefined) => {
    batch(() => {
      setQueryMeta('search', search);
      setQueryMeta('pagination', 'offset', 0);
    });
  };

  const openEditor = (table: TableType) => {
    open({
      props: {
        component: TableCreatorModal,
        table,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleDeleteTable = useHandleButtonAction(
    async (table: TableType) => {
      const confirmed = await openConfirmModal({
        title: 'Delete Table',
        message: 'Delete this table?',
        subject: table.name,
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deleteTable(table.uuid);

      actions.success(`Deleted table: ${table.name}`);
    },
    (err) => {
      console.error('Table deletion error:', err);
      actions.error('Failed to delete table');
    },
  );

  const getActions = (item: TableType) => [
    {
      label: 'Edit',
      symbol: 'edit' as const,
      disabled: !can(PermissionEnum.TABLES_UPDATE),
      onSelect: () => openEditor(item),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled:
        !can(PermissionEnum.TABLES_DELETE) || handleDeleteTable.loading(),
      onSelect: () => handleDeleteTable(item),
    },
  ];

  const columns: Column[] = [
    {
      key: 'uuid',
      cardSlot: 'field',
      header: 'UUID',
      align: 'left',
      width: 9,
      transform: (val: string) => (
        <button
          type="button"
          class={style.uuid}
          title="Copy UUID"
          onClick={() => copyToClipboard(val, `UUID ${val}`)}
        >
          {shortUUID(val)}
        </button>
      ),
    },
    {
      key: 'name',
      cardSlot: 'title',
      header: 'Name',
      align: 'left',
      width: 16,
      sortable: true,
      transform: (val: string) => (
        <TextMarquee class={style.marquee}>{val}</TextMarquee>
      ),
    },
    {
      key: 'alias',
      cardSlot: 'field',
      header: 'Alias',
      align: 'center',
      width: 8,
      sortable: true,
    },
    {
      key: 'location',
      cardSlot: 'field',
      header: 'Location',
      align: 'left',
      width: 16,
      sortable: true,
      transform: (val: string | null) =>
        val ? <TextMarquee class={style.marquee}>{val}</TextMarquee> : null,
    },
    {
      key: 'side1Color',
      cardSlot: 'field',
      header: 'Side 1',
      align: 'center',
      width: 11,
      transform: (val) => <ColorBlock color={val} />,
    },
    {
      key: 'side2Color',
      cardSlot: 'field',
      header: 'Side 2',
      align: 'center',
      width: 11,
      transform: (val) => <ColorBlock color={val} />,
    },
    {
      key: 'description',
      cardSlot: 'wide',
      header: 'Description',
      align: 'left',
      minWidth: 30,
      sortable: true,
      transform: (val: string | null) =>
        isMobile() || !val ? (
          val || null
        ) : (
          <TextMarquee class={style.description}>{val}</TextMarquee>
        ),
    },
    {
      key: 'actions',
      header: '',
      align: 'center',
      width: 6,
      transform: (_, item: TableType) => (
        <ActionMenu label={`${item.name} actions`} items={getActions(item)} />
      ),
    },
  ];

  return (
    <div class={style.outerContainer}>
      <FilterWidget
        active={queryMetaState.search !== undefined}
        onClear={() => handleSearch(undefined)}
        actions={
          <Show when={can(PermissionEnum.TABLES_CREATE)}>
            <Button onClick={handleCreateTable}>Create Table</Button>
          </Show>
        }
      >
        <FilterField label="Search">
          <SearchInput
            ariaLabel="Search tables"
            value={queryMetaState.search}
            onSearch={handleSearch}
          />
        </FilterField>
      </FilterWidget>

      <Paginator
        total={tables.latest?.total ?? 0}
        limit={queryMetaState.pagination.limit}
        offset={queryMetaState.pagination.offset}
        setOffset={(offset) => setQueryMeta('pagination', 'offset', offset)}
        setLimit={(limit) => setQueryMeta('pagination', { limit, offset: 0 })}
        getHref={(offset) =>
          getPageHref({
            ...queryMeta(),
            pagination: { ...queryMetaState.pagination, offset },
          })
        }
      />

      <Divider />

      <div class={style.tableContainer}>
        <Table
          classList={{ [style.table]: true, [style.responsive]: !isMobile() }}
          layout={isMobile() ? 'cards' : 'table'}
          cardFields="collapsed"
          getRowKey={(row: TableType) => row.uuid}
          columns={columns}
          data={tables.latest?.data ?? []}
          sorting={queryMetaState.sorting}
          onSort={handleOnSort}
          onRowClick={can(PermissionEnum.TABLES_UPDATE) ? openEditor : null}
          pending={tables.pending()}
          emptyLabel="No tables yet"
        />
      </div>
    </div>
  );
};

export default TablesDashboard;
