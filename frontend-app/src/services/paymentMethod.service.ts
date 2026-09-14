import { api } from './api';
import { TENANT_ID } from '@/config/tenant';

export interface PaymentMethodBankDetails {
  bankName: string | null;
  accountNumber: string | null;
  accountHolder: string | null;
  taxId: string | null;
  instructions: string | null;
}

export interface PaymentMethod {
  id: string;
  typeCode: 'TRANSFER' | 'CARD' | 'CASH';
  bankDetails: PaymentMethodBankDetails | null;
  status: 'A' | 'I';
}

export const paymentMethodService = {
  getAll: async (): Promise<PaymentMethod[]> => {
    const res = await api.get('/payment-methods', { params: { tenantId: TENANT_ID } });
    const data = res.data.data ?? res.data;
    return Array.isArray(data) ? data : [];
  },
};
