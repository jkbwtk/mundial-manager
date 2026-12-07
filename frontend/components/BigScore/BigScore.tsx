import { For } from 'solid-js';
import type { MatchSide } from '#shared/types/api/matchEvent';
import style from './BigScore.module.scss';

export interface BigScoreProps {
  score: [number, number];

  winner: MatchSide | null;
}

const MatchScoreboardDigits: Record<string, [string, string, string]> = {
  '0': ['┏━┓', '┃ ┃', '┗━┛'],
  '1': ['╺┓ ', ' ┃ ', '╺┻╸'],
  '2': ['╺━┓', '┏━┛', '┗━╸'],
  '3': ['╺━┓', ' ━┫', '╺━┛'],
  '4': ['╻ ╻', '┗━┫', '  ╹'],
  '5': ['┏━╸', '┗━┓', '╺━┛'],
  '6': ['┏━╸', '┣━┓', '┗━┛'],
  '7': ['╺━┓', '  ┃', '  ╹'],
  '8': ['┏━┓', '┣━┫', '┗━┛'],
  '9': ['┏━┓', '┗━┫', '╺━┛'],
};

export function getMatchScoreboardRows(score: number): string[] {
  const digits = [...String(score)].map(
    (digit) => MatchScoreboardDigits[digit] ?? MatchScoreboardDigits['0']!,
  );

  return [0, 1, 2].map((row) => digits.map((digit) => digit[row]).join(''));
}

export const BigScore: Component<BigScoreProps> = (props) => {
  return (
    <pre class={style.digits}>
      <For each={[0, 1, 2]}>
        {(row) => (
          <>
            <span classList={{ [style.winner]: props.winner === 'SIDE_1' }}>
              {getMatchScoreboardRows(props.score[0])[row]}
            </span>
            {row === 1 ? ' ▪ ' : '   '}
            <span classList={{ [style.winner]: props.winner === 'SIDE_2' }}>
              {getMatchScoreboardRows(props.score[1])[row]}
            </span>
            {'\n'}
          </>
        )}
      </For>
    </pre>
  );
};
