import type { RoutePreloadFuncArgs } from '@solidjs/router';
import {
  readSearchParamsState,
  type SearchParamsStateOptions,
} from '#flib/searchParamsState';
import { queryActiveLeague, queryGoalTypes } from '#flib/trpcCalls';
import { GoalTypeQueryMeta } from '#shared/types/api/goalType';

const LeagueDashboardQueryMeta = GoalTypeQueryMeta.pick({ search: true });

export const leagueDashboardSearchState: SearchParamsStateOptions<
  typeof LeagueDashboardQueryMeta
> = {
  schema: LeagueDashboardQueryMeta,
  defaultState: {},
};

export function preloadLeagueDashboard(args: RoutePreloadFuncArgs) {
  queryActiveLeague();
  queryGoalTypes(
    readSearchParamsState(args.location.query, leagueDashboardSearchState),
  );
}
