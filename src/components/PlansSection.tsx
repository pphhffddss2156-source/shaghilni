import React from 'react';
import { Check } from 'lucide-react';
import { MonetizationPlan } from '../types.ts';

interface PlansSectionProps {
  plans: MonetizationPlan[];
  onStartAsEmployer: () => void;
}

export const PlansSection: React.FC<PlansSectionProps> = ({
  plans,
  onStartAsEmployer,
}) => {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="max-w-2xl space-y-3">
        <h1 className="font-display text-3xl font-bold text-[#0F172A]">
          نموذج استدامة المنصة وباقات الشركات
        </h1>
        <p className="text-[16px] text-slate-600 leading-relaxed">
          منصة شغلني مجانية بالكامل للباحثين عن عمل دون أي اشتراكات أو عمولات. تعتمد استدامة المنصة مستقبلاً على الإعلانات التجارية والوظائف المميزة الاختيارية لأصحاب العمل والمعامل فقط.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`rounded-2xl p-6 flex flex-col justify-between bg-white border ${
              plan.isRecommended
                ? 'border-[#0E6251] ring-1 ring-[#0E6251]/15'
                : 'border-slate-200'
            }`}
          >
            <div>
              <div className="text-[13px] font-medium text-slate-500">
                {plan.cadenceAr}
                {plan.isRecommended ? ' · مقترحة للشركات' : ''}
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-[#0F172A]">
                {plan.nameAr}
              </h2>
              <p className="mt-1 text-[14px] text-slate-600">{plan.targetAr}</p>
              <div className="mt-5 pb-5 border-b border-slate-100 font-display text-2xl font-bold text-[#0E6251] tabular-nums">
                {plan.priceLabel}
              </div>
              <ul className="mt-5 space-y-3 text-[14px] text-slate-700">
                {plan.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#0E6251] mt-1 shrink-0" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={onStartAsEmployer}
              className={`mt-7 w-full min-h-[46px] rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                plan.id === 'seeker-free'
                  ? 'border border-slate-300 text-slate-800 hover:bg-slate-50'
                  : 'bg-[#0E6251] hover:bg-[#0A4B3E] text-white'
              }`}
            >
              {plan.id === 'seeker-free' ? 'ابدأ البحث والتقديم مجاناً' : 'سجّل كصاحب عمل للتجهيز'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
