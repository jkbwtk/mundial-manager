import {
  children,
  For,
  type JSX,
  onCleanup,
  onMount,
  Show,
  splitProps,
} from 'solid-js';
import { Button } from '#components/Button';
import { ThemeSlot } from '#components/ThemeSlot';
import type { WidgetPropsWithoutComponent } from '#components/Widget';
import { isRenderedChild } from '#flib/solidHelpers';
import { useConsoleUnitPrototype } from '#providers/ConsoleUnitPrototypeProvider';
import { useModalActions } from '#providers/ModalProvider';
import { clamp } from '#shared/utils';
import style from './Modal.module.scss';

export type ModalProps = WidgetPropsWithoutComponent<'div'> & {
  footer?: JSX.Element;

  onClose?: () => void;
};

export const Modal: Component<ModalProps> = (userProps) => {
  const [props, modalProps] = splitProps(userProps, [
    'topLeftLabels',
    'topRightLabels',
    'bottomLeftLabels',
    'bottomRightLabels',
    'centerLabels',
    'footer',
    'onClose',
    'children',
    'class',
    'classList',
  ]);

  const [unit] = useConsoleUnitPrototype();
  const { closeModal } = useModalActions();

  const topLeftLabels = children(() => props.topLeftLabels);
  const topRightLabels = children(() => props.topRightLabels);

  const bottomLeftLabels = children(() => props.bottomLeftLabels);
  const bottomRightLabels = children(() => props.bottomRightLabels);

  const footer = children(() => props.footer);

  const handleClose = () => (props.onClose ?? closeModal)();

  // biome-ignore lint/style/useConst: yeah
  let modalRef: HTMLDivElement = null!;

  let offsetX = 0;
  let offsetY = 0;

  let startX = 0;
  let startY = 0;

  let wasNarrow = false;

  const isNarrowScreen = () => unit.windowSize.width <= 60;

  const clampOffset = (): { x: number; y: number } => {
    const box = modalRef.getBoundingClientRect();
    const parentBox = modalRef.parentElement!.getBoundingClientRect();

    const style = getComputedStyle(modalRef);
    const paddingXUnits = Number.parseFloat(
      style.getPropertyValue('--modal-padding-x-units'),
    );
    const paddingYUnits = Number.parseFloat(
      style.getPropertyValue('--modal-padding-y-units'),
    );

    const paddingX = paddingXUnits * unit.unit.width;
    const paddingY = paddingYUnits * unit.unit.height;

    const clampedX = clamp(
      -((parentBox.width - box.width) / 2) + paddingX,
      (parentBox.width - box.width) / 2 - paddingX,
      offsetX,
    );
    const clampedY = clamp(
      -((parentBox.height - box.height) / 2) + paddingY,
      (parentBox.height - box.height) / 2 - paddingY,
      offsetY,
    );

    return { x: clampedX, y: clampedY };
  };

  const initializePosition = () => {
    setModalPosition(0, 0);
  };

  const updateModalPosition = () => {
    const { x: clampedX, y: clampedY } = clampOffset();

    setModalPosition(clampedX, clampedY);
  };

  const setModalPosition = (x: number, y: number) => {
    modalRef.style.setProperty('--modal-offset-x', `${x}px`);
    modalRef.style.setProperty('--modal-offset-y', `${y}px`);
  };

  const onDrag = (ev: MouseEvent) => {
    ev.preventDefault();

    offsetX = ev.clientX - startX;
    offsetY = ev.clientY - startY;

    updateModalPosition();
  };

  const onDragEnd = (ev: MouseEvent) => {
    ev.preventDefault();

    document.removeEventListener('pointerup', onDragEnd);
    document.removeEventListener('pointermove', onDrag);
  };

  const onDragStart: JSX.DOMAttributes<HTMLDivElement>['onPointerDown'] = (
    ev,
  ) => {
    if (isNarrowScreen()) {
      return;
    }

    ev.preventDefault();

    const { x: clampedX, y: clampedY } = clampOffset();

    startX = ev.clientX - clampedX;
    startY = ev.clientY - clampedY;

    document.addEventListener('pointerup', onDragEnd);
    document.addEventListener('pointermove', onDrag);
  };

  const handleResize = () => {
    const isNarrowNow = isNarrowScreen();

    if (isNarrowNow && !wasNarrow) {
      offsetX = 0;
      offsetY = 0;
      initializePosition();
    } else if (!isNarrowNow && wasNarrow) {
      initializePosition();
    } else if (!isNarrowNow) {
      updateModalPosition();
    }

    wasNarrow = isNarrowNow;
  };

  onMount(() => {
    wasNarrow = isNarrowScreen();
    initializePosition();
    window.addEventListener('resize', handleResize);
  });

  onCleanup(() => {
    window.removeEventListener('resize', handleResize);
  });

  return (
    <div
      {...modalProps}
      ref={modalRef}
      classList={{
        [style.modal]: true,
        [style.narrow]: isNarrowScreen(),
        [style.centerLabels]: !!props.centerLabels,
        [props.class ?? '']: true,

        ...(props.classList ?? {}),
      }}
    >
      <ThemeSlot name="modal" />

      <div class={style.contentContainer}>{props.children}</div>

      <Show when={footer.toArray().some(isRenderedChild)}>
        <div class={style.footer}>{footer()}</div>
      </Show>

      <div
        classList={{
          [style.topBar]: true,
          [style.narrow]: isNarrowScreen(),
        }}
        onPointerDown={onDragStart}
      />

      <div class={style.bottomLabels}>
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
      </div>

      <div class={style.topLabels}>
        <div class={style.leftLabels}>
          <For each={topLeftLabels.toArray().filter(isRenderedChild)}>
            {(label) => <div class={style.topLeftLabel}>{label}</div>}
          </For>
        </div>

        <div class={style.rightLabels}>
          <For each={topRightLabels.toArray().filter(isRenderedChild)}>
            {(label) => <div class={style.topRightLabel}>{label}</div>}
          </For>

          <div class={style.topRightLabel}>
            <Button class={style.closeButton} onClick={handleClose}>
              X
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
