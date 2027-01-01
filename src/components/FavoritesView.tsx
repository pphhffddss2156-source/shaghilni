import React from 'react';
import { Heart } from 'lucide-react';
import { Job } from '../types.ts';
import { JobCard } from './JobCard.tsx';

interface FavoritesViewProps {
  jobs: Job[];
  favoriteIds: string[];
  loading: boolean;
  onSelectJob: (job: Job) => void;
  onToggleFavorite: (jobId: string) => void;
  onBrowseJobs: () => void;
}

export const FavoritesView: React.FC<FavoritesViewProps> = ({
  jobs,
  favoriteIds,
  loading,
  onSelectJob,
  onToggleFavorite,
  onBrowseJobs,
}) => {
  const favSet = new Set(favoriteIds);
  const favoriteJobs = jobs.filter((job) => favSet.has(job.id));

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2942]">
            الوظائف المفضلة
          </h1>
          <p className="text-[15px] text-slate-600">
            الوظائف التي حفظتها للرجوع إليها لاحقاً بسرعة على هذا الجهاز.
          </p>
        </div>
        <span className="text-[14px] font-medium text-slate-500 tabular-nums">
          {favoriteJobs.length} وظيفة محفوظة
        </span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="h-44 rounded-2xl bg-white border border-slate-200 animate-pulse"
            />
          ))}
        </div>
      ) : favoriteJobs.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#ECFDF5] text-[#15803D] flex items-center justify-center">
            <Heart className="w-7 h-7" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#0F2942]">
            لا توجد وظائف في المفضلة بعد
          </h2>
          <p className="text-[15px] text-slate-600 max-w-md mx-auto leading-relaxed">
            اضغط على أيقونة القلب بجانب أي وظيفة تعجبك لحفظها هنا والرجوع إليها في أي وقت.
          </p>
          <button
            type="button"
            onClick={onBrowseJobs}
            className="min-h-[46px] px-6 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white text-[15px] font-semibold cursor-pointer"
          >
            تصفح الوظائف المتاحة
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {favoriteJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onSelect={onSelectJob}
              isFavorite={true}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </section>
  );
};
