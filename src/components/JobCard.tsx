import React from 'react';
import { Building2, ChevronLeft, Heart, MapPin } from 'lucide-react';
import { Job } from '../types.ts';
import {
  formatRelativeDateAr,
  formatSalary,
  JOB_TYPE_LABELS,
} from '../lib/constants.ts';

interface JobCardProps {
  job: Job;
  onSelect: (job: Job) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (jobId: string) => void;
}

export const JobCard: React.FC<JobCardProps> = ({
  job,
  onSelect,
  isFavorite = false,
  onToggleFavorite,
}) => {
  const salaryText = formatSalary(
    job.salaryMin,
    job.salaryMax,
    job.salaryCurrency,
    job.salaryNote
  );

  return (
    <article
      className={`group rounded-2xl border bg-white transition-colors flex flex-col justify-between ${
        job.isFeatured
          ? 'border-[#15803D]/35 bg-[#FAFFFC]'
          : 'border-slate-200 hover:border-[#0F2942]/35'
      }`}
    >
      <div className="p-5 sm:p-6 flex flex-col h-full justify-between gap-4">
        <div className="flex items-start justify-between gap-3">
          <button
            type="button"
            onClick={() => onSelect(job)}
            className="min-w-0 flex-1 text-right space-y-2 cursor-pointer"
          >
            {/* Unboxed kicker metadata (zero pills) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
              {job.isFeatured && (
                <>
                  <span className="font-semibold text-[#15803D]">فرصة مميزة</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{job.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-[#0F2942]">{JOB_TYPE_LABELS[job.jobType]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatRelativeDateAr(job.createdAt)}</span>
            </div>

            <h3 className="font-display text-lg sm:text-[19px] font-bold text-[#0F2942] group-hover:text-[#15803D] transition-colors leading-snug">
              {job.title}
            </h3>

            {job.employerName && (
              <div className="inline-flex items-center gap-1.5 text-[14px] font-medium text-slate-600">
                <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{job.employerName}</span>
              </div>
            )}

            <p className="text-[14px] text-slate-600 line-clamp-2 leading-relaxed">
              {job.description.replace(/\n+/g, ' ')}
            </p>
          </button>

          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(job.id)}
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
              aria-pressed={isFavorite}
              className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                isFavorite
                  ? 'border-[#15803D]/30 bg-[#ECFDF5] text-[#15803D]'
                  : 'border-slate-200 bg-white text-slate-400 hover:text-[#0F2942] hover:border-slate-300'
              }`}
            >
              <Heart className={`w-5 h-5 ${isFavorite ? 'fill-[#15803D]' : ''}`} />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(job)}
          className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-[14px] cursor-pointer w-full text-right"
        >
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <MapPin className="w-4 h-4 text-[#0F2942] shrink-0" />
            {job.city} — {job.district}
          </span>

          <div className="flex items-center gap-3">
            <span className="font-bold text-[#15803D] tabular-nums">
              {salaryText}
            </span>
            {job.hasApplied && (
              <span className="text-[13px] font-semibold text-[#0F2942]">
                تم التقديم
              </span>
            )}
            <ChevronLeft className="w-4 h-4 text-slate-400 group-hover:text-[#0F2942] transition-colors shrink-0" />
          </div>
        </button>
      </div>
    </article>
  );
};
