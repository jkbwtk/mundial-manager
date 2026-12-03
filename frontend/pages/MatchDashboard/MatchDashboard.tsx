import { useNavigate, useParams } from '@solidjs/router';
import { createMemo, Show } from 'solid-js';
import { ActionMenu } from '#components/ActionMenu';
import { AnchorButton, Button } from '#components/Button';
import { DesktopOnly } from '#components/DesktopOnly';
import { useMatchCreatorModal } from '#components/MatchCreatorModal';
import { useMatchSummaryModal } from '#components/MatchSummaryModal';
import { MobileOnly } from '#components/MobileOnly';
import { Paginator } from '#components/Paginator';
import { useSessionPresenceModal } from '#components/SessionPresenceModal';
import { Divider } from '#components/Widget';
import { useCan } from '#flib/identity';
import { useDeleteMatch } from '#flib/matchActions';
import { createResilientAsync } from '#flib/resilientAsync';
import { queryMatchSession, queryMatchTimeline } from '#flib/trpcCalls';
import { PermissionEnum } from '#shared/permissions';
import style from './MatchDashboard.module.scss';

export interface MatchDashboardParams {
  matchUuid: string;
  [key: string]: string | undefined;
}

export const MatchDashboard: Component = () => {
  const params = useParams<MatchDashboardParams>();
  const navigate = useNavigate();

  const timeline = createResilientAsync(
    () => params.matchUuid,
    queryMatchTimeline,
  );
  const session = createResilientAsync(
    () => params.matchUuid,
    queryMatchSession,
  );

  const can = useCan();
  const openSummary = useMatchSummaryModal();
  const openMatchCreator = useMatchCreatorModal();
  const openSessionPresence = useSessionPresenceModal();

  const match = () => timeline.latest?.match ?? null;
  const sessionMatches = createMemo(() =>
    (session.latest?.matches ?? []).toSorted(
      (a, b) => (a.startDate?.getTime() ?? 0) - (b.startDate?.getTime() ?? 0),
    ),
  );
  const getSessionHref = (offset: number) =>
    `/matches/${sessionMatches()[offset]?.uuid}`;
  const sessionIndex = () =>
    sessionMatches().findIndex((entry) => entry.uuid === params.matchUuid);

  const openEditor = () => {
    const current = match();

    if (current === null) return;

    openMatchCreator({ match: current });
  };

  const handleDelete = useDeleteMatch({
    onDeleted: () => navigate('/matches'),
  });

  return (
    <div class={style.outerContainer}>
      <div class={style.controls}>
        <DesktopOnly>
          <AnchorButton severity="secondary" href="/matches">
            Matches
          </AnchorButton>
        </DesktopOnly>

        <Show when={sessionMatches().length > 1 && sessionIndex() >= 0}>
          <Paginator
            total={sessionMatches().length}
            limit={1}
            offset={sessionIndex()}
            setOffset={(offset) => navigate(getSessionHref(offset))}
            getHref={getSessionHref}
          />
        </Show>

        <span class={style.spacer} />

        <DesktopOnly>
          <Button
            severity="secondary"
            onClick={() => openSummary(params.matchUuid)}
          >
            Summary
          </Button>
        </DesktopOnly>

        <AnchorButton
          severity="secondary"
          href={`/matches/${params.matchUuid}/timeline`}
        >
          Timeline
        </AnchorButton>

        <DesktopOnly>
          <Button
            severity="secondary"
            disabled={match() === null || !can(PermissionEnum.MATCHES_UPDATE)}
            onClick={openEditor}
          >
            Edit
          </Button>

          <Button
            severity="secondary"
            disabled={
              !can([
                PermissionEnum.PRESENCE_UPDATE,
                PermissionEnum.PLAYERS_READ,
              ])
            }
            onClick={() => openSessionPresence(params.matchUuid)}
          >
            Presence
          </Button>

          <Button
            severity="danger"
            disabled={match() === null || !can(PermissionEnum.MATCHES_DELETE)}
            loading={handleDelete.loading()}
            onClick={() => handleDelete(match()!)}
          >
            Delete
          </Button>
        </DesktopOnly>

        <MobileOnly>
          <ActionMenu
            label="Match actions"
            items={[
              {
                label: 'Summary',
                symbol: 'info',
                onSelect: () => openSummary(params.matchUuid),
              },
              {
                label: 'Edit',
                symbol: 'edit',
                disabled:
                  match() === null || !can(PermissionEnum.MATCHES_UPDATE),
                onSelect: openEditor,
              },
              {
                label: 'Presence',
                symbol: 'groups',
                disabled: !can([
                  PermissionEnum.PRESENCE_UPDATE,
                  PermissionEnum.PLAYERS_READ,
                ]),
                onSelect: () => openSessionPresence(params.matchUuid),
              },
              {
                label: 'Delete',
                symbol: 'delete',
                danger: true,
                disabled:
                  match() === null ||
                  !can(PermissionEnum.MATCHES_DELETE) ||
                  handleDelete.loading(),
                onSelect: () => handleDelete(match()!),
              },
            ]}
          />
        </MobileOnly>
      </div>

      <Divider />
    </div>
  );
};

export default MatchDashboard;
