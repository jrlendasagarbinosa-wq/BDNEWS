import type { User } from 'firebase/auth';
import { LogIn, LogOut, Menu, Plus, X } from 'lucide-react';
import { useState } from 'react';
import type { Language, ViewRoute } from '../types';

interface TopBarProps {
  activeView: ViewRoute;
  onNavigate: (view: ViewRoute) => void;
  onOpenReportModal: () => void;
  lang: Language;
  user: User | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: ViewRoute; bn: string; en: string }[] = [
  { id: 'map', bn: 'মানচিত্র', en: 'Map' },
  { id: 'overview', bn: 'এক নজরে', en: 'Overview' },
  { id: 'districts', bn: 'জেলা ও থানা', en: 'Districts' },
  { id: 'reports', bn: 'রিপোর্টসমূহ', en: 'Reports' },
  { id: 'statistics', bn: 'পরিসংখ্যান', en: 'Analytics' },
  { id: 'about', bn: 'সূত্র ও তথ্য', en: 'Sources' },
];

export function TopBar({
  activeView,
  onNavigate,
  onOpenReportModal,
  lang,
  user,
  onSignIn,
  onSignOut,
}: TopBarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSelect = (id: ViewRoute) => {
    onNavigate(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-[1100] border-b border-[#E2E6E3] bg-[#FFFFFF]/95 backdrop-blur-md dark:border-[#272D29] dark:bg-[#141716]/95">
      <div className="mx-auto flex h-[60px] max-w-[1440px] items-center justify-between gap-8 px-4 md:px-6">
        {/* Zone 1: Single-element brand wordmark */}
        <button
          type="button"
          onClick={() => handleSelect('map')}
          className="font-editorial cursor-pointer text-[19px] font-bold tracking-tight text-[#183D34] transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 dark:text-[#F1F3F2]"
        >
          {lang === 'bn' ? 'বাংলাদেশের ক্রাইম ম্যাপ' : 'Bangladesh Crime Map'}
        </button>

        {/* Zone 2: Clean single-line typography navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-6 md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={`relative cursor-pointer py-1.5 text-[14.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[#183D34] dark:text-[#34D399]'
                    : 'text-[#525D57] hover:text-[#111815] dark:text-[#9CA6A0] dark:hover:text-[#F1F3F2]'
                }`}
              >
                {lang === 'bn' ? item.bn : item.en}
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute right-0 bottom-0 left-0 h-[2px] rounded-full bg-[#183D34] dark:bg-[#34D399]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Auth chip + primary action button (+ mobile menu button) */}
        <div className="flex items-center gap-2 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={onSignOut}
              title={user.email ?? 'Sign out'}
              className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCE2DE] bg-white px-2.5 text-[12.5px] font-medium text-[#1F2723] transition-colors hover:bg-[#F2F4F3] sm:inline-flex whitespace-nowrap shrink-0 dark:border-[#2E3531] dark:bg-[#1D221F] dark:text-[#E5E9E6]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'সাইন আউট' : 'Sign out'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DCE2DE] bg-white px-2.5 text-[12.5px] font-medium text-[#183D34] transition-colors hover:bg-[#F2F4F3] sm:inline-flex whitespace-nowrap shrink-0 dark:border-[#2E3531] dark:bg-[#1D221F] dark:text-[#34D399]"
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>{lang === 'bn' ? 'লগইন' : 'Sign in'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenReportModal}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-[#183D34] px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-[#123029] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#183D34] whitespace-nowrap shrink-0 dark:bg-[#10B981] dark:text-[#0B1411] dark:hover:bg-[#34D399]"
          >
            <Plus className="h-4 w-4" strokeWidth={2.4} />
            <span>{lang === 'bn' ? 'রিপোর্ট জমা দিন' : 'Report Incident'}</span>
          </button>

          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-[#E2E6E3] text-[#111815] md:hidden dark:border-[#2C332F] dark:text-[#F1F3F2]"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E2E6E3] bg-white px-4 py-3 md:hidden dark:border-[#272D29] dark:bg-[#161A18]">
          <div className="grid grid-cols-2 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`flex h-11 cursor-pointer items-center justify-start rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#183D34] text-white dark:bg-[#10B981] dark:text-[#0B1411]'
                      : 'text-[#3D4742] hover:bg-[#F2F4F3] dark:text-[#C5CCC8] dark:hover:bg-[#212724]'
                  }`}
                >
                  {lang === 'bn' ? item.bn : item.en}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
