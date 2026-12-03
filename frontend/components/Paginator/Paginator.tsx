import { createMemo, type JSX, onCleanup, onMount, Show } from 'solid-js';
import { isServer } from 'solid-js/web';
import { Dropdown } from '#components/Dropdown';
import style from './Paginator.module.scss';
import { PaginatorControl } from './PaginatorControl';

export interface PaginatorProps {
  total: number;
  limit: number;
  offset: number;
  setOffset: (offset: number) => void;
  setLimit?: (limit: number) => void;
  getHref?: (offset: number) => string;

  keyboardNavigation?: boolean;

  class?: string;
  classList?: JSX.CustomAttributes<HTMLElement>['classList'];
}

export const PAGINATOR_DEFAULT_LIMIT = 50;
export const PAGINATOR_LIMITS = [20, 50, 100, 250, 500];

export const Paginator: Component<PaginatorProps> = (props) => {
  const lastOffset = createMemo(
    () => Math.max(Math.ceil(props.total / props.limit) - 1, 0) * props.limit,
  );

  const hasPrevious = createMemo(() => props.offset > 0);
  const hasNext = createMemo(() => props.offset + props.limit < props.total);

  const rangeLabel = () => {
    const first = props.offset + 1;

    if (props.limit === 1) return `${first}`;

    return `${first}-${Math.min(props.offset + props.limit, props.total)}`;
  };

  const handleKeyDown = (ev: KeyboardEvent) => {
    if (!props.keyboardNavigation) return;

    switch (ev.key) {
      case 'ArrowLeft':
        ev.preventDefault();

        if (ev.ctrlKey || ev.shiftKey) {
          props.setOffset(0);
          break;
        }

        props.setOffset(Math.max(props.offset - props.limit, 0));
        break;

      case 'ArrowRight':
        ev.preventDefault();

        if (ev.ctrlKey || ev.shiftKey) {
          props.setOffset(lastOffset());
          break;
        }

        props.setOffset(Math.min(props.offset + props.limit, lastOffset()));
        break;
    }
  };

  onMount(() => {
    document.addEventListener('keydown', handleKeyDown);
  });

  onCleanup(() => {
    if (isServer) return;
    document.removeEventListener('keydown', handleKeyDown);
  });

  return (
    <span
      classList={{
        [style.paginator]: true,
        [props.class!]: !!props.class,

        ...(props.classList ?? {}),
      }}
    >
      <span>
        <PaginatorControl
          title="First page"
          symbol="keyboard_double_arrow_left"
          offset={0}
          enabled={hasPrevious()}
          onSelect={props.setOffset}
          getHref={props.getHref}
        />
        <PaginatorControl
          title="Previous page"
          symbol="keyboard_arrow_left"
          offset={Math.max(props.offset - props.limit, 0)}
          enabled={hasPrevious()}
          onSelect={props.setOffset}
          getHref={props.getHref}
        />
      </span>

      <span>
        {rangeLabel()} / {props.total}
      </span>

      <span>
        <PaginatorControl
          title="Next page"
          symbol="keyboard_arrow_right"
          offset={props.offset + props.limit}
          enabled={hasNext()}
          onSelect={props.setOffset}
          getHref={props.getHref}
        />
        <PaginatorControl
          title="Last page"
          symbol="keyboard_double_arrow_right"
          offset={lastOffset()}
          enabled={hasNext()}
          onSelect={props.setOffset}
          getHref={props.getHref}
        />
      </span>

      <Show when={props.setLimit}>
        {(setLimit) => (
          <span class={style.limit}>
            <Dropdown
              ariaLabel="Page size"
              options={PAGINATOR_LIMITS.map((limit) => ({
                label: `${limit}`,
                value: limit,
              }))}
              value={props.limit}
              onChange={(limit) => setLimit()(limit)}
            />
            <span>per page</span>
          </span>
        )}
      </Show>
    </span>
  );
};
