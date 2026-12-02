import { Keyboard, Search } from 'lucide-react';
import { Fragment, useEffect, useId, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Button, Dialog, SearchField, type IconComponent } from '../../studymatch-ui';
import type { Role } from '../../types/enums';
import { dialogOpen, GO_TO, GO_TO_WINDOW, isMac, isTyping } from './goTo';
import { matches, QUICK_LIMIT, sourcesFor, type QuickGroup, type QuickItem } from './quickSearch';
import './quickNav.css';

export interface QuickPage {
  key: string;
  label: string;
  icon: IconComponent;
  path: string;
}

interface QuickNavProps {
  role: Role;
  pages: QuickPage[];
}

const GROUPS: QuickGroup[] = ['pages', 'subjects', 'students'];
// staff students are searched on the server once two letters are typed, after a short pause
const FIND_FROM = 2;
const FIND_DELAY = 250;

// The search button in the header, the Ctrl/⌘ K menu and the shortcuts sheet (#537)
export function QuickNav({ role, pages }: QuickNavProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const items = useMemo(() => pages.map((page): QuickItem => ({
    id: `page-${page.key}`, group: 'pages', label: page.label, icon: page.icon, path: page.path, shortcut: GO_TO[page.key],
  })), [pages]);

  useEffect(() => {
    let pressedG = 0;
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        if (!open && dialogOpen()) return;
        event.preventDefault();
        setOpen(!open);
        return;
      }
      if (event.metaKey || event.ctrlKey || event.altKey || isTyping(event.target) || dialogOpen()) {
        pressedG = 0;
        return;
      }
      if (event.key === '?') {
        event.preventDefault();
        setHelp(true);
        return;
      }
      const key = event.key.toLowerCase();
      if (pressedG && Date.now() - pressedG < GO_TO_WINDOW) {
        pressedG = 0;
        const page = items.find(item => item.shortcut === key);
        if (page) {
          event.preventDefault();
          navigate(page.path);
        }
        return;
      }
      pressedG = key === 'g' ? Date.now() : 0;
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, navigate]);

  return (
    <>
      <button type="button" className="quick-nav__trigger" onClick={() => setOpen(true)} aria-label={t('quickNav.search')} aria-keyshortcuts="Control+K Meta+K">
        <Search size={18} strokeWidth={2.25} aria-hidden />
        <span className="quick-nav__trigger-label">{t('quickNav.search')}</span>
        <kbd aria-hidden>{isMac() ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      <QuickMenu role={role} pages={items} open={open} onClose={() => setOpen(false)} onHelp={() => {
        setOpen(false);
        setHelp(true);
      }} />
      <ShortcutsDialog pages={items} open={help} onClose={() => setHelp(false)} />
    </>
  );
}

interface QuickMenuProps {
  role: Role;
  pages: QuickItem[];
  open: boolean;
  onClose: () => void;
  onHelp: () => void;
}

function QuickMenu({ role, pages, open, onClose, onHelp }: QuickMenuProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const sources = sourcesFor(role);
  const listId = useId();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [loaded, setLoaded] = useState<QuickItem[]>();
  const [failed, setFailed] = useState(false);
  // what the server answered for a query; a failure is kept too, so that query stops "searching"
  const [found, setFound] = useState<{ query: string; items: QuickItem[]; failed?: boolean }>();
  const typed = query.trim();
  const finding = sources.find !== undefined && typed.length >= FIND_FROM;

  // the short lists load the first time the menu opens, and again after a failure (close() clears it)
  useEffect(() => {
    if (!open || loaded || !sources.load) return;
    let current = true;
    sources.load().then(list => current && setLoaded(list), () => current && setFailed(true));
    return () => { current = false; };
  }, [open, loaded, sources]);

  useEffect(() => {
    if (!finding || !sources.find) return;
    let current = true;
    const timer = window.setTimeout(() => {
      sources.find?.(typed).then(
        list => current && setFound({ query: typed, items: list }),
        () => current && setFound({ query: typed, items: [], failed: true }),
      );
    }, FIND_DELAY);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [finding, typed, sources]);

  const results = GROUPS.map(group => {
    if (group === 'pages') return { group, items: typed ? pages.filter(item => matches(item, typed)) : pages };
    if (!typed) return { group, items: [] };
    const server = found?.query === typed ? found.items.filter(item => item.group === group) : [];
    const local = (loaded ?? []).filter(item => item.group === group && matches(item, typed));
    return { group, items: [...local, ...server].slice(0, QUICK_LIMIT) };
  }).filter(result => result.items.length);
  const flat = results.flatMap(result => result.items);
  const searching = (finding && found?.query !== typed) || (open && sources.load !== undefined && !loaded && !failed && typed !== '');
  const findFailed = finding && found?.query === typed && found.failed;
  const current = flat[Math.min(active, flat.length - 1)];

  // the arrows can pick an option below the end of the list, so it scrolls into view
  const activeId = current ? `${listId}-${current.id}` : undefined;
  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [activeId]);

  const close = () => {
    setQuery('');
    setActive(0);
    setFailed(false);
    onClose();
  };
  const go = (item: QuickItem) => {
    close();
    navigate(item.path);
  };
  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (!flat.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((flat.indexOf(current) + step + flat.length) % flat.length);
    } else if (event.key === 'Enter' && current) {
      event.preventDefault();
      go(current);
    }
  };

  return (
    <Dialog open={open} onClose={close} title={t('quickNav.title')} className="quick-nav">
      <SearchField
        data-autofocus
        value={query}
        onValueChange={value => {
          setQuery(value);
          setActive(0);
        }}
        onKeyDown={onKeyDown}
        placeholder={t(`quickNav.placeholders.${role}`)}
        role="combobox"
        aria-expanded={flat.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        autoComplete="off"
      />
      <ul className="quick-nav__list" id={listId} role="listbox" aria-label={t('quickNav.title')}>
        {results.map(result => (
          <li key={result.group} role="presentation">
            <div className="quick-nav__group" id={`${listId}-${result.group}`}>{t(`quickNav.groups.${result.group}`)}</div>
            <ul role="group" aria-labelledby={`${listId}-${result.group}`}>
              {result.items.map(item => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.id}
                    id={`${listId}-${item.id}`}
                    role="option"
                    aria-selected={item === current}
                    className="quick-nav__option"
                    onClick={() => go(item)}
                    onMouseMove={() => item !== current && setActive(flat.indexOf(item))}
                  >
                    <Icon size={18} aria-hidden />
                    <span className="quick-nav__label">{item.label}</span>
                    {item.hint && <span className="quick-nav__hint">{item.hint}</span>}
                    {item.shortcut && <ShortcutKeys letter={item.shortcut} />}
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      <p className="quick-nav__status sm-caption" role="status">
        {searching ? t('quickNav.searching')
          : findFailed ? t('quickNav.findFailed')
          : typed && !flat.length ? t('quickNav.noResults', { query: typed })
          : failed ? t('quickNav.loadFailed') : ''}
      </p>
      <div className="quick-nav__footer">
        <span className="quick-nav__keys sm-caption">
          <span><kbd>↑</kbd><kbd>↓</kbd> {t('quickNav.move')}</span>
          <span><kbd>Enter</kbd> {t('quickNav.open')}</span>
        </span>
        <Button size="sm" variant="ghost" icon={Keyboard} onClick={onHelp}>{t('quickNav.shortcuts')}</Button>
      </div>
    </Dialog>
  );
}

function ShortcutKeys({ letter }: { letter: string }) {
  const { t } = useTranslation();
  return (
    <span className="quick-nav__shortcut">
      <kbd>G</kbd><span className="sm-visually-hidden"> {t('quickNav.then')} </span><kbd>{letter.toUpperCase()}</kbd>
    </span>
  );
}

interface ShortcutsDialogProps {
  pages: QuickItem[];
  open: boolean;
  onClose: () => void;
}

function ShortcutsDialog({ pages, open, onClose }: ShortcutsDialogProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onClose={onClose} title={t('quickNav.shortcuts')} description={t('quickNav.goToHint')} icon={Keyboard} className="quick-nav-help">
      <dl className="quick-nav-help__list">
        <dt><kbd>{isMac() ? '⌘' : 'Ctrl'}</kbd><kbd>K</kbd></dt>
        <dd>{t('quickNav.openSearch')}</dd>
        <dt><kbd>?</kbd></dt>
        <dd>{t('quickNav.showShortcuts')}</dd>
        {pages.filter(page => page.shortcut).map(page => (
          <Fragment key={page.id}>
            <dt><ShortcutKeys letter={page.shortcut ?? ''} /></dt>
            <dd>{page.label}</dd>
          </Fragment>
        ))}
      </dl>
    </Dialog>
  );
}
