export type ServiceTabName = 'YTB VN' | 'GG One' | 'Office 365';

export const SERVICE_TABS: ServiceTabName[] = ['YTB VN', 'GG One', 'Office 365'];

export type CustomerBucket = 'active' | 'expiring' | 'expired' | 'empty';

export interface CustomerRecord {
  tab: ServiceTabName;
  row: number;
  groupKey: string;
  code: string;
  ownerMail: string;
  customer: string;
  capacity: string;
  plan: string;
  buyDate: string;
  expireDate: string;
  contact: string;
  price: number | null;
  note?: string;
  status: boolean;
}

export interface FamilyGroup {
  groupKey: string;
  tab: ServiceTabName;
  code: string;
  ownerMail: string;
  records: CustomerRecord[];
  usedSlots: number;
  emptySlots: number;
  totalSlots: number;
}

export interface TabStatBreakdown {
  active: number;
  empty: number;
  expiring: number;
  expired: number;
  revenueVnd: number;
}

export interface DashboardStats extends TabStatBreakdown {
  byTab: Record<ServiceTabName, TabStatBreakdown>;
}

export interface AdminSession {
  token: string;
  username: string;
  expiresAt: number;
}
