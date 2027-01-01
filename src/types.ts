export type UserRole = 'seeker' | 'employer' | 'admin';
export type JobType = 'daily' | 'temporary' | 'permanent';
export type JobStatus = 'pending_review' | 'active' | 'closed' | 'rejected';
export type ApplicationStatus = 'submitted' | 'reviewed' | 'accepted' | 'rejected';
export type ReportReason = 'fake' | 'duplicate' | 'spam' | 'offensive' | 'scam' | 'other';
export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface User {
  id: string;
  role: UserRole;
  fullName: string;
  companyName: string;
  phone: string;
  email: string;
  city: string;
  district: string;
  profession: string;
  experienceYears: number;
  bio: string;
  avatarUrl: string;
  cvUrl: string;
  cvFilename: string;
  sharePhoneConsent: boolean;
  isSuspended: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  nameAr: string;
  descriptionAr: string;
  iconKey: string;
  sortOrder: number;
  isActive: boolean;
  activeJobsCount?: number;
}

export interface Job {
  id: string;
  employerId: string;
  employerName: string;
  categoryId: string;
  categoryName: string;
  title: string;
  description: string;
  city: string;
  district: string;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: 'SYP' | 'USD';
  salaryNote: string;
  workHours: string;
  jobType: JobType;
  experienceRequired: string;
  contactPhone: string;
  maskedPhone: string;
  phoneVisibleRule: 'visible' | 'after_apply' | 'login_required';
  showPhonePublic: boolean;
  status: JobStatus;
  isFeatured: boolean;
  viewsCount: number;
  applicantsCount: number;
  hasApplied: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SeekerApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  jobCity: string;
  jobDistrict: string;
  jobStatus: JobStatus;
  employerName: string;
  employerPhone: string;
  coverNote: string;
  sharePhone: boolean;
  status: ApplicationStatus;
  createdAt: string;
}

export interface EmployerApplicant {
  id: string;
  jobId: string;
  seekerId: string;
  fullName: string;
  phone: string;
  phoneShared: boolean;
  city: string;
  district: string;
  profession: string;
  experienceYears: number;
  bio: string;
  avatarUrl: string;
  cvUrl: string;
  cvFilename: string;
  coverNote: string;
  status: ApplicationStatus;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  jobId: string;
  jobTitle: string;
  jobCity: string;
  jobStatus: JobStatus;
  reporterName: string;
  reason: ReportReason;
  details: string;
  status: ReportStatus;
  adminNote: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface MonetizationPlan {
  id: string;
  nameAr: string;
  targetAr: string;
  priceLabel: string;
  cadenceAr: string;
  isRecommended: boolean;
  features: string[];
}

export interface AdBanner {
  id: string;
  sponsorName: string;
  titleAr: string;
  descriptionAr: string;
  targetCity: string;
  linkUrl: string;
  createdAt: string;
}

export interface AdminStats {
  usersCount: number;
  jobsActive: number;
  jobsTotal: number;
  applicationsCount: number;
  openReports: number;
}

export type AppView = 'home' | 'favorites' | 'categories' | 'plans' | 'profile' | 'employer' | 'admin';
