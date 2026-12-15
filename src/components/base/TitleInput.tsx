import './title-input.css';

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
  return (
    <>
      <label className="sr-only" htmlFor={id}>
        Title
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
