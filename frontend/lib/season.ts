import { type Accessor, createMemo } from 'solid-js';
import { type EntityLookup, useSeasonLookup } from '#flib/entityLookup';
import { getKnownStartDate } from '#shared/matchLabels';
import type { Match } from '#shared/types/api/match';
import type { Season } from '#shared/types/api/season';

export type SeasonFinder = (date: Date | null) => Season | null;

export function createSeasonFinder(
  seasons: EntityLookup<Season>,
): SeasonFinder {
  return (date) => {
    if (date === null) return null;

    return (
      seasons
        .all()
        .find((season) => season.startDate <= date && date < season.endDate) ??
      null
    );
  };
}

export function useMatchSeason(
  match: Accessor<Pick<Match, 'startDate' | 'labels'>>,
): Accessor<Season | null> {
  const findSeason = createSeasonFinder(useSeasonLookup());

  return createMemo(() => findSeason(getKnownStartDate(match())));
}
