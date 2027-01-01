import React from 'react';
import { Briefcase, Grid2x2, Home, ShieldCheck, User as UserIcon } from 'lucide-react';
import { AppView, User } from '../types.ts';
import { Logo } from './Logo.tsx';

interface NavbarProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  onOpenAuth: (tab?: 'login' | 'register' | 'admin-setup') => void;
  onOpenPostJob: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  view,
  onNavigate,
  user,
  onOpenAuth,
  onOpenPostJob,
}) => {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'الوظائف' },
    { id: 'categories', label: 'الأقسام' },
    { id: 'plans', label: 'باقات الشركات' },
  ];

  if (user?.role === 'employer') {
    navItems.push({ id: 'employer', label: 'إعلاناتي' });
  }
  if (user?.role === 'admin') {
    navItems.push({ id: 'admin', label: 'الإدارة' });
  }
  if (user) {
    navItems.push({ id: 'profile', label: 'حسابي' });
  }

  const handlePrimaryAction = () => {
    if (!user) {
      onOpenAuth('register');
    } else if (user.role === 'employer' || user.role === 'admin') {
      onOpenPostJob();
    } else {
      onNavigate('profile');
    }
  };

  const primaryLabel = !user
    ? 'دخول أو حساب'
    : user.role === 'employer' || user.role === 'admin'
      ? 'نشر فرصة عمل'
      : 'ملفي الشخصي';

  const mobileTabs: Array<{ id: AppView; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'الوظائف', icon: <Home className="w-5 h-5" /> },
    { id: 'categories', label: 'الأقسام', icon: <Grid2x2 className="w-5 h-5" /> },
  ];

  if (user?.role === 'employer') {
    mobileTabs.push({ id: 'employer', label: 'إعلاناتي', icon: <Briefcase className="w-5 h-5" /> });
  } else if (user?.role === 'admin') {
    mobileTabs.push({ id: 'admin', label: 'الإدارة', icon: <ShieldCheck className="w-5 h-5" /> });
  } else {
    mobileTabs.push({ id: 'plans', label: 'الشركات', icon: <Briefcase className="w-5 h-5" /> });
  }

  mobileTabs.push({
    id: 'profile',
    label: user ? 'حسابي' : 'دخول',
    icon: <UserIcon className="w-5 h-5" />,
  });

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center cursor-pointer focus-visible:outline-none whitespace-nowrap shrink-0"
            aria-label="العودة إلى الرئيسية - شغلني"
          >
            <Logo />
          </button>

          <nav
            className="hidden md:flex items-center gap-7 text-[15px] font-medium"
            aria-label="التنقل الرئيسي"
          >
            {navItems.slice(0, 5).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    active
                      ? 'text-[#0E6251] border-[#0E6251] font-semibold'
                      : 'text-slate-600 border-transparent hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handlePrimaryAction}
              className="min-h-[40px] md:min-h-[42px] px-4 md:px-5 rounded-xl bg-[#0E6251] hover:bg-[#0A4B3E] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {primaryLabel}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom tab bar - compact thumb zone */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="التنقل السريع"
      >
        <div className="grid grid-cols-4 h-14">
          {mobileTabs.map((tab) => {
            const active =
              view === tab.id || (tab.id === 'profile' && !user && false);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'profile' && !user) {
                    onOpenAuth('login');
                  } else {
                    onNavigate(tab.id);
                  }
                }}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-[#0E6251]' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.icon}
                <span className="text-[11px] font-medium leading-tight whitespace-nowrap">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
