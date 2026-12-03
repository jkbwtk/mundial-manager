import { debounce } from '@solid-primitives/scheduled';
import { createEffect, createSignal, type JSX, on } from 'solid-js';
import { Input } from '#components/Input';
import style from './SearchInput.module.scss';

export interface SearchInputProps {
  value: string | undefined;
  onSearch: (value: string | undefined) => void;
  ariaLabel: string;

  placeholder?: string;

  class?: string;
  classList?: JSX.CustomAttributes<HTMLElement>['classList'];
}

export const SEARCH_INPUT_DEBOUNCE_MS = 300;

export const SearchInput: Component<SearchInputProps> = (props) => {
  const [text, setText] = createSignal(props.value ?? '');

  const search = debounce((value: string) => {
    const trimmed = value.trim();

    props.onSearch(trimmed === '' ? undefined : trimmed);
  }, SEARCH_INPUT_DEBOUNCE_MS);

  createEffect(
    on(
      () => props.value,
      (current) => {
        if ((current ?? '') === text().trim()) return;

        search.clear();
        setText(current ?? '');
      },
      { defer: true },
    ),
  );

  const handleInput: JSX.EventHandler<HTMLInputElement, InputEvent> = (ev) => {
    setText(ev.currentTarget.value);
    search(ev.currentTarget.value);
  };

  return (
    <Input
      type="search"
      classList={{
        [style.searchInput]: true,
        [props.class ?? '']: !!props.class,
        ...(props.classList ?? {}),
      }}
      aria-label={props.ariaLabel}
      placeholder={props.placeholder ?? 'Search...'}
      value={text()}
      onInput={handleInput}
    />
  );
};
