import { Show } from 'solid-js';
import { MatchSideLabel } from '#components/MatchSideLabel';
import type { EntityLookup } from '#flib/entityLookup';
import {
  formatExactStartTime,
  formatKnownStartDate,
  getExactStartDate,
} from '#shared/matchLabels';
import { getMatchWinningSide } from '#shared/matchTimeline';
import { formatDuration } from '#shared/timeUtils';
import type { Ball } from '#shared/types/api/ball';
import type { Match } from '#shared/types/api/match';
import type { Player } from '#shared/types/api/player';
import type { Table } from '#shared/types/api/table';
import style from './MatchConfirmSubject.module.scss';

export interface MatchConfirmSubjectProps {
  match: Match;
  players: EntityLookup<Player>;
  tables: EntityLookup<Table>;
  balls: EntityLookup<Ball>;
  timeZone?: string;
}

export const MatchConfirmSubject: Component<MatchConfirmSubjectProps> = (
  props,
) => {
  const winner = () => getMatchWinningSide(props.match, []);

  const details = () =>
    [
      props.match.tableUuid
        ? props.tables.getLabel(props.match.tableUuid)
        : null,
      props.match.ballUuid ? props.balls.getLabel(props.match.ballUuid) : null,
      props.match.stakesModifier === 1
        ? null
        : `×${props.match.stakesModifier}`,
      props.match.spectators.length === 0
        ? null
        : `${props.match.spectators.length} watching`,
    ].filter((entry) => entry !== null);

  return (
    <span class={style.container}>
      <span class={style.meta}>
        {formatKnownStartDate(props.match, props.timeZone)}
        <Show when={getExactStartDate(props.match)}>
          {' '}
          {formatExactStartTime(props.match, props.timeZone)}
        </Show>
        {' · '}
        {props.match.status}
        <Show when={props.match.duration}>
          {(duration) => ` · ${formatDuration(duration())}`}
        </Show>
      </span>

      <span class={style.score}>
        <MatchSideLabel
          match={props.match}
          players={props.players}
          tables={props.tables}
          side="SIDE_1"
          align="end"
          compact
          stacked
          highlight={winner() === 'SIDE_1'}
        />

        <span class={style.digits}>
          {props.match.side1Score}:{props.match.side2Score}
        </span>

        <MatchSideLabel
          match={props.match}
          players={props.players}
          tables={props.tables}
          side="SIDE_2"
          align="start"
          compact
          stacked
          highlight={winner() === 'SIDE_2'}
        />
      </span>

      <Show when={details().length > 0}>
        <span class={style.meta}>{details().join(' · ')}</span>
      </Show>
    </span>
  );
};
