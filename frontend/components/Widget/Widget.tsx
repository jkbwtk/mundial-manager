import type { JSX, ValidComponent } from 'solid-js';
import { children, For, mergeProps, splitProps } from 'solid-js';
import { Dynamic, type DynamicProps } from 'solid-js/web';
import { ThemeSlot } from '#components/ThemeSlot';
import { isRenderedChild } from '#flib/solidHelpers';
import style from './Widget.module.scss';

export type Widget<T extends ValidComponent> = DynamicProps<T> & {
  topLeftLabels?: JSX.Element;
  topRightLabels?: JSX.Element;

  bottomLeftLabels?: JSX.Element;
  bottomRightLabels?: JSX.Element;

  pending?: boolean;
  centerLabels?: boolean;

  class?: string;
  classList?: JSX.CustomAttributes<HTMLElement>['classList'];

  children?: JSX.Element;
};

export type WidgetPropsWithoutComponent<T extends ValidComponent> = Omit<
  Widget<T>,
  'component'
>;

export function BaseWidget<T extends ValidComponent>(userProps: Widget<T>) {
  const [props, widgetProps] = splitProps(userProps, [
    'topLeftLabels',
    'topRightLabels',
    'bottomLeftLabels',
    'bottomRightLabels',
    'pending',
    'centerLabels',
    'children',
    'class',
    'classList',
    'component',
  ]);

  const defaultComponent = 'div';

  const topLeftLabels = children(() => props.topLeftLabels);
  const topRightLabels = children(() => props.topRightLabels);

  const bottomLeftLabels = children(() => props.bottomLeftLabels);
  const bottomRightLabels = children(() => props.bottomRightLabels);

  return (
    <Dynamic
      {...widgetProps}
      classList={{
        [style.container]: true,
        [style.pending]: !!props.pending,
        [style.centerLabels]: !!props.centerLabels,
        [props.class ?? '']: !!props.class,
        ...(props.classList ?? {}),
      }}
      component={props.component ?? defaultComponent}
    >
      <ThemeSlot name="widget" />

      {props.children}

      <div class={style.topLabels}>
        <div class={style.leftLabels}>
          <For each={topLeftLabels.toArray().filter(isRenderedChild)}>
            {(label) => (
              <div class={style.topLeftLabel}>
                <div class={style.preDecoratorTop} />
                {label}
                <div class={style.postDecoratorTop} />
              </div>
            )}
          </For>
        </div>

        <div class={style.rightLabels}>
          <For each={topRightLabels.toArray().filter(isRenderedChild)}>
            {(label) => (
              <div class={style.topRightLabel}>
                <div class={style.preDecoratorTop} />
                {label}
                <div class={style.postDecoratorTop} />
              </div>
            )}
          </For>
        </div>
      </div>

      <div class={style.bottomLabels}>
        <div class={style.leftLabels}>
          <For each={bottomLeftLabels.toArray().filter(isRenderedChild)}>
            {(label) => (
              <div class={style.bottomLeftLabel}>
                <div class={style.preDecoratorBottom} />
                {label}
                <div class={style.postDecoratorBottom} />
              </div>
            )}
          </For>
        </div>

        <div class={style.rightLabels}>
          <For each={bottomRightLabels.toArray().filter(isRenderedChild)}>
            {(label) => (
              <div class={style.bottomRightLabel}>
                <div class={style.preDecoratorBottom} />
                {label}
                <div class={style.postDecoratorBottom} />
              </div>
            )}
          </For>
        </div>
      </div>
    </Dynamic>
  );
}

export function customWidgetType<T extends ValidComponent>(
  type: T,
  propOverrides: Partial<WidgetPropsWithoutComponent<T>> = {},
) {
  return (userProps: WidgetPropsWithoutComponent<T>) => {
    const props = mergeProps(userProps, propOverrides);

    // @ts-expect-error
    return <BaseWidget {...props} component={type} />;
  };
}

export const Widget = customWidgetType('div');
