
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
      <label className="mb-2 block text-sm font-semibold text-font" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="h-9 w-full rounded-md border border-border bg-surface-sunken px-2 text-font focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus"
        type="date"
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </div>
  );
}
