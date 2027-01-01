import React from 'react';
import { AppView } from '../types.ts';
import { Logo } from './Logo.tsx';

interface FooterProps {
  onNavigate: (view: AppView) => void;
}

export const Footer: React.FC<FooterProps> = ({ onNavigate }) => {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white pb-24 md:pb-10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-8">
          <div className="max-w-md space-y-3">
            <Logo />
            <p className="text-[14px] text-slate-600 leading-relaxed">
              منصة شغلني (Shaghilni) تربط الباحثين عن عمل وأصحاب المهن والحرف بأصحاب الشركات والمطاعم والمعامل والورش في سوريا.
            </p>
            <p className="text-[13px] font-semibold text-[#15803D]">
              البحث والتقديم مجانيان دائماً للباحثين عن عمل دون أي رسوم أو عمولات.
            </p>
          </div>

          <div className="flex flex-wrap gap-10 text-[14px]">
            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-[#0F2942]">المنصة</h3>
              <ul className="space-y-2 text-slate-600">
                <li>
                  <button type="button" onClick={() => onNavigate('home')} className="hover:text-[#0F2942] cursor-pointer">
                    تصفح الوظائف
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('favorites')} className="hover:text-[#0F2942] cursor-pointer">
                    الوظائف المفضلة
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('categories')} className="hover:text-[#0F2942] cursor-pointer">
                    تصنيفات المهن
                  </button>
                </li>
                <li>
                  <button type="button" onClick={() => onNavigate('plans')} className="hover:text-[#0F2942] cursor-pointer">
                    باقات الشركات
                  </button>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <h3 className="font-display font-bold text-[#0F2942]">الأمان والخصوصية</h3>
              <ul className="space-y-2 text-slate-600">
                <li>عدم إظهار الأرقام الخاصة دون موافقة صاحبها</li>
                <li>مراجعة البلاغات ومنع الإعلانات المكررة</li>
                <li>تجربة سريعة ومتجاوبة مع الهواتف</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[13px] text-slate-500">
          <span>© {new Date().getFullYear()} شغلني – Shaghilni</span>
          <span>منصة الوظائف وفرص العمل</span>
        </div>
      </div>
    </footer>
  );
};
