import { defaultSeasonConfig } from '#shared/defaults/season';
import { getMatchSidePlayers, getOppositeSide } from '#shared/matchTimeline';
import { getStatsSeason } from '#shared/stats/buckets';
import { getMostLikelyWinningScores } from '#shared/stats/matchProbability';
import { getStatsRatingState } from '#shared/stats/ratingStats';
import { RatingSystemDefinitions } from '#shared/stats/ratingSystems';
import { MatchStatusEnum } from '#shared/types/api/match';
import { type MatchSide, MatchSides } from '#shared/types/api/matchEvent';
import type {
  LineupHeadToHead,
  MatchPrediction,
  MatchPredictionQuery,
  MatchPreviewOutcome,
  MatchPreviewPlayer,
  MatchPreviewStake,
} from '#shared/types/api/stats';
import { RatingSystems } from '#shared/types/stats/ratingSystem';
import type { StatsEngine, StatsRow } from '#shared/types/stats/statsRow';

const MATCH_PREVIEW_RECENT_LIMIT = 5;

function isSameLineup(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((uuid) => b.includes(uuid));
}

function getOutcome(row: StatsRow, side: MatchSide): MatchPreviewOutcome {
  if (row.winningSide === null) return 'DRAW';

  return row.winningSide === side ? 'WIN' : 'LOSS';
}

function isDecidedRow(row: StatsRow): boolean {
  return row.match.status !== MatchStatusEnum.CANCELED;
}

export function calculateLineupHeadToHead(
  rows: StatsRow[],
  query: MatchPredictionQuery,
): LineupHeadToHead {
  const record: LineupHeadToHead = { wins: 0, draws: 0, losses: 0, last: null };

  for (const row of rows) {
    if (!isDecidedRow(row)) continue;

    const side = MatchSides.find(
      (candidate) =>
        isSameLineup(
          getMatchSidePlayers(row.match, candidate),
          query.playersSide1,
        ) &&
        isSameLineup(
          getMatchSidePlayers(row.match, getOppositeSide(candidate)),
          query.playersSide2,
        ),
    );

    if (side === undefined) continue;

    const outcome = getOutcome(row, side);
    const { side1Score, side2Score } = row.match;

    record.wins += outcome === 'WIN' ? 1 : 0;
    record.draws += outcome === 'DRAW' ? 1 : 0;
    record.losses += outcome === 'LOSS' ? 1 : 0;
    record.last = {
      matchUuid: row.match.uuid,
      startDate: row.match.startDate,
      score:
        side === 'SIDE_1' ? [side1Score, side2Score] : [side2Score, side1Score],
      outcome,
    };
  }

  return record;
}

export function calculateMatchPreviewPlayer(
  rows: StatsRow[],
  uuid: string,
  elo: number | null,
): MatchPreviewPlayer {
  const recent: MatchPreviewOutcome[] = [];

  let currentWinStreak = 0;
  let currentLossStreak = 0;
  let isStreakOpen = true;

  for (const row of rows.toReversed()) {
    const player = row.players.find((entry) => entry.uuid === uuid);

    if (!player?.side || !isDecidedRow(row)) continue;

    const outcome = getOutcome(row, player.side);

    if (recent.length < MATCH_PREVIEW_RECENT_LIMIT) recent.push(outcome);

    if (isStreakOpen && outcome === 'WIN' && currentLossStreak === 0) {
      currentWinStreak += 1;
    } else if (isStreakOpen && outcome === 'LOSS' && currentWinStreak === 0) {
      currentLossStreak += 1;
    } else {
      isStreakOpen = false;
    }

    if (!isStreakOpen && recent.length >= MATCH_PREVIEW_RECENT_LIMIT) break;
  }

  return { uuid, elo, currentWinStreak, currentLossStreak, recent };
}

export function calculateMatchPreviewStakes(
  engine: StatsEngine,
  query: MatchPredictionQuery,
  prediction: MatchPrediction | null,
  now: Date,
): MatchPreviewStake[] {
  const season = getStatsSeason(
    { startDate: now, labels: {} },
    engine.input.seasons,
  );
  const config = season?.config ?? defaultSeasonConfig;
  const scores = getMostLikelyWinningScores(
    prediction?.goalShare ?? 0.5,
    config.rules,
  );
  const uuids = [...query.playersSide1, ...query.playersSide2];

  return RatingSystems.flatMap((system) => {
    const params = config.ratings[system];

    if (!params.enabled) return [];

    const definition = RatingSystemDefinitions[system];
    const epoch =
      system === 'SKILL'
        ? (season?.uuid ?? engine.seasonKey ?? '')
        : engine.ratingEpoch;
    const current = getStatsRatingState(engine, system, 'HYBRID', epoch);

    const getChanges = ([side1Score, side2Score]: [number, number]) => {
      const results = definition.rate(
        current === null ? definition.create() : structuredClone(current.state),
        {
          params,
          day: engine.day,
          sides: [
            { subjects: query.playersSide1, score: side1Score },
            { subjects: query.playersSide2, score: side2Score },
          ],
          stakesModifier: 1,
        },
      );

      return new Map(
        results.map(({ subject, before, after }) => {
          const previous = before ?? definition.initial(params);

          return [
            subject,
            { rating: previous.rating, change: after.rating - previous.rating },
          ];
        }),
      );
    };

    const side1Wins = getChanges(scores[0]);
    const side2Wins = getChanges(scores[1]);

    return uuids.map((uuid): MatchPreviewStake => {
      const isSide1 = query.playersSide1.includes(uuid);
      const win = (isSide1 ? side1Wins : side2Wins).get(uuid);
      const loss = (isSide1 ? side2Wins : side1Wins).get(uuid);

      return {
        system,
        uuid,

        rating: win?.rating ?? definition.initial(params).rating,
        win: win?.change ?? 0,
        loss: loss?.change ?? 0,
      };
    });
  });
}
