import { useAction } from '@solidjs/router';
import { useConfirmModal } from '#components/ConfirmModal';
import { MatchConfirmSubject } from '#components/MatchConfirmSubject';
import {
  useBallLookup,
  usePlayerLookup,
  useTableLookup,
} from '#flib/entityLookup';
import { useLeagueTimeZone } from '#flib/leagueTimeZone';
import {
  type ButtonActionHandler,
  useHandleButtonAction,
} from '#flib/solidHelpers';
import { actionDeleteMatch } from '#flib/trpcCalls';
import { useToast } from '#providers/ToastProvider';
import type { Match } from '#shared/types/api/match';

export interface DeleteMatchOptions {
  onDeleted?: () => void;
}

export function useDeleteMatch(
  options: DeleteMatchOptions = {},
): ButtonActionHandler<(match: Match) => Promise<void>> {
  const [, actions] = useToast();
  const deleteMatch = useAction(actionDeleteMatch);
  const openConfirmModal = useConfirmModal();
  const timeZone = useLeagueTimeZone();
  const players = usePlayerLookup();
  const tables = useTableLookup();
  const balls = useBallLookup();

  return useHandleButtonAction(
    async (match: Match) => {
      const confirmed = await openConfirmModal({
        title: 'Delete Match',
        message: 'Delete this match?',
        subject: (
          <MatchConfirmSubject
            match={match}
            players={players}
            tables={tables}
            balls={balls}
            timeZone={timeZone()}
          />
        ),
        confirmText: 'Delete',
        severity: 'danger',
      });

      if (!confirmed) return;

      await deleteMatch(match.uuid);

      actions.success('Match deleted successfully!');
      options.onDeleted?.();
    },
    (err) => {
      console.error('Match deletion error:', err);
      actions.error('Failed to delete match');
    },
  );
}
