import { useLayoutEffect, useRef } from 'react';
import { useItemStore } from '../../stores/item';
import { useI18n } from '../../i18n';
import { applyMarkdownShortcut, editorMarkdown, markdownHtml, revealInlineSource, toggleInlineShortcut, removeListMarker, indentEditor, mergeLineIntoHeading } from './markdownEditor';

function DescriptionEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const editor = useRef<HTMLDivElement>(null);
  const initialValue = useRef(value);
  const activeSource = useRef<HTMLElement | null>(null);
  const allowFocusExit = useRef(false);
  const { t } = useI18n();

  useLayoutEffect(() => {
    const root = editor.current;
    if (!root) return;
    root.innerHTML = markdownHtml(initialValue.current);
    const updateSource = () => {
      root.querySelectorAll('[data-quote-active], [data-block-marker]').forEach((block) => {
        block.removeAttribute('data-quote-active');
        block.removeAttribute('data-block-marker');
      });
      const anchor = window.getSelection()?.anchorNode;
      const element = anchor instanceof HTMLElement ? anchor : anchor?.parentElement;
      const quote = element?.closest('blockquote');
      if (quote && root.contains(quote)) quote.setAttribute('data-quote-active', '');
      const heading = element?.closest('h1, h2, h3, h4, h5, h6');
      if (heading && root.contains(heading))
        heading.setAttribute('data-block-marker', '#'.repeat(Number(heading.tagName[1])) + ' ');
      const item = element?.closest('li');
      if (item && root.contains(item)) {
        const list = item.parentElement;
        const number = list ? Array.from(list.children).indexOf(item) + Number(list.getAttribute('start') ?? 1) : 1;
        item.setAttribute('data-block-marker', list?.tagName === 'OL' ? number + '. ' : '- ');
      }
      activeSource.current = revealInlineSource(root, activeSource.current);
    };
    document.addEventListener('selectionchange', updateSource);
    return () => document.removeEventListener('selectionchange', updateSource);
  }, []);

  return (
    <div
      ref={editor}
      className="prose-markdown min-h-64 w-full overflow-wrap-anywhere rounded-md border border-border bg-surface-sunken px-3 py-3 text-label text-font outline-none focus-visible:ring-1 focus-visible:ring-offset-2 focus-visible:ring-focus/50 focus-visible:ring-offset-focus transition-all duration-200"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={t('Description in Markdown')}
      data-placeholder={t('Add context, notes, or next steps…')}
      onInput={(event) => {
        applyMarkdownShortcut(event.currentTarget);
        onChange(editorMarkdown(event.currentTarget));
      }}
      onBlur={() => {
        const raw = activeSource.current;
        if (raw && editor.current?.contains(raw)) {
          const template = document.createElement('template');
          template.innerHTML = markdownHtml(raw.textContent ?? '');
          const paragraph = template.content.querySelector('p');
          if (paragraph) raw.replaceWith(...Array.from(paragraph.childNodes));
          else raw.replaceWith(document.createTextNode(raw.textContent ?? ''));
        }
        activeSource.current = null;
        allowFocusExit.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          allowFocusExit.current = true;
          return;
        }
        if (event.key === 'Tab' && !event.ctrlKey && !event.metaKey && !event.altKey) {
          if (allowFocusExit.current) {
            allowFocusExit.current = false;
            return;
          }
          event.preventDefault();
          indentEditor(event.currentTarget, event.shiftKey);
          onChange(editorMarkdown(event.currentTarget));
          return;
        }
        allowFocusExit.current = false;
        if (event.key === 'Backspace' && removeListMarker(event.currentTarget)) {
          event.preventDefault();
          onChange(editorMarkdown(event.currentTarget));
          return;
        }
        if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey &&
            ['b', 'i', 'e'].includes(event.key.toLowerCase())) {
          event.preventDefault();
          const marker = event.key.toLowerCase() === 'b' ? '**'
            : event.key.toLowerCase() === 'i' ? '*'
              : '`';
          activeSource.current = toggleInlineShortcut(event.currentTarget, marker, activeSource.current);
          onChange(editorMarkdown(event.currentTarget));
          return;
        }
        const selection = window.getSelection();
        const anchor = selection?.anchorNode;
        const element = anchor instanceof HTMLElement ? anchor : anchor?.parentElement;
        const quote = element?.closest('blockquote');
        const line = element?.closest('p, div, blockquote');
        const heading = element?.closest('h1, h2, h3, h4, h5, h6');
        if (event.key === 'Delete' && mergeLineIntoHeading(event.currentTarget, () => event.preventDefault())) {
          event.stopPropagation();
          onChange(editorMarkdown(event.currentTarget));
          return;
        }
        if (event.key === 'Backspace' && heading && selection?.isCollapsed && anchor) {
          const before = document.createRange();
          before.selectNodeContents(heading);
          before.setEnd(anchor, selection.anchorOffset);
          if (!before.toString()) {
            event.preventDefault();
            const paragraph = document.createElement('p');
            paragraph.append(...Array.from(heading.childNodes));
            heading.replaceWith(paragraph);
            const range = document.createRange();
            range.setStart(paragraph, 0);
            range.collapse(true);
            selection.removeAllRanges();
            selection.addRange(range);
            onChange(editorMarkdown(event.currentTarget));
            return;
          }
        }
        if (event.key === 'Backspace' && quote && selection?.isCollapsed && anchor) {
          const before = document.createRange();
          before.selectNodeContents(quote);
          before.setEnd(anchor, selection.anchorOffset);
          if (!before.toString()) {
            event.preventDefault();
            const offset = selection.anchorOffset;
            const children = Array.from(quote.childNodes);
            quote.replaceWith(...children);
            const range = document.createRange();
            if (event.currentTarget.contains(anchor)) {
              range.setStart(anchor, offset);
              range.collapse(true);
              selection.removeAllRanges();
              selection.addRange(range);
            }
            onChange(editorMarkdown(event.currentTarget));
            return;
          }
        }
        if (event.key !== 'Enter' || event.shiftKey) return;
        if (!quote || !line || line.textContent?.trim()) return;
        event.preventDefault();
        const next = document.createElement('div');
        next.append(document.createElement('br'));
        quote.after(next);
        if (quote === line) quote.remove();
        else {
          line.remove();
          if (!quote.textContent?.trim()) quote.remove();
        }
        const range = document.createRange();
        range.setStart(next, 0);
        range.collapse(true);
        selection?.removeAllRanges();
        selection?.addRange(range);
        onChange(editorMarkdown(event.currentTarget));
      }}
      onPaste={(event) => {
        event.preventDefault();
        const text = event.clipboardData.getData('text/plain');
        // Render pasted Markdown while keeping ordinary text paste predictable.
        if (/(^|\n)(#{1,6} |[-*] |\d+\. |> |\x60\x60\x60)|\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/.test(text))
          document.execCommand('insertHTML', false, markdownHtml(text));
        else document.execCommand('insertText', false, text);
      }}
    />
  );
}

export default function MarkdownInput({ onChange }: { onChange: (value: string) => void }) {
  const panel = useItemStore((state) => state.panel);
  const { t } = useI18n();
  if (!panel) return null;
  const key = panel.kind === 'edit' ? panel.item.id : 'create';

  return (
    <div>
      <div className="mb-2 text-label text-muted">{t('Description')}</div>
      <DescriptionEditor key={key} value={panel.input.description} onChange={onChange} />
      <span className="mt-2 block text-caption text-muted">{t('Markdown supported')} · {t('Tab indents. Press Escape, then Tab to leave the editor.')}</span>
    </div>
  );
}
