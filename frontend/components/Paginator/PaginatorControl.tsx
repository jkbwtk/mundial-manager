import { Show } from 'solid-js';
import { MaterialSymbol } from '#components/MaterialSymbol';
import type { SupportedMaterialSymbol } from '#shared/materialSymbols';

export interface PaginatorControlProps {
  title: string;
  symbol: SupportedMaterialSymbol;
  offset: number;
  enabled: boolean;
  onSelect: (offset: number) => void;

  getHref?: ((offset: number) => string) | undefined;
}

export const PaginatorControl: Component<PaginatorControlProps> = (props) => {
  const renderSymbol = () => (
    <MaterialSymbol
      symbol={props.symbol}
      color="primary"
      highlightColor="primary"
      interactive={props.enabled}
    />
  );

  return (
    <Show
      when={props.getHref}
      fallback={
        <button
          type="button"
          title={props.title}
          onClick={() => props.onSelect(props.offset)}
          disabled={!props.enabled}
        >
          {renderSymbol()}
        </button>
      }
    >
      {(getHref) => (
        <a
          href={props.enabled ? getHref()(props.offset) : undefined}
          title={props.title}
          aria-disabled={!props.enabled}
        >
          {renderSymbol()}
        </a>
      )}
    </Show>
  );
};
