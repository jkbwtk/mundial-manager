import { useAction } from '@solidjs/router';
import { batch, getOwner, Show } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { BallCreatorModal } from '#components/BallCreatorModal';
import { Button } from '#components/Button';
import { ColorBlock } from '#components/ColorBlock';
import { useConfirmModal } from '#components/ConfirmModal';
import { FilterField, FilterWidget } from '#components/FilterWidget';
import { Paginator } from '#components/Paginator';
import { SearchInput } from '#components/SearchInput';
import { type Column, Table } from '#components/Table';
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
import { actionDeleteBall, queryBalls } from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { ballsDashboardSearchState } from '#preloaders/BallsDashboard';
import { useModal } from '#providers/ModalProvider';
import { useToast } from '#providers/ToastProvider';
import { PermissionEnum } from '#shared/permissions';
import type { Ball, BallQueryMeta } from '#shared/types/api/ball';
import { shortUUID } from '#shared/utils';
import style from './BallsDashboard.module.scss';

export const BallsDashboard: Component = () => {
  const [, actions] = useToast();
  const [, { open }] = useModal();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    ballsDashboardSearchState,
  );
  const getPageHref = useSearchParamsHref(ballsDashboardSearchState);

  const balls = createResilientAsync(queryMeta, queryBalls);

  const deleteBall = useAction(actionDeleteBall);
  const openConfirmModal = useConfirmModal();
  const owner = getOwner();
  const can = useCan();
  const copyToClipboard = useCopyToClipboard();

  const handleCreateBall = () => {
    open({
      props: {
        component: BallCreatorModal,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleOnSort = (sorting: NonNullable<BallQueryMeta['sorting']>) => {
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

  const openEditor = (ball: Ball) => {
    open({
      props: {
        component: BallCreatorModal,
        ball,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleDeleteBall = useHandleButtonAction(
    async (ball: Ball) => {
      const confirmed = await openConfirmModal({
        title: 'Delete Ball',
        message: 'Delete this ball?',
        subject: ball.name,
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deleteBall(ball.uuid);

      actions.success(`Deleted ball: ${ball.name}`);
    },
    (err) => {
      console.error('Ball deletion error:', err);
      actions.error('Failed to delete ball');
    },
  );

  const getActions = (item: Ball) => [
    {
      label: 'Edit',
      symbol: 'edit' as const,
      disabled: !can(PermissionEnum.BALLS_UPDATE),
      onSelect: () => openEditor(item),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled: !can(PermissionEnum.BALLS_DELETE) || handleDeleteBall.loading(),
      onSelect: () => handleDeleteBall(item),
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
      key: 'color',
      cardSlot: 'field',
      header: 'Color',
      align: 'center',
      width: 11,
      sortable: true,
      transform: (val) => <ColorBlock color={val} />,
    },
    {
      key: 'diameter',
      cardSlot: 'field',
      header: 'Diameter',
      align: 'right',
      width: 11,
      sortable: true,
      transform: (val) => (val ? `${val} mm` : null),
    },
    {
      key: 'weight',
      cardSlot: 'field',
      header: 'Weight',
      align: 'right',
      width: 9,
      sortable: true,
      transform: (val) => (val ? `${val} g` : null),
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
      transform: (_, item: Ball) => (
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
          <Show when={can(PermissionEnum.BALLS_CREATE)}>
            <Button onClick={handleCreateBall}>Create Ball</Button>
          </Show>
        }
      >
        <FilterField label="Search">
          <SearchInput
            ariaLabel="Search balls"
            value={queryMetaState.search}
            onSearch={handleSearch}
          />
        </FilterField>
      </FilterWidget>

      <Paginator
        total={balls.latest?.total ?? 0}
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
          getRowKey={(row: Ball) => row.uuid}
          columns={columns}
          data={balls.latest?.data ?? []}
          sorting={queryMetaState.sorting}
          onSort={handleOnSort}
          onRowClick={can(PermissionEnum.BALLS_UPDATE) ? openEditor : null}
          pending={balls.pending()}
          emptyLabel="No balls yet"
        />
      </div>
    </div>
  );
};

export default BallsDashboard;
