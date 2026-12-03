import { usePlayerProfileModal } from '#components/PlayerProfileModal';
import style from './PlayerLink.module.scss';

export interface PlayerLinkProps {
  uuid: string;
  name: string;
}

export const PlayerLink: Component<PlayerLinkProps> = (props) => {
  const openPlayerProfile = usePlayerProfileModal();

  return (
    <button
      class={style.link}
      type="button"
      onClick={() => openPlayerProfile(props.uuid)}
    >
      {props.name}
    </button>
  );
};
