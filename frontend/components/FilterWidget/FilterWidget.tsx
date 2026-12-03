import { createSignal, type JSX, Show } from 'solid-js';
import { Button } from '#components/Button';
import { MobileOnly } from '#components/MobileOnly';
import { Required } from '#components/Required';
import { Widget } from '#components/Widget';
import { isMobile } from '#flib/utils';
import style from './FilterWidget.module.scss';

export interface FilterWidgetProps {
  active: boolean;
  onClear: () => void;

  collapsible?: boolean;
  actions?: JSX.Element;

  class?: string;
  classList?: JSX.CustomAttributes<HTMLElement>['classList'];
}

export const FilterWidget: ParentComponent<FilterWidgetProps> = (props) => {
  const [expanded, setExpanded] = createSignal(
    !props.collapsible || !isMobile() || props.active,
  );

  return (
    <Widget
      classList={{
        [style.filterWidget]: true,
        [props.class ?? '']: !!props.class,
        ...(props.classList ?? {}),
      }}
      topLeftLabels={
        <span>
          Filters
          <Show when={props.active}>
            <Required />
          </Show>
        </span>
      }
      topRightLabels={[
        <Show when={props.active}>
          <Button type="button" severity="secondary" onClick={props.onClear}>
            Clear
          </Button>
        </Show>,
        <Show when={props.collapsible}>
          <MobileOnly>
            <Button
              type="button"
              severity="secondary"
              aria-expanded={expanded()}
              onClick={() => setExpanded((current) => !current)}
            >
              {expanded() ? 'Hide' : 'Show'}
            </Button>
          </MobileOnly>
        </Show>,
      ]}
      bottomRightLabels={props.actions}
    >
      <Show when={expanded()}>
        <div classList={{ [style.fields]: true, [style.mobile]: isMobile() }}>
          {props.children}
        </div>
      </Show>
    </Widget>
  );
};
