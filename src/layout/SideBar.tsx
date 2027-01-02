import {
  BrandIcon,
  BoardIcon,
  ArchiveIcon,
  CogIcon,
} from '../assets/Icons';
import { NavLink } from 'react-router-dom';
import { useI18n } from '../i18n';
import { PAGE_PATHS, PAGE_TITLES } from '../constants/pages';

export default function Sidebar() {
  const { t } = useI18n();
  return (
    <aside
      className="flex w-60 min-w-60 flex-col border-r border-border bg-surface-low px-4 pb-4 pt-6 max-[56.25rem]:w-16 max-[56.25rem]:min-w-16 max-[56.25rem]:px-2"
      aria-label={t('Main navigation')}
    >
      <div className="flex items-center gap-1 px-2 max-[56.25rem]:justify-center max-[56.25rem]:px-0">
        <span
          className="grid place-items-center text-action"
          aria-hidden="true"
        >
          <BrandIcon className="h-10 w-10" />
        </span>
        <div>
          <div className="font-cetro text-[1.25rem]/[100%] uppercase first-letter:text-[1.1em] tracking-tight ">
            Cetro
          </div>
          <div className="text-caption text-muted">{t('Rule your life')}</div>
        </div>
      </div>

      <div className="mb-3 ml-2 mt-10 text-caption tracking-widest text-muted max-[56.25rem]:hidden">
        {t('PERSONAL WORKSPACE')}
      </div>

      <nav className="mt-2 grid gap-1 max-[56.25rem]:mt-10">
        {[
          {
            to: PAGE_PATHS.board,
            icon: <BoardIcon />,
            label: t(PAGE_TITLES.board),
          },
          {
            to: PAGE_PATHS.archive,
            icon: <ArchiveIcon />,
            label: t(PAGE_TITLES.archive),
          },
          {
            to: PAGE_PATHS.settings,
            icon: <CogIcon />,
            label: t(PAGE_TITLES.settings),
          },
        ].map(({ to, icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              `flex h-10 w-full items-center gap-3 rounded-md px-3 text-muted hover:bg-surface 
              max-[56.25rem]:justify-center max-[56.25rem]:px-0 [&_svg]:size-5 ${isActive ? 'bg-surface text-focus hover:text-font' : ''}`
            }
          >
            {icon} <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto">
        <div className="flex items-center gap-2 border-t border-border px-2 pt-3 text-label max-[56.25rem]:justify-center">
          <span className="grid size-7 place-items-center rounded-full bg-action-soft text-caption text-focus">
            E
          </span>
          <span className="max-[56.25rem]:hidden">{t('Personal')}</span>
          {/* <span className="ml-auto size-4 text-muted max-[56.25rem]:hidden">
            <MoreIcon />
          </span> */}
        </div>
      </div>
    </aside>
  );
}
