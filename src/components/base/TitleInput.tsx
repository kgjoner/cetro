import './title-input.css';
import { useI18n } from '../../i18n';

export default function TitleInput({
  id,
  value,
  onChange,
  placeholder,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const { t } = useI18n();
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        {t('Title')}
      </label>
      <input
        id={id}
        className="title-input"
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
    </>
  );
}
