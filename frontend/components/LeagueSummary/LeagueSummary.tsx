import { type JSX, Show } from 'solid-js';
import { StatRow } from '#components/StatRow';
import { Divider, Widget } from '#components/Widget';
import { msToSeconds } from '#shared/timeUtils';
import type { League } from '#shared/types/api/league';
import style from './LeagueSummary.module.scss';

export interface LeagueSummaryProps {
  league: League | null;
  label: string;

  actions?: JSX.Element;
  pending?: boolean;

  class?: string;
  classList?: JSX.CustomAttributes<HTMLElement>['classList'];
}

export const LeagueSummary: Component<LeagueSummaryProps> = (props) => (
  <Widget
    classList={{
      [style.leagueSummary]: true,
      [props.class ?? '']: !!props.class,
      ...(props.classList ?? {}),
    }}
    topLeftLabels={props.label}
    bottomRightLabels={props.actions}
    pending={props.pending}
  >
    <Show
      when={props.league}
      fallback={<span class={style.placeholder}>No league selected</span>}
    >
      {(league) => (
        <>
          <div class={style.header}>
            <strong class={style.name}>{league().name}</strong>
            <span class={style.alias}>{league().alias}</span>
          </div>

          <Show
            when={league().description}
            fallback={<span class={style.placeholder}>No description</span>}
          >
            {(description) => <span>{description()}</span>}
          </Show>

          <Divider />

          <StatRow
            items={[
              { label: 'time zone', value: league().timezone },
              {
                label: 'goal target',
                value: `${league().seasonConfig.rules.target}${league().seasonConfig.rules.winByTwo ? ' +2' : ''}`,
              },
              {
                label: 'session gap',
                value: `${Math.round(msToSeconds(league().seasonConfig.sessionGap) / 60)} min`,
              },
              {
                label: 'ratings',
                value: league().seasonConfig.resetRatings ? 'reset' : 'kept',
              },
            ]}
          />
        </>
      )}
    </Show>
  </Widget>
);
