import type { RoutePreloadFuncArgs } from '@solidjs/router';
import z from 'zod';
import { PAGINATOR_DEFAULT_LIMIT } from '#components/Paginator';
import {
  readSearchParamsState,
  type SearchParamsStateOptions,
} from '#flib/searchParamsState';
import { queryActiveLeague, queryLeagues } from '#flib/trpcCalls';
import { Pagination } from '#shared/types/api/queryMeta';

const AdminDashboardQueryMeta = z.object({ pagination: Pagination });

export const adminDashboardSearchState: SearchParamsStateOptions<
  typeof AdminDashboardQueryMeta
> = {
  schema: AdminDashboardQueryMeta,
  defaultState: {
    pagination: {
      limit: PAGINATOR_DEFAULT_LIMIT,
      offset: 0,
    },
  },
};

export function preloadAdminDashboard(args: RoutePreloadFuncArgs) {
  queryLeagues(
    readSearchParamsState(args.location.query, adminDashboardSearchState)
      .pagination,
  );
  queryActiveLeague();
}
