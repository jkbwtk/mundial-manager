import { For, type JSX } from 'solid-js';
import { Button } from '#components/Button';
import { DateInput } from '#components/DateInput';
import { DesktopOnly } from '#components/DesktopOnly';
import { Dropdown } from '#components/Dropdown';
import { FilterField, FilterWidget } from '#components/FilterWidget';
import { MobileOnly } from '#components/MobileOnly';
import { usePlayerLookup, useTableLookup } from '#flib/entityLookup';
import { useLeagueTimeZone } from '#flib/leagueTimeZone';
import { addZonedDays } from '#shared/timeUtils';
import {
  type MatchFilters,
  type MatchStatus,
  MatchStatuses,
} from '#shared/types/api/match';
import style from './MatchFilterWidget.module.scss';

export interface MatchFilterWidgetProps {
  value: MatchFilters;
  onChange: (filters: MatchFilters) => void;

  actions?: JSX.Element;

  class?: string;
  classList?: JSX.CustomAttributes<HTMLElement>['classList'];
}

const MatchFilterStatusLabels: Record<MatchStatus, string> = {
  SCHEDULED: 'Scheduled',
  ONGOING: 'Ongoing',
  PAUSED: 'Paused',
  FINISHED: 'Finished',
  SURRENDERED: 'Surrendered',
  CANCELED: 'Cancelled',
};

const ANY_VALUE = '';

export const MatchFilterWidget: Component<MatchFilterWidgetProps> = (props) => {
  const tables = useTableLookup();
  const players = usePlayerLookup();
  const timeZone = useLeagueTimeZone();

  const statuses = () => props.value.status ?? [];

  const hasFilters = () =>
    statuses().length > 0 ||
    props.value.tableUuid !== undefined ||
    props.value.playerUuid !== undefined ||
    props.value.from !== undefined ||
    props.value.to !== undefined;

  const update = (patch: Partial<MatchFilters>) => {
    props.onChange({ ...props.value, ...patch });
  };

  const toggleStatus = (status: MatchStatus) => {
    const next = statuses().includes(status)
      ? statuses().filter((current) => current !== status)
      : [...statuses(), status];

    update({ status: next.length > 0 ? next : undefined });
  };

  const tableOptions = () => [
    { label: 'Any table', value: ANY_VALUE },
    ...tables.all().map((table) => ({ label: table.name, value: table.uuid })),
  ];

  const playerOptions = () => [
    { label: 'Any player', value: ANY_VALUE },
    ...players
      .all()
      .map((player) => ({ label: player.name, value: player.uuid })),
  ];

  return (
    <FilterWidget
      classList={{
        [props.class ?? '']: !!props.class,
        ...(props.classList ?? {}),
      }}
      active={hasFilters()}
      onClear={() => props.onChange({})}
      actions={props.actions}
      collapsible
    >
      <DesktopOnly>
        <FilterField label="Status" wide>
          <span class={style.chips}>
            <For each={MatchStatuses}>
              {(status) => (
                <Button
                  type="button"
                  severity="secondary"
                  padding={0}
                  aria-pressed={statuses().includes(status)}
                  classList={{
                    [style.status]: true,
                    [style.selected]: statuses().includes(status),
                  }}
                  onClick={() => toggleStatus(status)}
                >
                  {MatchFilterStatusLabels[status]}
                </Button>
              )}
            </For>
          </span>
        </FilterField>
      </DesktopOnly>

      <MobileOnly>
        <FilterField label="Status">
          <Dropdown
            ariaLabel="Status"
            placeholder="Any status"
            multiple
            options={MatchStatuses.map((status) => ({
              label: MatchFilterStatusLabels[status],
              value: status,
            }))}
            value={statuses()}
            onChange={(values) =>
              update({ status: values.length > 0 ? values : undefined })
            }
          />
        </FilterField>
      </MobileOnly>

      <FilterField label="Table">
        <Dropdown
          ariaLabel="Table"
          searchable
          options={tableOptions()}
          value={props.value.tableUuid ?? ANY_VALUE}
          onChange={(value) =>
            update({ tableUuid: value === ANY_VALUE ? undefined : value })
          }
        />
      </FilterField>

      <FilterField label="Player">
        <Dropdown
          ariaLabel="Player"
          searchable
          options={playerOptions()}
          value={props.value.playerUuid ?? ANY_VALUE}
          onChange={(value) =>
            update({ playerUuid: value === ANY_VALUE ? undefined : value })
          }
        />
      </FilterField>

      <FilterField label="From">
        <DateInput
          class={style.date}
          dateMode="date"
          timeZone={timeZone()}
          value={
            props.value.from === undefined ? null : new Date(props.value.from)
          }
          onInput={(date) => update({ from: date?.getTime() })}
        />
      </FilterField>

      <FilterField label="To">
        <DateInput
          class={style.date}
          dateMode="date"
          timeZone={timeZone()}
          value={
            props.value.to === undefined
              ? null
              : addZonedDays(props.value.to, -1, timeZone())
          }
          onInput={(date) =>
            update({
              to:
                date === null
                  ? undefined
                  : addZonedDays(date, 1, timeZone()).getTime(),
            })
          }
        />
      </FilterField>
    </FilterWidget>
  );
};
