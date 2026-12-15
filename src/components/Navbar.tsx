import { motion } from 'motion/react';
import { faGithub } from '@fortawesome/free-brands-svg-icons';
import { faArrowUpFromBracket, faMoon, faSun } from '@fortawesome/free-solid-svg-icons';
import { COPY, type Lang } from '../lib/i18n';
import { Button, Icon, IconButton } from './ui';

export type ActiveTab = 'converter' | 'guide' | 'api' | 'opensource';

interface NavbarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  onTriggerUpload: () => void;
  lang: Lang;
  onSetLang: (lang: Lang) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  githubUrl: string;
}

/** Brand mark: a selected bezier anchor with its two handles. */
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <path
        d="M4 25C9 25 11 16 16 16S23 7 28 7"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M8.5 16H23.5" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="8.5" cy="16" r="2.4" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="23.5" cy="16" r="2.4" fill="var(--surface)" stroke="var(--accent)" strokeWidth="1.6" />
      <rect x="13" y="13" width="6" height="6" rx="1" fill="var(--accent)" />
    </svg>
  );
}

export function Navbar({
  activeTab,
  onSelectTab,
  onTriggerUpload,
  lang,
  onSetLang,
  theme,
  onToggleTheme,
  githubUrl,
}: NavbarProps) {
  const t = COPY[lang].nav;

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'converter', label: t.converter },
    { id: 'guide', label: t.guide },
    { id: 'api', label: t.api },
    { id: 'opensource', label: t.opensource },
  ];

  const NavLinks = ({ mobile = false }: { mobile?: boolean }) => (
    <>
      {navItems.map((item) => {
        const isActive = activeTab === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-current={isActive ? 'page' : undefined}
            className={`relative h-8 shrink-0 rounded-md px-3 text-[13px] font-medium transition-colors duration-150 ${
              isActive ? 'text-ink' : 'text-ink-3 hover:text-ink'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={mobile ? 'nav-pill-m' : 'nav-pill'}
                transition={{ type: 'spring', stiffness: 520, damping: 42 }}
                className="absolute inset-0 -z-10 rounded-md bg-sunken ring-1 ring-line-2 ring-inset"
              />
            )}
            {item.label}
          </button>
        );
      })}
    </>
  );

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/90 backdrop-blur-md supports-[backdrop-filter]:bg-surface/75">
      <div className="flex h-14 items-center gap-6 px-4 sm:px-5">
        <button
          type="button"
          onClick={() => onSelectTab('converter')}
          className="flex shrink-0 items-center gap-2 text-ink"
          aria-label="AlyaVector"
        >
          <BrandMark className="h-7 w-7" />
          <span className="font-wide text-[15px] font-extrabold">AlyaVector</span>
        </button>

        <nav aria-label="Navigasi utama" className="isolate hidden items-center gap-0.5 md:flex">
          <NavLinks />
        </nav>

        <div className="ml-auto flex items-center gap-1.5">
          <div
            role="radiogroup"
            aria-label={t.language}
            className="hidden h-8 items-center rounded-md text-[12px] font-semibold sm:flex"
          >
            {(['id', 'en'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                role="radio"
                aria-checked={lang === l}
                onClick={() => onSetLang(l)}
                className={`h-8 rounded-md px-2 uppercase transition-colors ${
                  lang === l ? 'text-ink' : 'text-ink-3 hover:text-ink-2'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
          <IconButton
            icon={theme === 'dark' ? faSun : faMoon}
            label={theme === 'dark' ? t.themeToLight : t.themeToDark}
            onClick={onToggleTheme}
          />
          <a
            href={githubUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={t.github}
            title={t.github}
            className="hidden h-8 w-8 items-center justify-center rounded-md text-[15px] text-ink-2 transition-colors hover:bg-sunken hover:text-ink sm:inline-flex"
          >
            <Icon icon={faGithub} />
          </a>
          <Button variant="primary" icon={faArrowUpFromBracket} onClick={onTriggerUpload} className="ml-1.5">
            <span className="hidden sm:inline">{t.cta}</span>
          </Button>
        </div>
      </div>

      <nav
        aria-label="Navigasi seluler"
        className="isolate flex items-center gap-0.5 overflow-x-auto border-t border-line-2 px-3 py-1.5 md:hidden"
      >
        <NavLinks mobile />
        <div className="ml-auto flex shrink-0 items-center pl-2 sm:hidden">
          <button
            type="button"
            onClick={() => onSetLang(lang === 'id' ? 'en' : 'id')}
            className="h-8 rounded-md px-2 text-[12px] font-semibold uppercase text-ink-2"
            aria-label={t.language}
          >
            {lang === 'id' ? 'EN' : 'ID'}
          </button>
        </div>
      </nav>
    </header>
  );
}
