import type { RoutePreloadFuncArgs } from '@solidjs/router';
import {
  queryActiveMatches,
  queryMatchSession,
  queryMatchTimeline,
  queryPlayers,
  querySeasons,
  queryTables,
} from '#flib/trpcCalls';
import type { MatchDashboardParams } from '#pages/MatchDashboard';

export function preloadMatchDashboard(args: RoutePreloadFuncArgs) {
  const matchUuid = (args.params as MatchDashboardParams).matchUuid;

  queryMatchTimeline(matchUuid);
  queryMatchSession(matchUuid);
  queryActiveMatches();
  queryPlayers();
  queryTables();
  querySeasons();
}
