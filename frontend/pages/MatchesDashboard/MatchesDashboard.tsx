import { revalidate, useNavigate } from '@solidjs/router';
import { batch, createEffect, createMemo, on, Show } from 'solid-js';
import { reconcile } from 'solid-js/store';
import { ActionMenu } from '#components/ActionMenu';
import { Button } from '#components/Button';
import { DesktopOnly } from '#components/DesktopOnly';
import { LiveMatchClock } from '#components/LiveMatches';
import { useMatchCreatorModal } from '#components/MatchCreatorModal';
import { MatchFilterWidget } from '#components/MatchFilterWidget';
import { MatchSideLabel } from '#components/MatchSideLabel';
import { useMatchSummaryModal } from '#components/MatchSummaryModal';
import { Paginator } from '#components/Paginator';
import { useSessionPresenceModal } from '#components/SessionPresenceModal';
import { type Column, Table } from '#components/Table';
import { TextMarquee } from '#components/TextMarquee';
import { Divider } from '#components/Widget';
import { useActiveMatches } from '#flib/activeMatches';
import { useCopyToClipboard } from '#flib/clipboard';
import {
  useBallLookup,
  usePlayerLookup,
  useSeasonLookup,
  useTableLookup,
} from '#flib/entityLookup';
import { useCan } from '#flib/identity';
import { useLeagueTimeZone } from '#flib/leagueTimeZone';
import { useDeleteMatch } from '#flib/matchActions';
import { createResilientAsync } from '#flib/resilientAsync';
import {
  useSearchParamsHref,
  useSearchParamsState,
} from '#flib/searchParamsState';
import { queryMatches } from '#flib/trpcCalls';
import { isMobile } from '#flib/utils';
import { matchesDashboardSearchState } from '#preloaders/MatchesDashboard';
import {
  formatExactStartTime,
  formatKnownStartDate,
  getExactStartDate,
  getKnownStartDate,
} from '#shared/matchLabels';
import { getMatchWinningSide } from '#shared/matchTimeline';
import { PermissionEnum } from '#shared/permissions';
import { formatDuration } from '#shared/timeUtils';
import type {
  Match,
  MatchFilters,
  MatchQueryMeta,
  MatchStatus,
} from '#shared/types/api/match';
import { shortUUID } from '#shared/utils';
import style from './MatchesDashboard.module.scss';

const MatchesDashboardStatusClasses: Record<MatchStatus, string> = {
  SCHEDULED: style.scheduled,
  ONGOING: style.ongoing,
  PAUSED: style.paused,
  FINISHED: style.dim,
  SURRENDERED: style.surrendered,
  CANCELED: style.cancelled,
};

export const MatchesDashboard: Component = () => {
  const timeZone = useLeagueTimeZone();

  const [queryMeta, queryMetaState, setQueryMeta] = useSearchParamsState(
    matchesDashboardSearchState,
  );
  const getPageHref = useSearchParamsHref(matchesDashboardSearchState);

  const matches = createResilientAsync(queryMeta, queryMatches);
  const activeMatches = useActiveMatches();
  const players = usePlayerLookup();
  const tables = useTableLookup();
  const balls = useBallLookup();
  const seasons = useSeasonLookup();
  const navigate = useNavigate();

  const activeByUuid = createMemo(
    () => new Map(activeMatches().map((active) => [active.match.uuid, active])),
  );

  const rows = () =>
    (matches.latest?.data ?? []).map(
      (match) => activeByUuid().get(match.uuid)?.match ?? match,
    );

  const can = useCan();
  const copyToClipboard = useCopyToClipboard();
  const openSummary = useMatchSummaryModal();
  const openMatchCreator = useMatchCreatorModal();
  const openSessionPresence = useSessionPresenceModal();

  const handleFiltersChange = (filters: MatchFilters) => {
    batch(() => {
      setQueryMeta('filters', reconcile(filters));
      setQueryMeta('pagination', 'offset', 0);
    });
  };

  const handleOnSort = (sorting: NonNullable<MatchQueryMeta['sorting']>) => {
    batch(() => {
      setQueryMeta('sorting', sorting);
      setQueryMeta('pagination', 'offset', 0);
    });
  };

  const getActive = (uuid: string) => activeByUuid().get(uuid) ?? null;

  const getWinner = (match: Match) =>
    getMatchWinningSide(match, getActive(match.uuid)?.events ?? []);

  const handleDeleteMatch = useDeleteMatch();

  const rowMeta = createMemo(() => {
    const list = rows();

    return new Map(
      list.map((row, index) => {
        const previous = list[index - 1];
        const day = formatKnownStartDate(row, timeZone());

        return [
          row.uuid,
          {
            repeatsDay:
              previous !== undefined &&
              formatKnownStartDate(previous, timeZone()) === day,
          },
        ];
      }),
    );
  });

  const getRowMeta = (match: Match) => rowMeta().get(match.uuid) ?? null;

  const getDayLabel = (match: Match) => formatKnownStartDate(match, timeZone());

  const getSeasonLabel = (match: Match) => {
    const startDate = getKnownStartDate(match);

    if (startDate === null) return null;

    const season = seasons
      .all()
      .find(
        (entry) => entry.startDate <= startDate && startDate < entry.endDate,
      );

    return season?.name ?? null;
  };

  const renderStatus = (match: Match) => (
    <span class={MatchesDashboardStatusClasses[match.status]}>
      {match.status === 'FINISHED' ? '' : match.status}
    </span>
  );

  const getMatchHref = (match: Match) => `/matches/${match.uuid}`;

  const getMatchLabel = (match: Match) =>
    `Match ${formatKnownStartDate(match, timeZone())} ${match.side1Score}:${match.side2Score}`;

  const getActions = (item: Match) => [
    {
      label: 'Summary',
      symbol: 'info' as const,
      onSelect: () => openSummary(item.uuid),
    },
    {
      label: 'Timeline',
      symbol: 'timeline' as const,
      onSelect: () => navigate(`/matches/${item.uuid}/timeline`),
    },
    {
      label: 'Presence',
      symbol: 'groups' as const,
      disabled: !can([
        PermissionEnum.PRESENCE_UPDATE,
        PermissionEnum.PLAYERS_READ,
      ]),
      onSelect: () => openSessionPresence(item.uuid),
    },
    {
      label: 'Edit',
      symbol: 'edit' as const,
      disabled: !can(PermissionEnum.MATCHES_UPDATE),
      onSelect: () => openMatchCreator({ match: item }),
    },
    {
      label: 'Delete',
      symbol: 'delete' as const,
      danger: true,
      disabled:
        !can(PermissionEnum.MATCHES_DELETE) || handleDeleteMatch.loading(),
      onSelect: () => handleDeleteMatch(item),
    },
  ];

  const renderDuration = (row: Match) => (
    <Show
      when={getActive(row.uuid)}
      fallback={
        <span classList={{ [style.dim]: row.status === 'SCHEDULED' }}>
          {formatDuration(row.duration)}
        </span>
      }
    >
      {(active) => (
        <Show
          when={active().match.status !== 'SCHEDULED'}
          fallback={
            <span class={style.dim}>{formatDuration(row.duration)}</span>
          }
        >
          <LiveMatchClock active={active()} staleIconPosition="start" />
        </Show>
      )}
    </Show>
  );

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
      key: 'startDate',
      cardSlot: 'head',
      header: 'Start',
      align: 'left',
      sortable: true,
      width: 17,
      transform: (_val, row: Match) => (
        <span class={style.start}>
          <DesktopOnly>
            <span
              classList={{ [style.dim]: getRowMeta(row)?.repeatsDay === true }}
            >
              {formatKnownStartDate(row, timeZone())}
            </span>{' '}
          </DesktopOnly>
          {getExactStartDate(row) === null
            ? '--:--'
            : formatExactStartTime(row, timeZone())}
        </span>
      ),
    },
    {
      key: 'status',
      cardSlot: 'head',
      header: 'Status',
      align: 'left',
      sortable: true,
      width: 12,
      transform: (_val, row: Match) => renderStatus(row),
    },
    {
      key: 'side1',
      cardSlot: 'title',
      header: 'Side 1',
      align: 'right',
      width: 22,
      transform: (_val, row: Match) => (
        <MatchSideLabel
          match={row}
          players={players}
          tables={tables}
          side="SIDE_1"
          align="end"
          compact
          highlight={getWinner(row) === 'SIDE_1'}
        />
      ),
    },
    {
      key: 'score',
      cardSlot: 'title',
      header: 'Score',
      align: 'center',
      width: 7,
      transform: (_val, row: Match) => `${row.side1Score}:${row.side2Score}`,
    },
    {
      key: 'side2',
      cardSlot: 'title',
      header: 'Side 2',
      align: 'left',
      width: 22,
      transform: (_val, row: Match) => (
        <MatchSideLabel
          match={row}
          players={players}
          tables={tables}
          side="SIDE_2"
          compact
          highlight={getWinner(row) === 'SIDE_2'}
        />
      ),
    },
    {
      key: 'table',
      cardSlot: 'field',
      header: 'Table',
      align: 'left',
      width: 16,
      transform: (_val, row: Match) =>
        row.tableUuid ? (
          <TextMarquee class={style.marquee}>
            {tables.getLabel(row.tableUuid)}
          </TextMarquee>
        ) : null,
    },
    {
      key: 'season',
      cardSlot: 'field',
      header: 'Season',
      align: 'left',
      width: 14,
      transform: (_val, row: Match) => (
        <Show
          when={getSeasonLabel(row)}
          fallback={<span class={style.dim}>-</span>}
        >
          {(label) => (
            <TextMarquee class={style.marquee}>{label()}</TextMarquee>
          )}
        </Show>
      ),
    },
    {
      key: 'ball',
      cardSlot: 'field',
      header: 'Ball',
      align: 'left',
      width: 14,
      transform: (_val, row: Match) =>
        row.ballUuid ? (
          <TextMarquee class={style.marquee}>
            {balls.getLabel(row.ballUuid)}
          </TextMarquee>
        ) : null,
    },
    {
      key: 'stakesModifier',
      cardSlot: 'field',
      header: 'Stakes',
      align: 'right',
      width: 8,
      transform: (val: number) => (
        <span classList={{ [style.dim]: val === 1 }}>×{val}</span>
      ),
    },
    {
      key: 'duration',
      cardSlot: 'head',
      header: 'Duration',
      align: 'right',
      sortable: true,
      width: 10,
      transform: (_val, row: Match) => renderDuration(row),
    },
    {
      key: 'pauseDuration',
      cardSlot: 'field',
      header: 'Pause',
      align: 'right',
      sortable: true,
      width: 7,
      transform: (val: number) => (
        <span classList={{ [style.dim]: val === 0 }}>
          {formatDuration(val)}
        </span>
      ),
    },
    {
      key: 'spectators',
      cardSlot: 'field',
      header: 'Crowd',
      align: 'right',
      width: 5,
      transform: (val: string[]) => (
        <span classList={{ [style.dim]: val.length === 0 }}>{val.length}</span>
      ),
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
      transform: (_, item: Match) => (
        <ActionMenu
          label={`Match ${shortUUID(item.uuid)} actions`}
          items={getActions(item)}
        />
      ),
    },
  ];

  createEffect(
    on(
      () => [...activeByUuid().keys()].toSorted().join(),
      () => revalidate('queryMatches'),
      { defer: true },
    ),
  );

  return (
    <div class={style.outerContainer}>
      <MatchFilterWidget
        value={queryMetaState.filters ?? {}}
        onChange={handleFiltersChange}
        actions={
          <Show when={can(PermissionEnum.MATCHES_CREATE)}>
            <Button onClick={() => openMatchCreator()}>Create Match</Button>
          </Show>
        }
      />

      <Paginator
        total={matches.latest?.total ?? 0}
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
          columns={columns}
          data={rows()}
          sorting={queryMetaState.sorting}
          onSort={handleOnSort}
          getRowHref={getMatchHref}
          getRowLabel={getMatchLabel}
          pending={matches.pending()}
          emptyLabel="No matches match the filters"
          layout={isMobile() ? 'cards' : 'table'}
          cardFields="collapsed"
          getGroupKey={isMobile() ? getDayLabel : null}
          getRowKey={(row: Match) => row.uuid}
        />
      </div>
    </div>
  );
};

export default MatchesDashboard;
