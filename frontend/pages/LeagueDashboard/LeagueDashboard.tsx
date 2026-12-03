import { useAction } from '@solidjs/router';
import { getOwner, Show } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { Button } from '#components/Button';
import { ColorBlock } from '#components/ColorBlock';
import { useConfirmModal } from '#components/ConfirmModal';
import { FilterField, FilterWidget } from '#components/FilterWidget';
import { GoalTypeCreatorModal } from '#components/GoalTypeCreatorModal';
import { LeagueSettingsModal } from '#components/LeagueSettingsModal';
import { LeagueSummary } from '#components/LeagueSummary';
import { SearchInput } from '#components/SearchInput';
import { type Column, Table } from '#components/Table';
import { TextMarquee } from '#components/TextMarquee';
import { Divider } from '#components/Widget';
import { useCopyToClipboard } from '#flib/clipboard';
import { useCan } from '#flib/identity';
import { createResilientAsync } from '#flib/resilientAsync';
import { useSearchParamsState } from '#flib/searchParamsState';
import { useHandleButtonAction } from '#flib/solidHelpers';
import {
  actionDeleteGoalType,
  queryActiveLeague,
  queryGoalTypes,
} from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { leagueDashboardSearchState } from '#preloaders/LeagueDashboard';
import { useModal } from '#providers/ModalProvider';
import { useToast } from '#providers/ToastProvider';
import { formatGoalTypeLabel, sortGoalTypeTree } from '#shared/goalTypes';
import { PermissionEnum } from '#shared/permissions';
import type { GoalType } from '#shared/types/api/goalType';
import { League } from '#shared/types/api/league';
import { shortUUID } from '#shared/utils';
import style from './LeagueDashboard.module.scss';

export const LeagueDashboard: Component = () => {
  const [, actions] = useToast();
  const [, { open }] = useModal();
  const can = useCan();
  const copyToClipboard = useCopyToClipboard();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    leagueDashboardSearchState,
  );

  const league = createResilientAsync(queryActiveLeague);
  const goalTypes = createResilientAsync(queryMeta, queryGoalTypes);

  const deleteGoalType = useAction(actionDeleteGoalType);
  const openConfirmModal = useConfirmModal();
  const owner = getOwner();

  const isSearching = () => queryMetaState.search !== undefined;

  const rows = () => {
    const data = goalTypes.latest?.data ?? [];

    return isSearching() ? data : sortGoalTypeTree(data);
  };

  const handleSearch = (search: string | undefined) =>
    setQueryMeta('search', search);

  const handleEditLeague = () => {
    const current = League.safeParse(league());

    if (!current.success) return;

    open({
      props: {
        component: LeagueSettingsModal,
        league: current.data,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleCreateGoalType = () => {
    open({
      props: {
        component: GoalTypeCreatorModal,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const openEditor = (goalType: GoalType) => {
    open({
      props: {
        component: GoalTypeCreatorModal,
        goalType,
      },
      owner,
      closeOnBackgroundClick: false,
    });
  };

  const handleDeleteGoalType = useHandleButtonAction(
    async (goalType: GoalType) => {
      const confirmed = await openConfirmModal({
        title: 'Delete Goal Type',
        message: 'Delete this goal type?',
        subject: goalType.name,
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deleteGoalType(goalType.uuid);

      actions.success(`Deleted goal type: ${goalType.name}`);
    },
    (err) => {
      console.error('Goal type deletion error:', err);
      actions.error('Failed to delete goal type');
    },
  );

  const getActions = (item: GoalType) => [
    {
      label: 'Edit',
      symbol: 'edit' as const,
      disabled: !can(PermissionEnum.GOAL_TYPES_UPDATE),
      onSelect: () => openEditor(item),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled:
        !can(PermissionEnum.GOAL_TYPES_DELETE) ||
        handleDeleteGoalType.loading(),
      onSelect: () => handleDeleteGoalType(item),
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
      width: 22,
      transform: (_, item: GoalType) => (
        <TextMarquee class={style.marquee}>
          {`${item.parentUuid && !isSearching() ? '└ ' : ''}${formatGoalTypeLabel(item)}`}
        </TextMarquee>
      ),
    },
    {
      key: 'key',
      cardSlot: 'field',
      header: 'Key',
      align: 'left',
      width: 22,
    },
    {
      key: 'color',
      cardSlot: 'field',
      header: 'Color',
      align: 'center',
      width: 7,
      transform: (val) => (val ? <ColorBlock color={val} /> : null),
    },
    {
      key: 'stylePoints',
      cardSlot: 'field',
      header: 'Style',
      align: 'right',
      width: 7,
      transform: (val: number) => (
        <span classList={{ [style.dim]: val === 0 }}>{val}</span>
      ),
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
      transform: (_, item: GoalType) => (
        <ActionMenu label={`${item.name} actions`} items={getActions(item)} />
      ),
    },
  ];

  return (
    <div class={style.outerContainer}>
      <LeagueSummary
        label="League"
        league={league() ?? null}
        pending={league.pending()}
        actions={
          <Show when={can(PermissionEnum.LEAGUE_SETTINGS_UPDATE)}>
            <Button onClick={handleEditLeague}>Edit League</Button>
          </Show>
        }
      />

      <FilterWidget
        active={isSearching()}
        onClear={() => handleSearch(undefined)}
        actions={
          <Show when={can(PermissionEnum.GOAL_TYPES_CREATE)}>
            <Button onClick={handleCreateGoalType}>Create Goal Type</Button>
          </Show>
        }
      >
        <FilterField label="Search">
          <SearchInput
            ariaLabel="Search goal types"
            value={queryMetaState.search}
            onSearch={handleSearch}
          />
        </FilterField>
      </FilterWidget>

      <Divider />

      <div class={style.tableContainer}>
        <Table
          classList={{ [style.table]: true, [style.responsive]: !isMobile() }}
          layout={isMobile() ? 'cards' : 'table'}
          cardFields="collapsed"
          getRowKey={(row: GoalType) => row.uuid}
          columns={columns}
          data={rows()}
          onRowClick={can(PermissionEnum.GOAL_TYPES_UPDATE) ? openEditor : null}
          pending={goalTypes.pending()}
          emptyLabel={
            isSearching()
              ? 'No goal types match the search'
              : 'No goal types yet'
          }
        />
      </div>
    </div>
  );
};

export default LeagueDashboard;
