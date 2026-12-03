import style from './FilterWidget.module.scss';

export interface FilterFieldProps {
  label: string;

  wide?: boolean;
}

export const FilterField: ParentComponent<FilterFieldProps> = (props) => (
  <>
    <span class={style.label}>{props.label}:</span>
    <div classList={{ [style.control]: true, [style.wide]: !!props.wide }}>
      {props.children}
    </div>
  </>
);
