import { action, json, query } from '@solidjs/router';
import { restartLeagueEvents } from '#flib/leagueEvents';
import { trpcClient } from '#flib/trpcClient';
import {
  type LeagueCreate,
  type LeagueLinkQuery,
  LeaguePaginated,
  type LeagueUpdate,
} from '#shared/types/api/league';
import type { Pagination } from '#shared/types/api/queryMeta';

export const queryLeagues = query(async (pagination?: Pagination) => {
  const leagues = await trpcClient.admin.leagues.query(pagination);

  return LeaguePaginated.parse(leagues);
}, 'queryLeagues');

export const actionChangeLeague = action(async (uuid: string) => {
  const league = await trpcClient.admin.changeLeague$.mutate({ uuid });

  restartLeagueEvents();

  return json(league);
}, 'actionChangeLeague');

export const actionCreateLeague = action(async (league: LeagueCreate) => {
  const newLeague = await trpcClient.admin.createLeague.mutate(league);

  return json(newLeague, {
    revalidate: ['queryLeagues'],
  });
}, 'actionCreateLeague');

export const actionUpdateLeague = action(async (league: LeagueUpdate) => {
  const updatedLeague = await trpcClient.admin.updateLeague.mutate(league);

  return json(updatedLeague, {
    revalidate: ['queryLeagues'],
  });
}, 'actionUpdateLeague');

export const actionDeleteLeague = action(async (uuid: string) => {
  const deletedLeague = await trpcClient.admin.deleteLeague.mutate({ uuid });

  return json(deletedLeague, {
    revalidate: ['queryLeagues'],
  });
}, 'actionDeleteLeague');

export const actionCreateLeagueLink = action(async (input: LeagueLinkQuery) => {
  const resp = await trpcClient.admin.leagueLink.query(input);

  return json(resp.link, { revalidate: [] });
}, 'actionCreateLeagueLink');
