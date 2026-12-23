import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from '../assets/Icons';
import { useI18n, translateError } from '../i18n';
import { STATUS_LABELS } from '../models/item';
import { useItemStore } from '../stores/item';

function Toast({ kind, children, onDismiss, action }: {
  kind: 'error' | 'info';
  children: React.ReactNode;
  onDismiss: () => void;
  action?: { label: string; onClick: () => void };
}) {
  const [leaving, setLeaving] = useState(false);
  const { t } = useI18n();
  useEffect(() => {
    if (!leaving) return;
    const timer = window.setTimeout(onDismiss, 200);
    return () => window.clearTimeout(timer);
  }, [leaving, onDismiss]);

  return (
    <div className={`toast pointer-events-auto relative overflow-hidden rounded-xl border border-border bg-surface-sunken text-font shadow-[0_0.5rem_1.75rem_rgba(38,35,32,0.16)] ${leaving ? 'toast-leaving' : 'toast-entering'}`}
      data-kind={kind} data-leaving={leaving || undefined}>
      <div role={kind === 'error' ? 'alert' : 'status'} className="flex items-start gap-3 px-4 py-3.5">
        <span aria-hidden="true" className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-full ${kind === 'error' ? 'bg-danger/10 text-danger' : 'bg-focus-soft text-focus'}`}>
          {kind === 'error'
            ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16h.01" strokeLinecap="round"/></svg>
            : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-4"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01" strokeLinecap="round"/></svg>}
        </span>
        <div className="min-w-0 flex-1 break-words pt-0.5 text-label">
          {children}
          {action && (
            <button
              type="button"
              onClick={() => {
                action.onClick();
                setLeaving(true);
              }}
              className="mt-2 text-label text-focus hover:underline"
            >
              {action.label}
            </button>
          )}
        </div>
        <button type="button" aria-label={t('Dismiss')} onClick={() => setLeaving(true)}
          className="-mr-1 grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-muted hover:bg-surface-low hover:text-font [&_svg]:size-4">
          <CloseIcon />
        </button>
      </div>
      {!leaving && <div aria-hidden="true" className="h-1 bg-border/40">
        <div className="toast-countdown h-full origin-left" onAnimationEnd={() => setLeaving(true)} />
      </div>}
    </div>
  );
}

export default function ToastViewport({ panelOpen = false }: { panelOpen?: boolean }) {
  const error = useItemStore((state) => state.loadError);
  const changes = useItemStore((state) => state.parentChanges);
  const hiddenParentNotice = useItemStore((state) => state.hiddenParentNotice);
  const childAttachToast = useItemStore((state) => state.childAttachToast);
  const restoredTagToast = useItemStore((state) => state.restoredTagToast);
  const dismissError = useItemStore((state) => state.dismissError);
  const dismissChanges = useItemStore((state) => state.dismissParentChanges);
  const dismissHiddenParentNotice = useItemStore((state) => state.dismissHiddenParentNotice);
  const dismissChildAttachToast = useItemStore((state) => state.dismissChildAttachToast);
  const dismissRestoredTagToast = useItemStore((state) => state.dismissRestoredTagToast);
  const undoAttachExistingChild = useItemStore((state) => state.undoAttachExistingChild);
  const { t, language } = useI18n();
  const [portalTarget, setPortalTarget] = useState<Element>(() => document.body);
  useEffect(() => {
    // Native modal dialogs make the rest of the document inert.
    const updateTarget = () => setPortalTarget(document.querySelector('dialog:modal') ?? document.body);
    const observer = new MutationObserver(updateTarget);
    observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
    updateTarget();
    return () => observer.disconnect();
  }, []);
  if (!error && !changes.length && !hiddenParentNotice && !childAttachToast && !restoredTagToast) return null;
  return createPortal(
    <div className={`toast-viewport pointer-events-none fixed right-4 z-50 grid w-[min(24rem,calc(100vw-2rem))] gap-3 ${panelOpen ? 'bottom-[5.25rem]' : 'bottom-4'}`}>
      {error && <Toast key={error} kind="error" onDismiss={dismissError}>
        {translateError(language, error)}
      </Toast>}
      {restoredTagToast && <Toast key={`restored-${restoredTagToast}`} kind="info" onDismiss={dismissRestoredTagToast}>
        {t('Restored removed tag "{name}"', { name: restoredTagToast })}
      </Toast>}
      {childAttachToast && <Toast key={`child-${childAttachToast.token}`} kind="info" onDismiss={dismissChildAttachToast} action={{ label: t('Undo'), onClick: () => void undoAttachExistingChild(childAttachToast.id) }}>
        <p>{['Backlog', 'Suspended', 'Done', 'Canceled'].includes(childAttachToast.parentStatus)
          ? t('Added item "{title}" · Parent is {status}', { title: childAttachToast.title, status: t(STATUS_LABELS[childAttachToast.parentStatus]) })
          : t('Added item "{title}"', { title: childAttachToast.title })}
        </p>
      </Toast>}
      {hiddenParentNotice && <Toast key="inactive-parent-hidden" kind="info" onDismiss={dismissHiddenParentNotice}>
        {t('Created under an inactive parent - hidden by current filter')}
      </Toast>}
      {!!changes.length && <Toast key={changes.map(change => `${change.id}:${change.status}`).join(',')} kind="info" onDismiss={dismissChanges}>
        <p className="font-semibold">{t('Parent statuses were updated automatically.')}</p>
        <ul className="mt-1 list-inside list-disc text-muted">
          {changes.map(change => <li key={change.id}>{change.title} · {t(STATUS_LABELS[change.status])}</li>)}
        </ul>
      </Toast>}
    </div>,
    portalTarget,
  );
}
