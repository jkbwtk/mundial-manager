import { useAction } from '@solidjs/router';
import { batch, getOwner, Show } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { Button } from '#components/Button';
import { ColorBlock } from '#components/ColorBlock';
import { useConfirmModal } from '#components/ConfirmModal';
import { FilterField, FilterWidget } from '#components/FilterWidget';
import { Paginator } from '#components/Paginator';
import { PlayerCreatorModal } from '#components/PlayerCreatorModal';
import { usePlayerProfileModal } from '#components/PlayerProfileModal';
import { usePresenceLogModal } from '#components/PresenceLogModal';
import { SearchInput } from '#components/SearchInput';
import { type Column, Table } from '#components/Table';
import { Divider } from '#components/Widget';
import { useCopyToClipboard } from '#flib/clipboard';
import { useCan } from '#flib/identity';
import { createResilientAsync } from '#flib/resilientAsync';
import {
  useSearchParamsHref,
  useSearchParamsState,
} from '#flib/searchParamsState';
import { useHandleButtonAction } from '#flib/solidHelpers';
import { actionDeletePlayer, queryPlayers } from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { playersDashboardSearchState } from '#preloaders/PlayersDashboard';
import { useModal } from '#providers/ModalProvider';
import { useToast } from '#providers/ToastProvider';
import { PermissionEnum } from '#shared/permissions';
import type { Player, PlayerQueryMeta } from '#shared/types/api/player';
import { shortUUID } from '#shared/utils';
import style from './PlayersDashboard.module.scss';

export const PlayersDashboard: Component = () => {
  const [, actions] = useToast();
  const [, { open }] = useModal();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    playersDashboardSearchState,
  );
  const getPageHref = useSearchParamsHref(playersDashboardSearchState);

  const players = createResilientAsync(queryMeta, queryPlayers);

  const deletePlayer = useAction(actionDeletePlayer);
  const openConfirmModal = useConfirmModal();
  const owner = getOwner();
  const openPlayerProfile = usePlayerProfileModal();
  const openPresenceLog = usePresenceLogModal();
  const can = useCan();
  const copyToClipboard = useCopyToClipboard();

  const handleCreatePlayer = () => {
    open({
      props: {
        component: PlayerCreatorModal,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleOnSort = (sorting: NonNullable<PlayerQueryMeta['sorting']>) => {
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

  const openProfile = (player: Player) => openPlayerProfile(player.uuid);

  const openEditor = (player: Player) => {
    open({
      props: {
        component: PlayerCreatorModal,
        player,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleDeletePlayer = useHandleButtonAction(
    async (player: Player) => {
      const confirmed = await openConfirmModal({
        title: 'Delete Player',
        message: 'Delete this player?',
        subject: player.name,
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deletePlayer(player.uuid);

      actions.success(`Deleted player: ${player.name}`);
    },
    (err) => {
      console.error('Player deletion error:', err);
      actions.error('Failed to delete player');
    },
  );

  const getActions = (item: Player) => [
    {
      label: 'Profile',
      symbol: 'visibility' as const,
      onSelect: () => openProfile(item),
    },
    {
      label: 'Presence',
      symbol: 'groups' as const,
      disabled: !can(PermissionEnum.STATS_READ),
      onSelect: () => openPresenceLog(item.uuid),
    },
    {
      label: 'Edit',
      symbol: 'edit' as const,
      disabled: !can(PermissionEnum.PLAYERS_UPDATE),
      onSelect: () => openEditor(item),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled:
        !can(PermissionEnum.PLAYERS_DELETE) || handleDeletePlayer.loading(),
      onSelect: () => handleDeletePlayer(item),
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
      key: 'alias',
      cardSlot: 'field',
      header: 'Alias',
      align: 'center',
      width: 10,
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
      key: 'disabled',
      cardSlot: 'field',
      header: 'Disabled',
      align: 'center',
      width: 10,
      sortable: true,
      transform: (val) => (val ? 'Yes' : <span class={style.dim}>No</span>),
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
      transform: (_, item: Player) => (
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
          <Show when={can(PermissionEnum.PLAYERS_CREATE)}>
            <Button onClick={handleCreatePlayer}>Create Player</Button>
          </Show>
        }
      >
        <FilterField label="Search">
          <SearchInput
            ariaLabel="Search players"
            value={queryMetaState.search}
            onSearch={handleSearch}
          />
        </FilterField>
      </FilterWidget>

      <Paginator
        total={players.latest?.total ?? 0}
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
          data={players.latest?.data ?? []}
          sorting={queryMetaState.sorting}
          onSort={handleOnSort}
          onRowClick={openProfile}
          getRowClassList={(row: Player) => ({
            [style.disabled]: row.disabled,
          })}
          pending={players.pending()}
          emptyLabel="No players yet"
        />
      </div>
    </div>
  );
};

export default PlayersDashboard;
