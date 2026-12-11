import { type Accessor, createMemo } from 'solid-js';
import { type EntityLookup, useSeasonLookup } from '#flib/entityLookup';
import { getKnownStartDate } from '#shared/matchLabels';
import type { Match } from '#shared/types/api/match';
import type { Season } from '#shared/types/api/season';

export type SeasonFinder = (
  date: Date | null,
  offset?: number,
) => Season | null;

export function createSeasonFinder(
  seasons: EntityLookup<Season>,
): SeasonFinder {
  const sortedSeasons = createMemo(() =>
    seasons
      .all()
      .toSorted((a, b) => a.startDate.getTime() - b.startDate.getTime()),
  );

  return (date, offset = 0) => {
    if (date === null) return null;

    const list = sortedSeasons();
    const lastStarted = list.findLastIndex(
      (season) => season.startDate <= date,
    );

    const isActive = lastStarted !== -1 && date < list[lastStarted]!.endDate;

    if (!isActive && offset === 0) return null;

    const index =
      isActive || offset > 0 ? lastStarted + offset : lastStarted + offset + 1;

    if (index < 0) return null;

    return list[index] ?? null;
  };
}

export function useMatchSeason(
  match: Accessor<Pick<Match, 'startDate' | 'labels'>>,
  offset = 0,
): Accessor<Season | null> {
  const findSeason = createSeasonFinder(useSeasonLookup());

  return createMemo(() => findSeason(getKnownStartDate(match()), offset));
}
