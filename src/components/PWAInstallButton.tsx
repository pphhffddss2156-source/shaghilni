import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'min-h-[40px] px-3 rounded-xl border border-[#0F2942]/20 bg-slate-50 hover:bg-slate-100 text-[#0F2942] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
            : 'min-h-[48px] px-5 rounded-xl bg-white text-[#0F2942] hover:bg-slate-100 text-[15px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
        }
      >
        <Download className={compact ? 'w-3.5 h-3.5 text-[#15803D]' : 'w-4 h-4 text-[#15803D]'} />
        تثبيت التطبيق
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'min-h-[40px] px-3 rounded-xl border border-[#0F2942]/20 bg-slate-50 hover:bg-slate-100 text-[#0F2942] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
              : 'min-h-[48px] px-5 rounded-xl bg-white text-[#0F2942] hover:bg-slate-100 text-[15px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors'
          }
        >
          <Download className={compact ? 'w-3.5 h-3.5 text-[#15803D]' : 'w-4 h-4 text-[#15803D]'} />
          تثبيت التطبيق
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0F2942]/60 backdrop-blur-xs p-0 sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full sm:max-w-sm bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 id="ios-install-title" className="font-display text-lg font-bold text-[#0F2942]">
                  تثبيت شغلني على آيفون وآيباد
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 cursor-pointer"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <ol className="text-[14px] text-slate-700 leading-relaxed space-y-2.5 list-decimal list-inside">
                <li>
                  اضغط على أيقونة <strong className="inline-flex items-center gap-1 text-[#0F2942]">المشاركة <Share className="w-3.5 h-3.5 inline" /></strong> في شريط متصفح Safari.
                </li>
                <li>
                  مرر للأسفل واختر <strong className="text-[#0F2942]">إضافة إلى الشاشة الرئيسية</strong> (Add to Home Screen).
                </li>
                <li>
                  اضغط <strong className="text-[#15803D]">إضافة</strong> ليظهر تطبيق شغلني كتطبيق منفصل على هاتفك.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-xl bg-[#0F2942] hover:bg-[#173A5C] text-white text-sm font-semibold cursor-pointer"
              >
                حسناً
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
