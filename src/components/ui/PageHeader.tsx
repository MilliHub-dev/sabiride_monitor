interface Props {
  /** Kept for call sites; the shell header now shows the page title. */
  title?: string;
  count?: number;
  noun?: string;
  /** For nouns that don't just add an s. */
  plural?: string;
}

/** Record count line above a data table. The title lives in the shell header. */
export default function PageHeader({ count, noun, plural }: Props) {
  if (count === undefined) return null;
  return (
    <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--color-text-secondary)' }}>
      {count.toLocaleString()} {count === 1 ? noun : plural ?? `${noun}s`}
    </p>
  );
}
