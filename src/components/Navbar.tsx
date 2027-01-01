import React from 'react';
import { Heart, Home, PlusCircle, User as UserIcon } from 'lucide-react';
import { AppView, User } from '../types.ts';
import { Logo } from './Logo.tsx';
import { PWAInstallButton } from './PWAInstallButton.tsx';

interface NavbarProps {
  view: AppView;
  onNavigate: (view: AppView) => void;
  user: User | null;
  favoritesCount: number;
  onOpenAuth: (tab?: 'login' | 'register' | 'admin-setup') => void;
  onOpenPostJob: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  view,
  onNavigate,
  user,
  favoritesCount,
  onOpenAuth,
  onOpenPostJob,
}) => {
  const navItems: Array<{ id: AppView; label: string }> = [
    { id: 'home', label: 'الرئيسية' },
    { id: 'favorites', label: favoritesCount > 0 ? `المفضلة (${favoritesCount})` : 'المفضلة' },
    { id: 'categories', label: 'التصنيفات' },
  ];

  if (user?.role === 'employer') {
    navItems.push({ id: 'employer', label: 'إعلاناتي' });
  } else if (user?.role === 'admin') {
    navItems.push({ id: 'admin', label: 'الإدارة' });
  } else {
    navItems.push({ id: 'plans', label: 'للشركات' });
  }

  navItems.push({ id: 'profile', label: user ? 'حسابي' : 'دخول' });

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
                  onClick={() => {
                    if (item.id === 'profile' && !user) {
                      onOpenAuth('login');
                    } else {
                      onNavigate(item.id);
                    }
                  }}
                  className={`py-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 tabular-nums ${
                    active
                      ? 'text-[#0F2942] border-[#15803D] font-semibold'
                      : 'text-slate-600 border-transparent hover:text-[#0F2942]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={onOpenPostJob}
              className="min-h-[40px] md:min-h-[42px] px-4 md:px-5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              أضف وظيفة
            </button>
          </div>
        </div>
      </header>

      {/* Fixed mobile bottom navigation bar: الرئيسية، الوظائف المفضلة، أضف وظيفة، حسابي */}
      <nav
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
        aria-label="التنقل السفلي"
      >
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
              view === 'home' ? 'text-[#0F2942] font-semibold' : 'text-slate-500 hover:text-[#0F2942]'
            }`}
          >
            <Home className={`w-5 h-5 ${view === 'home' ? 'text-[#15803D]' : ''}`} />
            <span className="text-[11px] leading-tight whitespace-nowrap">الرئيسية</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('favorites')}
            className={`relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
              view === 'favorites' ? 'text-[#0F2942] font-semibold' : 'text-slate-500 hover:text-[#0F2942]'
            }`}
          >
            <span className="relative">
              <Heart
                className={`w-5 h-5 ${
                  view === 'favorites' ? 'text-[#15803D] fill-[#15803D]' : ''
                }`}
              />
              {favoritesCount > 0 && (
                <span className="absolute -top-1.5 -left-2 min-w-[16px] h-4 px-1 rounded-full bg-[#15803D] text-white text-[10px] font-bold flex items-center justify-center tabular-nums leading-none">
                  {favoritesCount > 99 ? '99+' : favoritesCount}
                </span>
              )}
            </span>
            <span className="text-[11px] leading-tight whitespace-nowrap">المفضلة</span>
          </button>

          <button
            type="button"
            onClick={onOpenPostJob}
            className="flex flex-col items-center justify-center gap-0.5 min-h-[44px] text-[#15803D] hover:text-[#166534] font-semibold transition-colors cursor-pointer"
          >
            <PlusCircle className="w-5 h-5" />
            <span className="text-[11px] leading-tight whitespace-nowrap">أضف وظيفة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user) onOpenAuth('login');
              else onNavigate('profile');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors cursor-pointer ${
              view === 'profile' ? 'text-[#0F2942] font-semibold' : 'text-slate-500 hover:text-[#0F2942]'
            }`}
          >
            <UserIcon className={`w-5 h-5 ${view === 'profile' ? 'text-[#15803D]' : ''}`} />
            <span className="text-[11px] leading-tight whitespace-nowrap">حسابي</span>
          </button>
        </div>
      </nav>
    </>
  );
};
