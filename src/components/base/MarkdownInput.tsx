import { useState } from 'react';
import { useItemStore } from '../../stores/item';

import ReactMarkdown from 'react-markdown';
import ModeToggle from './ModeToggle';
import './markdown-input.css';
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
      <div className="section-heading">
        <label>{t('Description')}</label>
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
          className="markdown-input"
          value={input.description}
          onChange={(event) => onChange(event.target.value)}
          placeholder={t('Add context, notes, or next steps…')}
          rows={12}
          aria-label={t('Description in Markdown')}
        />
      ) : (
        <div className="markdown-preview" aria-label={t('Markdown preview')}>
          {input.description.trim() ? (
            <ReactMarkdown>{input.description}</ReactMarkdown>
          ) : (
            <span className="muted-copy">{t('Nothing to preview yet.')}</span>
          )}
        </div>
      )}
      <span className="field-hint">{t('Markdown supported')}</span>
    </div>
  );
}
