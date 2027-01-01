import React from 'react';
import { ChevronLeft, MapPin } from 'lucide-react';
import { Job } from '../types.ts';
import {
  formatRelativeDateAr,
  formatSalary,
  JOB_TYPE_LABELS,
} from '../lib/constants.ts';

interface JobCardProps {
  job: Job;
  onSelect: (job: Job) => void;
}

export const JobCard: React.FC<JobCardProps> = ({ job, onSelect }) => {
  const salaryText = formatSalary(
    job.salaryMin,
    job.salaryMax,
    job.salaryCurrency,
    job.salaryNote
  );

  return (
    <article
      className={`group rounded-2xl border bg-white transition-colors ${
        job.isFeatured
          ? 'border-[#D97706]/40 bg-[#FFFDF7]'
          : 'border-slate-200 hover:border-[#0E6251]/45'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(job)}
        className="w-full text-right p-5 sm:p-6 cursor-pointer block"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1 space-y-2">
            {/* Quiet unboxed kicker metadata (zero pills) */}
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
              {job.isFeatured && (
                <>
                  <span className="font-semibold text-[#B45309]">إعلان مميز</span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{job.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span>{JOB_TYPE_LABELS[job.jobType]}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatRelativeDateAr(job.createdAt)}</span>
            </div>

            <h3 className="font-display text-lg sm:text-[19px] font-bold text-[#0F172A] group-hover:text-[#0E6251] transition-colors leading-snug">
              {job.title}
            </h3>

            <p className="text-[15px] text-slate-600 line-clamp-2 leading-relaxed">
              {job.description}
            </p>
          </div>

          <span
            className="hidden sm:flex items-center justify-center w-10 h-10 rounded-xl text-slate-400 group-hover:text-[#0E6251] group-hover:bg-[#EAF4F2] transition-colors shrink-0 mt-1"
            aria-hidden="true"
          >
            <ChevronLeft className="w-5 h-5" />
          </span>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-[14px]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <MapPin className="w-4 h-4 text-[#0E6251] shrink-0" />
              {job.city} — {job.district}
            </span>
            {job.employerName && (
              <>
                <span aria-hidden="true" className="text-slate-300">·</span>
                <span className="text-slate-500">{job.employerName}</span>
              </>
            )}
          </div>

          <div className="flex items-center gap-4">
            <span className="font-semibold text-[#0E6251] tabular-nums">
              {salaryText}
            </span>
            {job.hasApplied && (
              <span className="text-[13px] font-semibold text-emerald-700">
                تم التقديم
              </span>
            )}
          </div>
        </div>
      </button>
    </article>
  );
};
