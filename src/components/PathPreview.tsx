/** Keep the end of a long path visible as the available width changes. */
export default function PathPreview({ path }: { path: string }) {
  const characters = Array.from(path);
  const tailLength = Math.min(16, Math.floor(characters.length / 2));
  const head = characters.slice(0, characters.length - tailLength).join('');
  const tail = characters.slice(characters.length - tailLength).join('');

  return (
    <span
      title={path}
      aria-label={path}
      className="flex min-w-0 font-mono text-caption text-muted"
    >
      <span aria-hidden="true" className="min-w-0 truncate">
        {head}
      </span>
      <span aria-hidden="true" className="shrink-0">
        {tail}
      </span>
    </span>
  );
}
