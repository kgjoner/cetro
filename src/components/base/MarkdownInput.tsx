import { useState } from 'react';
import { useItemStore } from '../../stores/item';

import ReactMarkdown from 'react-markdown';
import ModeToggle from './ModeToggle';
import { useI18n } from '../../i18n';

export default function MarkdownInput({
  onChange,
}: {
  onChange: (value: string) => void;
}) {
  const panel = useItemStore((state) => state.panel);
  const { t } = useI18n();
  const [descriptionMode, setDescriptionMode] = useState<'edit' | 'preview'>(
    'edit',
  );

  if (!panel) return null;
  const input = panel.input;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <label className="text-sm font-semibold text-font">
          {t('Description')}
        </label>
        <ModeToggle
          modes={[
            { label: 'Edit', value: 'edit' },
            { label: 'Preview', value: 'preview' },
          ]}
          selectedMode={descriptionMode}
          selectMode={setDescriptionMode}
        />
      </div>
      {descriptionMode === 'edit' ? (
        <textarea
          className="min-h-64 w-full resize-y rounded-md border border-border bg-surface-sunken px-3 py-3 text-sm leading-relaxed text-font placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus"
          value={input.description}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('Add context, notes, or next steps…')}
          rows={12}
          aria-label={t('Description in Markdown')}
        />
      ) : (
        <div
          className="prose-markdown min-h-64 w-full overflow-wrap-anywhere rounded-md border border-border bg-surface-sunken px-3 py-3 text-sm leading-relaxed text-font"
          aria-label={t('Markdown preview')}
        >
          {input.description.trim() ? (
            <ReactMarkdown>{input.description}</ReactMarkdown>
          ) : (
            <span className="text-muted">{t('Nothing to preview yet.')}</span>
          )}
        </div>
      )}
      <span className="mt-2 block text-xs text-muted">
        {t('Markdown supported')}
      </span>
    </div>
  );
}
