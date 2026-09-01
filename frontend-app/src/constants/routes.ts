export const ROUTES = {
  LOGIN:              '/login',

  // Auth group (public, post-login)
  ONBOARDING:         '/(auth)/onboarding',
  REGISTER:           '/(auth)/register',
  RECOVER_PASSWORD:   '/(auth)/recover-password',

  // Client group (authenticated)
  CLIENT_DASHBOARD:   '/(client)/dashboard',
  CLIENT_PLANS:       '/(client)/plans',
  CLIENT_PAYMENT:     '/(client)/payment',
  CLIENT_USER_CLASS:  '/(client)/user-class',
  CLIENT_NUTRITIONAL: '/(client)/nutritional-info',
  CLIENT_NUTRITIONAL_PDF: '/(client)/nutritional-info/pdf',
  CLIENT_MY_ACCOUNT:  '/(client)/my-account',

  // Admin
  ADMIN_DASHBOARD:    '/admin/dashboard',
  ADMIN_STATISTICS:   '/admin/statistics',

  // Error screens
  UNAUTHORIZED:       '/unauthorized',
  NOT_FOUND:          '/+not-found',
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
