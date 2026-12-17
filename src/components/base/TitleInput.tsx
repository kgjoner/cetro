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
        className="block w-full rounded px-2 py-1 text-3xl font-semibold leading-tight tracking-tight text-font placeholder:text-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoComplete="off"
      />
    </>
  );
}
