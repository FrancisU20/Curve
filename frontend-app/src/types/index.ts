// ─── Common ─────────────────────────────────────────────────────────────────

export interface StandardResponse<T> {
  statusCode: number;
  message?: string;
  data: T;
}
// ─── Tenancy ─────────────────────────────────────────────────────────────────

export interface Tenant {
  id: string;
  code: string;
  name: string;
  color: string | null;
  countryCode: string;
  timezone: string;
}

export interface Branch {
  id: string;
  tenant?: Tenant;
  name: string;
  color: string | null;
}

export interface ExerciseType {
  id: string;
  tenant?: Tenant;
  code: string;
  name: string;
  color: string | null;
}

export interface BranchExerciseType {
  id: string;
  branch: Branch;
  exerciseType: ExerciseType;
  isActive: boolean;
}

// ─── User ────────────────────────────────────────────────────────────────────

// El rol dejó de vivir en users (ahora es por tenant, vía user_tenant_roles):
// login/complete-new-password devuelven `roles: string[]` resuelto para el
// tenant activo (X-Tenant-Id), vacío si el usuario no tiene acceso a esa
// empresa. Esta app está fijada a un único tenant (ver src/config/tenant.ts),
// así que en la práctica es 0 o 1 rol.
export type UserRole = "client" | "admin" | "promoter" | "tester";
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
  roles: UserRole[];
  status: UserStatus;
  activeBranchId: string | null;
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
  activeBranchId?: string;
}

export interface UserPasswordUpdate {
  currentPassword: string;
  newPassword: string;
}

// ─── Plan ────────────────────────────────────────────────────────────────────

// Cupo de clases que otorga un plan para un tipo de ejercicio puntual.
// Reemplaza Plan.classesCount: una fila = plan de un solo tipo, 2+ = mix.
// exerciseType null = plan maestro (pool compartido entre cualquier tipo).
export interface PlanTypeAllocation {
  id: string;
  exerciseType: ExerciseType | null;
  classesCount: number;
}

export interface Plan {
  id: string;
  createdAt: string;
  updatedAt: string;
  name: string;
  description: string;
  basePrice: number;
  pricePerClass: number;
  classesValidityPeriod: number;
  allocations: PlanTypeAllocation[];
}

// ─── User Plan ───────────────────────────────────────────────────────────────

// Single-char status codes used by the backend (bpchar(1))
export type UserPlanStatus = "A" | "I" | "C"; // A=active, I=inactive/pending, C=completed

// PAID: venta real, cuenta en ingresos. COMPLIMENTARY: regalo (ej. promoter),
// no cuenta en estadísticas de ingreso.
export type UserPlanOrigin = "PAID" | "COMPLIMENTARY";

// Espeja plan_type_allocations al momento de la compra — allocatedClasses es
// una foto fija, no se relee del catálogo si el plan cambia después.
// exerciseType null = plan maestro (pool compartido entre cualquier tipo).
export interface UsersPlanTypeConsumption {
  id: string;
  exerciseType: ExerciseType | null;
  allocatedClasses: number;
  scheduledClasses: number;
}

export interface UserPlan {
  id: string;
  createdAt: string;
  updatedAt: string;
  user: User;
  plan: Plan;
  tenant: Tenant;
  planStart: string;
  planEnd: string;
  paymentPhoto: string | null;
  status: UserPlanStatus;
  origin: UserPlanOrigin;
  grantedBy: User | null;
  consumption: UsersPlanTypeConsumption[];
}

export interface UserPlanCreateRequest {
  userId: string;
  planId: string;
  planStart: string;
  planEnd: string;
  paymentPhoto?: string;
  origin?: UserPlanOrigin;
  grantedByUserId?: string;
}

// ─── Schedule ────────────────────────────────────────────────────────────────

export interface Schedule {
  id: string;
  branch: Branch;
  exerciseType: ExerciseType;
  dayCategory: string;
  startHour: string;
  endHour: string;
}

// ─── Client branch/type switcher ───────────────────────────────────────────────

// hasUpcomingClasses: si false, la sucursal/tipo está activo pero sin Class
// con fecha cargada todavía (la carga es manual) — se muestra "Próximamente".
export interface ClientBranchExerciseType {
  id: string;
  code: string;
  name: string;
  color: string | null;
  hasUpcomingClasses: boolean;
}

export interface ClientBranchSummary {
  id: string;
  name: string;
  color: string | null;
  exerciseTypes: ClientBranchExerciseType[];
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

export interface ClassAttendance {
  status: "ATTENDED" | "NO_SHOW";
  markedAt: string;
}

export interface UserClass {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: UserClassStatus;
  user: User;
  classModel: ClassModel;
  attendance?: ClassAttendance | null;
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

export * from "./adminStatistics";
