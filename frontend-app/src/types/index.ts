// ─── Common ─────────────────────────────────────────────────────────────────

export interface StandardResponse<T> {
  statusCode: number;
  message?: string;
  data: T;
}
// ─── User ────────────────────────────────────────────────────────────────────

export type UserRole = "client" | "admin";
export type UserStatus = "active" | "inactive";

export interface User {
  id: string;
  createdAt: string;
  updatedAt: string;
  dniNumber: string;
  name: string;
  lastname: string;
  email: string;
  phone: string;
  birthdate: string;
  gender: string;
  photo: string | null;
  role: UserRole;
  status: UserStatus;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface NewPasswordChallenge {
  challengeName: "NEW_PASSWORD_REQUIRED";
  session: string;
  email: string;
  smsSent?: boolean;
}

export interface ForgotPasswordResponse {
  channel: "email" | "sms";
  maskedPhone?: string;
}

export type ForgotPasswordRequest =
  { channel: "email"; email: string } | { channel: "sms"; phone: string };

export type ConfirmForgotPasswordRequest =
  | { channel: "email"; email: string; code: string; newPassword: string }
  | { channel: "sms"; phone: string; code: string; newPassword: string };

export interface LoginSuccessResponse extends User {
  accessToken: string;
  refreshToken: string;
}

// Login returns either the User (with token) or a password-change challenge
export type LoginResponse = LoginSuccessResponse | NewPasswordChallenge;

export function isNewPasswordChallenge(
  r: LoginResponse,
): r is NewPasswordChallenge {
  return (r as NewPasswordChallenge).challengeName === "NEW_PASSWORD_REQUIRED";
}

export interface UserRegisterRequest {
  dniNumber: string;
  name: string;
  lastname: string;
  email: string;
  phone: string;
  birthdate: string;
  gender: string;
  password: string;
  photo?: string;
}

export interface UserRegisterResponse {
  userId: string;
  email: string;
  requiresVerification: boolean;
  cognitoError: string | null;
}

export interface UserUpdateRequest {
  name?: string;
  lastname?: string;
  phone?: string;
  birthdate?: string;
  gender?: string;
  photo?: string;
}

export interface UserPasswordUpdate {
  currentPassword: string;
  newPassword: string;
}

// ─── Plan ────────────────────────────────────────────────────────────────────

export interface Plan {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  description: string;
  basePrice: number;
  pricePerClass: number;
  classesCount: number;
  classesValidityPeriod: number;
}

// ─── User Plan ───────────────────────────────────────────────────────────────

// Single-char status codes used by the backend (bpchar(1))
export type UserPlanStatus = "A" | "I" | "C"; // A=active, I=inactive/pending, C=completed

export interface UserPlan {
  id: string;
  createdAt: string;
  updatedAt: string;
  user: User;
  plan: Plan;
  planStart: string;
  planEnd: string;
  scheduledClasses: number;
  paymentPhoto: string | null;
  status: UserPlanStatus;
}

export interface UserPlanCreateRequest {
  userId: string;
  planId: string;
  planStart: string;
  planEnd: string;
  paymentPhoto?: string;
}

// ─── Schedule ────────────────────────────────────────────────────────────────

export interface Schedule {
  id: string;
  dayCategory: string;
  startHour: string;
  endHour: string;
}

// ─── Class ───────────────────────────────────────────────────────────────────

export interface ClassModel {
  id: string;
  classDate: string;
  availableClasses: number;
  schedule: Schedule;
}

// ─── User Class ──────────────────────────────────────────────────────────────

export type UserClassStatus = "A" | "C" | "X"; // A=booked, C=completed, X=cancelled

export interface UserClass {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: UserClassStatus;
  user: User;
  classModel: ClassModel;
  attendanceStatus?: "UNKNOWN" | "ATTENDED" | "NO_SHOW";
  attendanceMarkedAt?: string | null;
}

export interface UserClassCreateRequest {
  userId: string;
  classId: string;
}

// ─── Nutritional Info ────────────────────────────────────────────────────────

export interface PersonalInformation {
  completeName: string;
  birthDate: string;
  age: string;
  gender: string;
  maritalStatus: string;
  address: string;
  occupation: string;
  phone: string;
  email: string;
}

export interface EatingHabits {
  numberOfMeals: number;
  medicationAllergy: string;
  usesSupplements: boolean;
  supplementDetail: string;
  consumesAlcohol: boolean;
  alcoholDetail: string;
  smokes: boolean;
  smokesDetail: string;
  isPregnant: boolean;
  pregnancyWeeks: number;
  hasPhysicalInjuries: boolean;
  injuriesDetail: string;
  physicaActivityDetail: string;
  otherDetails: string;
}

export interface DiseasesInformation {
  hasDiabetes: boolean;
  hasDyslipidemias: boolean;
  hasObesity: boolean;
  hasHypertension: boolean;
  hasCancer: boolean;
  hasThyroidIssues: boolean;
  otherDiseases: string;
}

export interface AnthropometricData {
  weight: number;
  height: number;
  neckCircumference: number;
  waistCircumference: number;
  hipCircumference: number;
}

export interface NutritionalData {
  personalInformation: PersonalInformation;
  eatingHabits: EatingHabits;
  diseasesInformation: DiseasesInformation;
  anthropometricData: AnthropometricData;
}

export interface NutritionalInfo {
  id: string;
  createdAt: string;
  updatedAt: string;
  user: User;
  nutritionalData: NutritionalData;
}

export interface NutritionalInfoCreateRequest {
  userId: string;
  nutritionalData: NutritionalData;
}

// ─── File Asset ──────────────────────────────────────────────────────────────

export interface FileAsset {
  url: string;
  key: string;
}

// ─── Admin Analytics ─────────────────────────────────────────────────────────

export interface AdminMonthlyData {
  month: string;
  totalRevenue: number;
  activePlans: number;
  totalClasses: number;
  newUsers: number;
}

export type AdminStatisticsGranularity = "day" | "week" | "month" | "year";

export interface StatisticsQuery {
  granularity: AdminStatisticsGranularity;
  from?: string;
  to?: string;
  compare?: boolean;
  domain?: "sales" | "plans" | "classes" | "clients";
}

export interface StatisticsPeriod {
  from: string;
  to: string;
  previousFrom: string;
  previousTo: string;
  granularity: AdminStatisticsGranularity;
  timezone: string;
  compare: boolean;
}

export interface StatisticsComparisonValue {
  previous: number;
  absolute: number;
  percentage: number | null;
}

export interface AdminStatisticsOverview {
  period: StatisticsPeriod;
  sales: {
    totalRevenue: number;
    totalSales: number;
    estimatedRevenue: number;
    confirmedRevenue: number;
    pendingRevenue: number;
    estimatedSales: number;
    confirmedSales: number;
    averageTicket: number;
    confirmedAverageTicket: number;
    confirmationRate: number;
    pendingSales: number;
    pendingAmount: number;
    averagePendingHours: number;
    comparison: {
      revenue: StatisticsComparisonValue;
      sales: StatisticsComparisonValue;
      confirmedRevenue: StatisticsComparisonValue;
      confirmedSales: StatisticsComparisonValue;
    } | null;
  };
  memberships: {
    created: number;
    estimated: number;
    confirmed: number;
    active: number;
    pending: number;
    completed: number;
    consumedClasses: number;
  };
  classes: {
    classes: number;
    bookings: number;
    completedReservations: number;
    attended: number;
    noShow: number;
    cancelled: number;
    calculatedCapacity: number;
    occupancy: number;
    cancellationRate: number;
    fullClasses: number;
    emptyClasses: number;
  };
  clients: {
    totalUsers: number;
    totalClients: number;
    newClients: number;
    buyingClients: number;
    clientsWithNutrition: number;
    nutritionAdoption: number;
    profilePhotoCompletion: number;
  };
  topPlans: Array<Record<string, any>>;
  topClasses: Array<Record<string, any>>;
  loyalClients: Array<Record<string, any>>;
  salesSeries: Array<{
    period: string;
    sales: number;
    revenue: number;
    totalSales: number;
    totalRevenue: number;
    estimatedSales: number;
    confirmedSales: number;
    pendingSales: number;
    estimatedRevenue: number;
    confirmedRevenue: number;
    pendingRevenue: number;
    cumulativeTotalSales: number;
    cumulativeConfirmedSales: number;
    cumulativePendingSales: number;
    cumulativeTotalRevenue: number;
    cumulativeConfirmedRevenue: number;
    cumulativePendingRevenue: number;
  }>;
  dataQuality: {
    level: "exact";
    definition: string;
  };
}

export interface AdminStatisticsSalesSummary {
  period: StatisticsPeriod;
  totalRevenue: number;
  totalSales: number;
  estimatedRevenue: number;
  confirmedRevenue: number;
  pendingRevenue: number;
  estimatedSales: number;
  confirmedSales: number;
  averageTicket: number;
  confirmedAverageTicket: number;
  confirmationRate: number;
  pendingSales: number;
  pendingAmount: number;
  averagePendingHours: number;
  comparison: {
    revenue: StatisticsComparisonValue;
    sales: StatisticsComparisonValue;
    confirmedRevenue: StatisticsComparisonValue;
    confirmedSales: StatisticsComparisonValue;
  } | null;
  dataQuality: string;
}
