export type VaultTabName = 'YTB VN' | 'GG One' | 'Office 365';

export const VAULT_TABS: VaultTabName[] = ['YTB VN', 'GG One', 'Office 365'];

export interface VaultAccountRecord {
  tab: VaultTabName;
  /** Số dòng 1-based trên Google Sheet MK KTIT APP */
  row: number;
  /** YTB VN: Tên (B) | GG One: Tên (D) | Office 365: Tên (B) */
  name: string;
  /** GG One: Mã (B) (VD: 01 - 10TB) */
  code: string;
  /** GG One: Chủ Family (C) */
  familyOwner: string;
  /** Email đăng nhập (C / E / C) */
  email: string;
  /** Mật khẩu (D / F / D) */
  password: string;
  /** Chuỗi Secret 2FA Base32 (E / G / E) */
  totpSecret: string;
  /** YTB VN: Quốc gia Đăng ký (F) */
  country: string;
  /** YTB VN: Thẻ gia hạn (G) */
  card: string;
  /** YTB VN: Ngày gia hạn hằng tháng (H) */
  monthlyRenewDay: string;
  /** GG One: Dung lượng (H) */
  capacity: string;
  /** GG One: Ngày mua (I) | Office 365: Ngày Mua Fam (F) */
  buyDate: string;
  /** GG One: Ngày hết hạn (J) | Office 365: Ngày Hết hạn (G) */
  expireDate: string;
  /** Office 365: Loại (I) */
  planType: string;
  /** Office 365: Giá (J) */
  price: string;
  /** Office 365: Nguồn (K) */
  source: string;
  /** True nếu dòng này đang nằm trong vùng merge Email/Mật khẩu/2FA ở tab GG One */
  sharedCreds: boolean;
  /** Dòng đầu của vùng merge nếu sharedCreds === true */
  mergeMasterRow?: number;
}

export interface VaultAccountInput {
  tab: VaultTabName;
  row?: number;
  name: string;
  code?: string;
  familyOwner?: string;
  email: string;
  password: string;
  totpSecret: string;
  country?: string;
  card?: string;
  monthlyRenewDay?: string;
  capacity?: string;
  buyDate?: string;
  expireDate?: string;
  planType?: string;
  price?: string;
  source?: string;
}
