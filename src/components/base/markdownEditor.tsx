import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown, { defaultUrlTransform } from 'react-markdown';

export function markdownHtml(markdown: string) {
  return renderToStaticMarkup(<ReactMarkdown>{markdown}</ReactMarkdown>);
}

function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\u200b/g, '').replace(/\u00a0/g, ' ');
  if (!(node instanceof HTMLElement)) return '';
  const content = Array.from(node.childNodes, inline).join('');
  switch (node.tagName) {
    case 'STRONG': case 'B': return `**${content}**`;
    case 'EM': case 'I': return `*${content}*`;
    case 'CODE': {
      const fence = content.includes('`') ? '``' : '`';
      return fence + content + fence;
    }
    case 'A': {
      const title = node.getAttribute('title');
      return `[${content}](${node.getAttribute('href') ?? ''}${title ? ' "' + title.replaceAll('"', String.fromCharCode(92) + '"') + '"' : ''})`;
    }
    case 'BR': return '\n';
    case 'IMG': return `![${node.getAttribute('alt') ?? ''}](${node.getAttribute('src') ?? ''})`;
    default: return content;
  }
}

function rangeForTextOffsets(scope: Node, start: number, end: number) {
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  let node = walker.nextNode() as Text | null;
  let offset = 0;
  let started = false;
  while (node) {
    const next = offset + node.data.length;
    if (!started && start <= next) {
      range.setStart(node, Math.max(0, start - offset));
      started = true;
    }
    if (started && end <= next) {
      range.setEnd(node, Math.max(0, end - offset));
      return range;
    }
    offset = next;
    node = walker.nextNode() as Text | null;
  }
  return null;
}

function block(node: Node): string {
  if (!(node instanceof HTMLElement)) return inline(node);
  const content = Array.from(node.childNodes, inline).join('');
  if (/^H[1-6]$/.test(node.tagName)) return '#'.repeat(Number(node.tagName[1])) + ' ' + content;
  if (node.tagName === 'PRE') {
    const value = node.textContent ?? '';
    const fence = value.includes('```') ? '````' : '```';
    const language = node.querySelector('code')?.className.match(/(?:^|\s)language-([^\s]+)/)?.[1] ?? '';
    return fence + language + '\n' + value.replace(/\n$/, '') + '\n' + fence;
  }
  if (node.tagName === 'BLOCKQUOTE')
    return Array.from(node.childNodes, block).join('\n\n').split('\n').map((line) => '> ' + line).join('\n');
  if (node.tagName === 'UL' || node.tagName === 'OL') {
    return Array.from(node.children).map((item, index) => {
      const marker = node.tagName === 'UL' ? '- ' : `${Number(node.getAttribute('start') ?? 1) + index}. `;
      const value = Array.from(item.childNodes, (child) =>
        child instanceof HTMLElement && ['UL', 'OL'].includes(child.tagName) ? '\n' + block(child) : inline(child),
      ).join('').trimEnd();
      return marker + value.replace(/\n/g, '\n  ');
    }).join('\n');
  }
  if (node.tagName === 'HR') return '---';
  return content;
}

export function mergeLineIntoHeading(root: HTMLElement, beforeMerge?: () => void): boolean {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.anchorNode || !root.contains(selection.anchorNode)) return false;
  const anchor = selection.anchorNode;
  const element = anchor instanceof HTMLElement ? anchor : anchor.parentElement;
  const line = element?.closest<HTMLElement>('p, div');
  const lineNode: Node = line && line !== root ? line : anchor.parentNode === root ? anchor : root;
  if (lineNode === root) return false;
  let headingNode = lineNode.nextSibling;
  while (headingNode?.nodeType === Node.TEXT_NODE && !headingNode.textContent?.trim())
    headingNode = headingNode.nextSibling;
  const heading = headingNode instanceof HTMLElement ? headingNode : null;
  if (!heading || !/^H[1-6]$/.test(heading.tagName)) return false;
  const after = document.createRange();
  after.selectNodeContents(lineNode);
  after.setStart(anchor, selection.anchorOffset);
  if (after.toString()) return false;
  beforeMerge?.();
  const inserted = lineNode instanceof Text ? [lineNode] : Array.from(lineNode.childNodes);
  while (inserted.length > 1 && inserted[inserted.length - 1] instanceof HTMLBRElement)
    inserted.pop()?.remove();
  if (inserted.length === 1 && inserted[0] instanceof HTMLBRElement) inserted.length = 0;
  heading.prepend(...inserted);
  if (lineNode.parentNode !== heading) lineNode.parentNode?.removeChild(lineNode);
  let separator = heading.previousSibling;
  while (separator?.nodeType === Node.TEXT_NODE && !separator.textContent?.trim()) {
    const previous = separator.previousSibling;
    separator.remove();
    separator = previous;
  }
  const range = document.createRange();
  if (inserted.length) range.setStartAfter(inserted[inserted.length - 1]);
  else range.setStart(heading, 0);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

export function editorMarkdown(root: HTMLElement): string {
  const blocks: string[] = [];
  let pending = '';
  for (const node of root.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && /^\s*\n\s*$/.test(node.textContent ?? '')) continue;
    if (node instanceof HTMLElement && /^(P|DIV|H[1-6]|UL|OL|PRE|BLOCKQUOTE|HR)$/.test(node.tagName)) {
      if (pending) { blocks.push(pending); pending = ''; }
      blocks.push(block(node));
    } else pending += inline(node);
  }
  if (pending) blocks.push(pending);
  return blocks.join('\n\n').replace(/\n+$/, '');
}

// Convert completed Markdown shortcuts at the caret while leaving unfinished syntax editable.
export function applyMarkdownShortcut(root: HTMLElement) {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.anchorNode || selection.anchorNode.nodeType !== Node.TEXT_NODE ||
      !root.contains(selection.anchorNode)) return;
  const text = selection.anchorNode as Text;
  if (text.parentElement?.closest('pre, code')) return;
  const offset = selection.anchorOffset;
  const parent = text.parentElement;
  // Recognize a block marker at the start even when text already follows it.
  const parentBlock = text.parentElement?.closest<HTMLElement>('p, div') ?? root;
  const line = parentBlock === root ? text.data : parentBlock.textContent ?? '';
  const heading = /^(#{1,6})[ \u00a0]/.exec(line);
  const list = /^([-*]|\d+\.)[ \u00a0]/.exec(line);
  const quote = /^>[ \u00a0]/.exec(line);
  const marker = heading ?? list ?? quote;
  if (marker && parent && (parent === root || parentBlock !== root) &&
      !parent.closest('li, blockquote, h1, h2, h3, h4, h5, h6')) {
    const scope = parentBlock === root ? text : parentBlock;
    const caret = document.createRange();
    caret.selectNodeContents(scope);
    caret.setEnd(text, offset);
    const caretOffset = caret.toString().length;
    const prefix = document.createRange();
    prefix.selectNodeContents(scope);
    const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    let remaining = marker[0].length;
    let last: Node | null = scope instanceof Text ? scope : walker.nextNode();
    while (last && remaining > (last.textContent?.length ?? 0)) {
      remaining -= last.textContent?.length ?? 0;
      last = walker.nextNode();
    }
    if (!last) return;
    prefix.setEnd(last, remaining);
    prefix.deleteContents();
    const container = document.createElement(heading ? 'h' + heading[1].length : quote ? 'blockquote' : list![1].endsWith('.') ? 'ol' : 'ul');
    const editable = list ? document.createElement('li') : container;
    if (list) {
      if (list[1].endsWith('.')) container.setAttribute('start', String(parseInt(list[1], 10)));
      container.append(editable);
    }
    if (scope instanceof Text) {
      scope.replaceWith(container);
      editable.append(scope);
    } else {
      editable.append(...Array.from(scope.childNodes));
      scope.replaceWith(container);
    }
    if (!editable.textContent && !editable.querySelector('br')) editable.append(document.createElement('br'));
    const target = document.createTreeWalker(editable, NodeFilter.SHOW_TEXT);
    let node = target.nextNode();
    let position = Math.max(0, caretOffset - marker[0].length);
    while (node && position > (node.textContent?.length ?? 0)) {
      position -= node.textContent?.length ?? 0;
      node = target.nextNode();
    }
    const range = document.createRange();
    if (node) range.setStart(node, Math.min(position, node.textContent?.length ?? 0));
    else range.setStart(editable, 0);
    range.collapse(true);
    selection.removeAllRanges();
    selection.addRange(range);
    return;
  }
  const inlineScope = parentBlock === root ? root : parentBlock;
  const beforeRange = document.createRange();
  beforeRange.selectNodeContents(inlineScope);
  beforeRange.setEnd(text, offset);
  const before = beforeRange.toString();
  const link = /\[([^\]\n]+)\]\(([^\s)]+)\)$/.exec(before);
  const match = /(\*\*([^*\n]+)\*\*|(?<!\*)\*([^*\n]+)\*|`([^`\n]+)`)$/.exec(before);
  if (!match && !link) return;
  if (link && !defaultUrlTransform(link[2])) return;
  const element = document.createElement(link ? 'a' : match![2] ? 'strong' : match![3] ? 'em' : 'code');
  element.dataset.markdownConverted = '';
  window.setTimeout(() => element.removeAttribute('data-markdown-converted'), 0);
  if (link) {
    element.textContent = link[1];
    element.setAttribute('href', defaultUrlTransform(link[2]));
  } else element.textContent = match![2] ?? match![3] ?? match![4];
  const range = rangeForTextOffsets(inlineScope, before.length - (link ?? match)![0].length, before.length);
  if (!range) return;
  range.deleteContents();
  range.insertNode(element);
  const after = document.createTextNode('\u200b');
  element.after(after);
  range.setStart(after, 1);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
}

// Reveal the source of a formatted span while the caret is editing it.
export function revealInlineSource(root: HTMLElement, previous: HTMLElement | null): HTMLElement | null {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.anchorNode || !root.contains(selection.anchorNode)) return previous;
  if (previous?.contains(selection.anchorNode)) return previous;

  if (previous && root.contains(previous)) {
    const template = document.createElement('template');
    template.innerHTML = markdownHtml(previous.textContent ?? '');
    const paragraph = template.content.querySelector('p');
    if (paragraph) previous.replaceWith(...Array.from(paragraph.childNodes));
    else previous.replaceWith(document.createTextNode(previous.textContent ?? ''));
  }

  const anchor = selection.anchorNode;
  const element = anchor instanceof HTMLElement ? anchor : anchor.parentElement;
  let formatted = element?.closest<HTMLElement>('strong, em, code, a') ?? null;
  if (!formatted && anchor.nodeType === Node.TEXT_NODE) {
    const text = anchor as Text;
    if (selection.anchorOffset === 0) {
      const sibling = text.previousSibling;
      if (sibling instanceof HTMLElement && sibling.matches('strong, em, code, a')) formatted = sibling;
    }
    if (!formatted && selection.anchorOffset === text.length) {
      const sibling = text.nextSibling;
      if (sibling instanceof HTMLElement && sibling.matches('strong, em, code, a')) formatted = sibling;
    }
    // The shortcut converter leaves a caret placeholder after a formatted span.
    if (!formatted && /^[\u200b]*$/.test(text.data) && text.previousSibling instanceof HTMLElement &&
        text.previousSibling.matches('strong, em, code, a')) formatted = text.previousSibling;
  }
  if (!formatted || !root.contains(formatted) || formatted.closest('pre')) return null;
  if (formatted.hasAttribute('data-markdown-converted')) {
    formatted.removeAttribute('data-markdown-converted');
    return null;
  }

  const source = inline(formatted);
  const prefix = formatted.matches('strong') ? 2 : 1;
  let offset: number;
  if (formatted.contains(anchor)) {
    const before = document.createRange();
    before.selectNodeContents(formatted);
    before.setEnd(anchor, selection.anchorOffset);
    offset = prefix + before.toString().length;
  } else {
    const follows = Boolean(formatted.compareDocumentPosition(anchor) & Node.DOCUMENT_POSITION_FOLLOWING);
    offset = follows ? source.length : 0;
  }
  const raw = document.createElement('span');
  raw.dataset.markdownSource = 'inline';
  raw.textContent = source;
  formatted.replaceWith(raw);
  const range = document.createRange();
  range.setStart(raw.firstChild!, Math.min(offset, source.length));
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  return raw;
}

export function toggleInlineShortcut(root: HTMLElement, marker: '*' | '**' | '`', active: HTMLElement | null) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.anchorNode || !root.contains(selection.anchorNode)) return active;
  const range = selection.getRangeAt(0);
  // A caret at the visual end of a mark should start the next mark outside it.
  if (active?.contains(range.startContainer) && range.collapsed) {
    const before = document.createRange();
    before.selectNodeContents(active);
    before.setEnd(range.startContainer, range.startOffset);
    const value = active.textContent ?? '';
    const existing = value.startsWith('**') && value.endsWith('**') ? '**'
      : value.startsWith('*') && value.endsWith('*') ? '*' : null;
    if (existing && existing !== marker && before.toString().length === value.length - existing.length) {
      const template = document.createElement('template');
      template.innerHTML = markdownHtml(value);
      const paragraph = template.content.querySelector('p');
      const nodes = Array.from(paragraph?.childNodes ?? []);
      if (nodes.length) {
        active.replaceWith(...nodes);
        range.setStartAfter(nodes[nodes.length - 1]);
        range.collapse(true);
        selection.removeAllRanges();
        selection.addRange(range);
        return toggleInlineShortcut(root, marker, null);
      }
    }
  }
  if (active?.contains(range.startContainer) && active.contains(range.endContainer) && range.collapsed) {
    const value = active.textContent ?? '';
    const startsWithMarker = value.startsWith(marker) &&
      (marker !== '*' || !value.startsWith('**'));
    const endsWithMarker = value.endsWith(marker) &&
      (marker !== '*' || !value.endsWith('**'));
    const existing = startsWithMarker && endsWithMarker ? marker : null;
    if (existing) {
      const before = document.createRange();
      before.selectNodeContents(active);
      before.setEnd(range.startContainer, range.startOffset);
      const offset = Math.max(0, Math.min(value.length - marker.length * 2, before.toString().length - marker.length));
      active.textContent = value.slice(marker.length, -marker.length);
      const next = document.createRange();
      const text = active.firstChild ?? active.appendChild(document.createTextNode(''));
      next.setStart(text, offset);
      next.collapse(true);
      selection.removeAllRanges();
      selection.addRange(next);
      return active;
    }
  }
  let source: HTMLElement;
  let start: number;
  let end: number;
  if (active?.contains(range.startContainer) && active.contains(range.endContainer)) {
    source = active;
    const before = document.createRange();
    before.selectNodeContents(source);
    before.setEnd(range.startContainer, range.startOffset);
    start = before.toString().length;
    end = start + range.toString().length;
    const value = source.textContent ?? '';
    const wrapped = value.slice(0, start).endsWith(marker) && value.slice(end).startsWith(marker) &&
      (marker === '**' || (!value.slice(0, start).endsWith('**') && !value.slice(end).startsWith('**')));
    if (wrapped) {
      source.textContent = value.slice(0, start - marker.length) + value.slice(start, end) + value.slice(end + marker.length);
      start -= marker.length;
      end -= marker.length;
    } else {
      source.textContent = value.slice(0, start) + marker + value.slice(start, end) + marker + value.slice(end);
      start += marker.length;
      end += marker.length;
    }
  } else {
    if (range.collapsed && range.startContainer.nodeType === Node.TEXT_NODE) {
      const text = range.startContainer as Text;
      const offset = range.startOffset;
      const isWord = (character: string) => /[\p{L}\p{N}_-]/u.test(character);
      let start = offset;
      let end = offset;
      while (start > 0 && isWord(text.data[start - 1])) start -= 1;
      while (end < text.data.length && isWord(text.data[end])) end += 1;
      if (start !== end) {
        range.setStart(text, start);
        range.setEnd(text, end);
      }
    }
    const selected = range.toString();
    source = document.createElement('span');
    source.dataset.markdownSource = 'inline';
    source.textContent = marker + selected + marker;
    range.deleteContents();
    range.insertNode(source);
    start = marker.length;
    end = start + selected.length;
  }
  const text = source.firstChild!;
  const next = document.createRange();
  next.setStart(text, start);
  next.setEnd(text, end);
  selection.removeAllRanges();
  selection.addRange(next);
  return source;
}

function removeTopLevelListMarker(item: HTMLElement, list: HTMLElement, caretOffset: number) {
  const selection = window.getSelection();
  if (!selection) return false;
  const items = Array.from(list.children);
  const index = items.indexOf(item);
  const start = Number(list.getAttribute('start') ?? 1);
  const preceding = list.cloneNode(false) as HTMLElement;
  const following = list.cloneNode(false) as HTMLElement;
  preceding.removeAttribute('data-block-marker');
  following.removeAttribute('data-block-marker');
  if (list.tagName === 'OL') following.setAttribute('start', String(start + index + 1));
  preceding.append(...items.slice(0, index));
  following.append(...items.slice(index + 1));
  const paragraph = document.createElement('div');
  const nested = Array.from(item.children).filter((child) => ['UL', 'OL'].includes(child.tagName));
  paragraph.append(...Array.from(item.childNodes).filter((child) => !nested.includes(child as Element)));
  if (!paragraph.childNodes.length) paragraph.append(document.createElement('br'));
  const replacement: Node[] = [];
  if (preceding.children.length) replacement.push(preceding);
  replacement.push(paragraph, ...nested);
  if (following.children.length) replacement.push(following);
  list.replaceWith(...replacement);

  const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  let remaining = caretOffset;
  while (node && remaining > (node.data.length ?? 0)) {
    remaining -= node.data.length;
    node = walker.nextNode() as Text | null;
  }
  const range = document.createRange();
  if (node) range.setStart(node, Math.min(remaining, node.data.length));
  else range.setStart(paragraph, 0);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  return true;
}

function indentationElement() {
  const indentation = document.createElement('span');
  indentation.dataset.markdownIndent = '';
  indentation.contentEditable = 'false';
  indentation.textContent = '\u00a0\u00a0';
  return indentation;
}

// Remove the current list level without deleting the item's content.
export function removeListMarker(root: HTMLElement): boolean {
  const selection = window.getSelection();
  if (!selection?.isCollapsed || !selection.anchorNode) return false;
  const anchor = selection.anchorNode;
  const element = anchor instanceof HTMLElement ? anchor : anchor.parentElement;
  const item = element?.closest('li');
  const list = item?.parentElement;
  if (!item || !list || !root.contains(item) || !['UL', 'OL'].includes(list.tagName)) return false;
  const before = document.createRange();
  before.selectNodeContents(item);
  before.setEnd(anchor, selection.anchorOffset);
  if (before.toString()) return false;
  if (list.parentElement?.closest('li')) {
    document.execCommand('outdent');
    return true;
  }
  return removeTopLevelListMarker(item, list, 0);
}

export function indentEditor(root: HTMLElement, outdent: boolean) {
  const selection = window.getSelection();
  if (!selection?.rangeCount || !selection.anchorNode || !root.contains(selection.anchorNode)) return;
  const anchor = selection.anchorNode;
  const element = anchor instanceof HTMLElement ? anchor : anchor.parentElement;
  if (element?.closest('li')) {
    if (!outdent) document.execCommand('indent');
    else {
      const item = element.closest<HTMLLIElement>('li')!;
      const list = item.parentElement!;
      if (list.parentElement?.closest('li')) document.execCommand('outdent');
      else {
        const before = document.createRange();
        before.selectNodeContents(item);
        before.setEnd(anchor, selection.anchorOffset);
        removeTopLevelListMarker(item, list, before.toString().length);
      }
    }
    return;
  }
  const range = selection.getRangeAt(0);
  const closest = element?.closest<HTMLElement>('p, div, h1, h2, h3, h4, h5, h6, blockquote');
  const rootChild = anchor === root
    ? root.childNodes[selection.anchorOffset] ?? root.childNodes[selection.anchorOffset - 1]
    : null;
  const block: Node = closest && closest !== root
    ? closest
    : anchor.parentNode === root
      ? anchor
      : rootChild?.nodeType === Node.ELEMENT_NODE
        ? rootChild
        : root;
  const blocks: Node[] = range.collapsed ? [block] : Array.from(root.querySelectorAll<HTMLElement>('p, div, h1, h2, h3, h4, h5, h6'))
    .filter((candidate) => range.intersectsNode(candidate) && !candidate.querySelector('p, div'));
  if (!blocks.length) blocks.push(block);
  const saved = range.cloneRange();
  for (const line of blocks) {
    const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const first = line instanceof Text ? line : walker.nextNode() as Text | null;
    let atIndentationStart = false;
    if (!outdent && range.collapsed && blocks.length === 1) {
      const before = document.createRange();
      before.selectNodeContents(line);
      before.setEnd(anchor, selection.anchorOffset);
      atIndentationStart = !before.toString();
    }
    if (outdent) {
      const indentation = line instanceof HTMLElement
        ? line.querySelector<HTMLElement>(':scope > [data-markdown-indent]')
        : null;
      if (indentation) indentation.remove();
      else if (first) {
        const count = /^[ \u00a0]{1,2}/.exec(first.data)?.[0].length ?? 0;
        if (count) first.deleteData(0, count);
      }
    } else {
      const indentation = indentationElement();
      if (line instanceof Text) line.before(indentation);
      else line.insertBefore(indentation, line.firstChild);
      if (atIndentationStart) {
        saved.setStartAfter(indentation);
        saved.collapse(true);
      }
    }
  }
  selection.removeAllRanges();
  selection.addRange(saved);
}
