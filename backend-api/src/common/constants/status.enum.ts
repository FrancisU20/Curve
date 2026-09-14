export enum UserPlanStatus {
  ACTIVE = 'A',
  INACTIVE = 'I',
  COMPLETED = 'C',
}

export enum UserClassStatus {
  SCHEDULED = 'A',
  COMPLETED = 'C',
  CANCELLED = 'X',
}

export enum UserStatus {
  ACTIVE = 'A',
  INACTIVE = 'I',
}

// Compartido entre plans y payment_methods: ambos son catálogos simples
// con el mismo ciclo de vida (activo/inactivo, sin estados intermedios) —
// antes eran dos enums de TypeScript idénticos.
export enum ActiveStatus {
  ACTIVE = 'A',
  INACTIVE = 'I',
}

export enum PaymentMethodType {
  TRANSFER = 'TRANSFER',
  CARD = 'CARD',
  CASH = 'CASH',
}

export enum UserPlanOrigin {
  PAID = 'PAID',
  COMPLIMENTARY = 'COMPLIMENTARY',
}
