import { useAction } from '@solidjs/router';
import { getOwner } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { Button } from '#components/Button';
import { useConfirmModal } from '#components/ConfirmModal';
import { LeagueCreatorModal } from '#components/LeagueCreatorModal';
import { LeagueLinkModal } from '#components/LeagueLinkModal';
import { LeagueSummary } from '#components/LeagueSummary';
import { Paginator } from '#components/Paginator';
import { type Column, Table } from '#components/Table';
import { TextMarquee } from '#components/TextMarquee';
import { Divider } from '#components/Widget';
import { useCopyToClipboard } from '#flib/clipboard';
import { createResilientAsync } from '#flib/resilientAsync';
import {
  useSearchParamsHref,
  useSearchParamsState,
} from '#flib/searchParamsState';
import { useHandleButtonAction } from '#flib/solidHelpers';
import {
  actionChangeLeague,
  actionDeleteLeague,
  queryActiveLeague,
  queryLeagues,
} from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { adminDashboardSearchState } from '#preloaders/AdminDashboard';
import { useModal } from '#providers/ModalProvider';
import { useToast } from '#providers/ToastProvider';
import type { League } from '#shared/types/api/league';
import { shortUUID } from '#shared/utils';
import style from './AdminDashboard.module.scss';

export const AdminDashboard: Component = () => {
  const [, actions] = useToast();
  const [, { open }] = useModal();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    adminDashboardSearchState,
  );
  const getPageHref = useSearchParamsHref(adminDashboardSearchState);

  const leagues = createResilientAsync(
    () => queryMeta().pagination,
    queryLeagues,
  );
  const activeLeague = createResilientAsync(queryActiveLeague);

  const changeLeague = useAction(actionChangeLeague);
  const deleteLeague = useAction(actionDeleteLeague);
  const openConfirmModal = useConfirmModal();
  const copyToClipboard = useCopyToClipboard();
  const owner = getOwner();

  const isActive = (league: League) => activeLeague()?.uuid === league.uuid;

  const handleCreateLeague = () => {
    open({
      props: {
        component: LeagueCreatorModal,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const openEditor = (league: League) => {
    open({
      props: {
        component: LeagueCreatorModal,
        league,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const openLink = (league: League) => {
    open({
      props: {
        component: LeagueLinkModal,
        league,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleChangeLeague = useHandleButtonAction(
    async (league: League) => {
      const result = await changeLeague(league.uuid);

      actions.success(`Switched to league: ${result.name}`);
    },
    (err) => {
      console.error('League switch error:', err);
      actions.error('Failed to switch league');
    },
  );

  const handleDeleteLeague = useHandleButtonAction(
    async (league: League) => {
      const confirmed = await openConfirmModal({
        title: 'Delete League',
        message: 'Delete this league?',
        subject: league.name,
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deleteLeague(league.uuid);

      actions.success(`Deleted league: ${league.name}`);
    },
    (err) => {
      console.error('League deletion error:', err);
      actions.error('Failed to delete league');
    },
  );

  const getActions = (item: League) => [
    {
      label: 'Switch to',
      symbol: 'swap_horiz' as const,
      disabled: isActive(item) || handleChangeLeague.loading(),
      onSelect: () => handleChangeLeague(item),
    },
    {
      label: 'Get link',
      symbol: 'content_copy' as const,
      onSelect: () => openLink(item),
    },
    {
      label: 'Edit',
      symbol: 'edit' as const,
      onSelect: () => openEditor(item),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled: handleDeleteLeague.loading(),
      onSelect: () => handleDeleteLeague(item),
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
      width: 20,
    },
    {
      key: 'alias',
      cardSlot: 'field',
      header: 'Alias',
      align: 'left',
      width: 10,
    },
    {
      key: 'description',
      cardSlot: 'wide',
      header: 'Description',
      align: 'left',
      minWidth: 30,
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
      transform: (_, item: League) => (
        <ActionMenu label={`${item.name} actions`} items={getActions(item)} />
      ),
    },
  ];

  return (
    <div class={style.outerContainer}>
      <LeagueSummary
        label="Active League"
        league={activeLeague() ?? null}
        pending={activeLeague.pending()}
        actions={<Button onClick={handleCreateLeague}>Create League</Button>}
      />

      <Paginator
        total={leagues.latest?.total ?? 0}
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
          class={style.table}
          layout={isMobile() ? 'cards' : 'table'}
          columns={columns}
          data={leagues.latest?.data ?? []}
          onRowClick={openEditor}
          getRowClassList={(row: League) => ({ [style.active]: isActive(row) })}
          pending={leagues.pending()}
          emptyLabel="No leagues yet"
        />
      </div>
    </div>
  );
};

export default AdminDashboard;
