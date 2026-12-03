import { useAction } from '@solidjs/router';
import { batch, getOwner, Show } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { Button } from '#components/Button';
import { useConfirmModal } from '#components/ConfirmModal';
import { Paginator } from '#components/Paginator';
import { SeasonCreatorModal } from '#components/SeasonCreatorModal';
import { SeasonProgress } from '#components/SeasonProgress';
import { type Column, Table } from '#components/Table';
import { Divider } from '#components/Widget';
import { useCopyToClipboard } from '#flib/clipboard';
import { useCan } from '#flib/identity';
import { useLeagueTimeZone } from '#flib/leagueTimeZone';
import { createResilientAsync } from '#flib/resilientAsync';
import {
  useSearchParamsHref,
  useSearchParamsState,
} from '#flib/searchParamsState';
import { useHandleButtonAction } from '#flib/solidHelpers';
import {
  actionDeleteSeason,
  queryCurrentSeason,
  querySeasons,
} from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { seasonsDashboardSearchState } from '#preloaders/SeasonsDashboard';
import { useModal } from '#providers/ModalProvider';
import { useToast } from '#providers/ToastProvider';
import { PermissionEnum } from '#shared/permissions';
import { formatDate } from '#shared/timeUtils';
import type { Season, SeasonQueryMeta } from '#shared/types/api/season';
import { shortUUID } from '#shared/utils';
import style from './SeasonsDashboard.module.scss';

export const SeasonsDashboard: Component = () => {
  const timeZone = useLeagueTimeZone();
  const [, actions] = useToast();
  const [, { open }] = useModal();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    seasonsDashboardSearchState,
  );
  const getPageHref = useSearchParamsHref(seasonsDashboardSearchState);

  const seasons = createResilientAsync(queryMeta, querySeasons);
  const currentSeason = createResilientAsync(queryCurrentSeason);

  const deleteSeason = useAction(actionDeleteSeason);
  const openConfirmModal = useConfirmModal();
  const owner = getOwner();
  const can = useCan();
  const copyToClipboard = useCopyToClipboard();

  const handleCreateSeason = () => {
    open({
      props: {
        component: SeasonCreatorModal,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleOnSort = (sorting: NonNullable<SeasonQueryMeta['sorting']>) => {
    batch(() => {
      setQueryMeta('sorting', sorting);
      setQueryMeta('pagination', 'offset', 0);
    });
  };

  const openEditor = (season: Season) => {
    open({
      props: {
        component: SeasonCreatorModal,
        season,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleDeleteSeason = useHandleButtonAction(
    async (season: Season) => {
      const confirmed = await openConfirmModal({
        title: 'Delete Season',
        message: 'Delete this season?',
        subject: season.name,
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deleteSeason(season.uuid);

      actions.success(`Deleted season: ${season.name}`);
    },
    (err) => {
      console.error('Season deletion error:', err);
      actions.error('Failed to delete season');
    },
  );

  const getActions = (item: Season) => [
    {
      label: 'Edit',
      symbol: 'edit' as const,
      disabled: !can(PermissionEnum.SEASONS_UPDATE),
      onSelect: () => openEditor(item),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled:
        !can(PermissionEnum.SEASONS_DELETE) || handleDeleteSeason.loading(),
      onSelect: () => handleDeleteSeason(item),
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
      sortable: true,
    },
    {
      key: 'startDate',
      cardSlot: 'head',
      header: 'Start Date',
      align: 'center',
      width: 14,
      sortable: true,
      transform: (val: Date) => formatDate(val, timeZone()),
    },
    {
      key: 'endDate',
      cardSlot: 'head',
      header: 'End Date',
      align: 'center',
      width: 14,
      sortable: true,
      transform: (val: Date) => formatDate(val, timeZone()),
    },
    {
      key: 'spacer',
      cardSlot: 'hidden',
      header: '',
      align: 'center',
      transform: () => '',
    },
    {
      key: 'actions',
      header: '',
      align: 'center',
      width: 6,
      transform: (_, item: Season) => (
        <ActionMenu label={`${item.name} actions`} items={getActions(item)} />
      ),
    },
  ];

  return (
    <div class={style.outerContainer}>
      <SeasonProgress
        actions={
          <Show when={can(PermissionEnum.SEASONS_CREATE)}>
            <Button onClick={handleCreateSeason}>Create Season</Button>
          </Show>
        }
      />

      <Paginator
        total={seasons.latest?.total ?? 0}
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
          data={seasons.latest?.data ?? []}
          sorting={queryMetaState.sorting}
          onSort={handleOnSort}
          onRowClick={can(PermissionEnum.SEASONS_UPDATE) ? openEditor : null}
          getRowClassList={(row: Season) => ({
            [style.current]: row.uuid === currentSeason()?.uuid,
          })}
          pending={seasons.pending()}
          emptyLabel="No seasons yet"
        />
      </div>
    </div>
  );
};
export default SeasonsDashboard;
