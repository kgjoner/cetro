
export default function DateField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <div className="mt-4">
      <label className="mb-2 block text-label text-muted" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="h-9 w-full rounded-md border border-border bg-surface-sunken px-2 text-font"
        type="date"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </div>
  );
}
