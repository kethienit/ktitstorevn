export interface BankInfo {
  /** Mã ngắn phổ biến (VD: BIDV, VCB, MB, TCB) */
  code: string;
  /** Tên thương hiệu hiển thị trên thẻ QR */
  shortName: string;
  /** Tên đầy đủ tiếng Việt */
  name: string;
  /** Mã BIN 6 số chuẩn NAPAS 247 */
  bin: string;
  /** Màu thương hiệu ngân hàng */
  color: string;
  /** Hiện trong dải chọn nhanh 6 ngân hàng phổ biến */
  popular?: boolean;
  /** Từ khóa phụ hỗ trợ tìm kiếm */
  aliases?: string;
}

export const BANKS: BankInfo[] = [
  { code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', bin: '970418', color: '#006B68', popular: true, aliases: 'dau tu phat trien' },
  { code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại thương Việt Nam', bin: '970436', color: '#007B40', popular: true, aliases: 'ngoai thuong vcb' },
  { code: 'MB', shortName: 'MB Bank', name: 'Ngân hàng TMCP Quân đội', bin: '970422', color: '#141ED2', popular: true, aliases: 'quan doi mbbank mb' },
  { code: 'TCB', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam', bin: '970407', color: '#D71920', popular: true, aliases: 'ky thuong techcom tcb' },
  { code: 'ICB', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam', bin: '970415', color: '#005AAB', popular: true, aliases: 'cong thuong vtb vietin' },
  { code: 'ACB', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu', bin: '970416', color: '#00529B', popular: true, aliases: 'a chau acb' },

  { code: 'VBA', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn VN', bin: '970405', color: '#AE1C3F', aliases: 'nong nghiep agri' },
  { code: 'VPB', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng', bin: '970432', color: '#009B4D', aliases: 'thinh vuong vpbank' },
  { code: 'TPB', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong', bin: '970423', color: '#6A1B9A', aliases: 'tien phong tpbank' },
  { code: 'STB', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín', bin: '970403', color: '#0054A6', aliases: 'sai gon thuong tin sacom' },
  { code: 'VIB', shortName: 'VIB', name: 'Ngân hàng TMCP Quốc tế Việt Nam', bin: '970441', color: '#00529B', aliases: 'quoc te vib' },
  { code: 'HDB', shortName: 'HDBank', name: 'Ngân hàng TMCP Phát triển TP. Hồ Chí Minh', bin: '970437', color: '#E31E24', aliases: 'hdbank' },
  { code: 'SHB', shortName: 'SHB', name: 'Ngân hàng TMCP Sài Gòn – Hà Nội', bin: '970443', color: '#F37021', aliases: 'sai gon ha noi' },
  { code: 'MSB', shortName: 'MSB', name: 'Ngân hàng TMCP Hàng Hải Việt Nam', bin: '970426', color: '#E63229', aliases: 'hang hai maritime' },
  { code: 'OCB', shortName: 'OCB', name: 'Ngân hàng TMCP Phương Đông', bin: '970448', color: '#008444', aliases: 'phuong dong' },
  { code: 'SEAB', shortName: 'SeABank', name: 'Ngân hàng TMCP Đông Nam Á', bin: '970440', color: '#DA2128', aliases: 'dong nam a' },
  { code: 'EIB', shortName: 'Eximbank', name: 'Ngân hàng TMCP Xuất Nhập khẩu Việt Nam', bin: '970431', color: '#0092D2', aliases: 'xuat nhap khau' },
  { code: 'LPB', shortName: 'LPBank', name: 'Ngân hàng TMCP Lộc Phát Việt Nam (LienViet)', bin: '970449', color: '#D97706', aliases: 'lien viet loc phat' },
  { code: 'NAB', shortName: 'Nam A Bank', name: 'Ngân hàng TMCP Nam Á', bin: '970428', color: '#00549F', aliases: 'nam a' },
  { code: 'SCB', shortName: 'SCB', name: 'Ngân hàng TMCP Sài Gòn', bin: '970429', color: '#1E3A8A', aliases: 'sai gon' },
  { code: 'ABB', shortName: 'ABBANK', name: 'Ngân hàng TMCP An Bình', bin: '970425', color: '#008E8F', aliases: 'an binh' },
  { code: 'BAB', shortName: 'Bac A Bank', name: 'Ngân hàng TMCP Bắc Á', bin: '970409', color: '#CA8A04', aliases: 'bac a' },
  { code: 'BVB', shortName: 'BVBank', name: 'Ngân hàng TMCP Bản Việt (VietCapital)', bin: '970454', color: '#1D4ED8', aliases: 'ban viet vietcapital' },
  { code: 'TIMO', shortName: 'Timo', name: 'Ngân hàng số Timo by BVBank', bin: '963388', color: '#5B21B6', aliases: 'timo' },
  { code: 'CAKE', shortName: 'CAKE by VPBank', name: 'Ngân hàng số CAKE by VPBank', bin: '546034', color: '#EC4899', aliases: 'cake vpbank' },
  { code: 'UBANK', shortName: 'Ubank by VPBank', name: 'Ngân hàng số Ubank by VPBank', bin: '546035', color: '#F97316', aliases: 'ubank' },
  { code: 'TNEX', shortName: 'TNEX', name: 'Ngân hàng số TNEX by MSB', bin: '963326', color: '#00B4D8', aliases: 'tnex msb' },
  { code: 'MOMO', shortName: 'MoMo', name: 'Ví điện tử MoMo (M_Service)', bin: '971025', color: '#A50064', aliases: 'vi momo sdt dien thoai' },
  { code: 'ZALOPAY', shortName: 'ZaloPay', name: 'Ví điện tử ZaloPay', bin: '971101', color: '#0068FF', aliases: 'vi zalopay zalo' },
  { code: 'VTLMONEY', shortName: 'Viettel Money', name: 'Tổng Công ty Dịch vụ số Viettel', bin: '971005', color: '#EE0033', aliases: 'viettel pay money' },
  { code: 'VNPTMONEY', shortName: 'VNPT Money', name: 'VNPT Money', bin: '971011', color: '#0066B3', aliases: 'vnpt pay money' },
  { code: 'PVDB', shortName: 'PVcomBank Pay', name: 'Ngân hàng số PVcomBank Pay', bin: '971133', color: '#D97706', aliases: 'pvcombank pay pvdb' },
  { code: 'VIKKI', shortName: 'Vikki', name: 'Ngân hàng số Vikki (Đông Á Bank)', bin: '970406', color: '#005BAC', aliases: 'vikki dong a dob' },
  { code: 'BAOVIET', shortName: 'BaoVietBank', name: 'Ngân hàng TMCP Bảo Việt', bin: '970438', color: '#005BAA', aliases: 'bao viet baoviet' },
  { code: 'KBANK', shortName: 'KBank', name: 'Ngân hàng Đại chúng TNHH Kasikornbank VN', bin: '668888', color: '#138F2D', aliases: 'kasikorn kbank thai' },
  { code: 'VRB', shortName: 'VRB', name: 'Ngân hàng Liên doanh Việt – Nga', bin: '970421', color: '#00529B', aliases: 'viet nga vrb' },
  { code: 'VBSP', shortName: 'VBSP', name: 'Ngân hàng Chính sách Xã hội Việt Nam', bin: '999888', color: '#007A33', aliases: 'chinh sach xa hoi vbsp' },
  { code: 'CITIBANK', shortName: 'Citibank', name: 'Ngân hàng Citibank Việt Nam', bin: '533948', color: '#003B70', aliases: 'citi citibank' },
  { code: 'NCB', shortName: 'NCB', name: 'Ngân hàng TMCP Quốc Dân', bin: '970419', color: '#005BAA', aliases: 'quoc dan' },
  { code: 'KLB', shortName: 'KienlongBank', name: 'Ngân hàng TMCP Kiên Long', bin: '970452', color: '#007A87', aliases: 'kien long' },
  { code: 'PGB', shortName: 'PGBank', name: 'Ngân hàng TMCP Thịnh vượng và Phát triển', bin: '970430', color: '#1E40AF', aliases: 'xang dau petrolimex' },
  { code: 'PVCB', shortName: 'PVcomBank', name: 'Ngân hàng TMCP Đại Chúng Việt Nam', bin: '970412', color: '#D97706', aliases: 'dai chung' },
  { code: 'SGB', shortName: 'SaigonBank', name: 'Ngân hàng TMCP Sài Gòn Công Thương', bin: '970400', color: '#1D4ED8', aliases: 'saigonbank' },
  { code: 'VAB', shortName: 'VietABank', name: 'Ngân hàng TMCP Việt Á', bin: '970427', color: '#0369A1', aliases: 'viet a' },
  { code: 'VIETBANK', shortName: 'VietBank', name: 'Ngân hàng TMCP Việt Nam Thương Tín', bin: '970433', color: '#0F766E', aliases: 'vietbank' },
  { code: 'COOPBANK', shortName: 'Co-opBank', name: 'Ngân hàng Hợp tác xã Việt Nam', bin: '970446', color: '#2563EB', aliases: 'hop tac xa' },
  { code: 'SHBVN', shortName: 'Shinhan Bank', name: 'Ngân hàng TNHH MTV Shinhan Việt Nam', bin: '970424', color: '#0046FF', aliases: 'shinhan' },
  { code: 'WVN', shortName: 'Woori Bank', name: 'Ngân hàng TNHH MTV Woori Việt Nam', bin: '970457', color: '#0067AC', aliases: 'woori' },
  { code: 'HSBC', shortName: 'HSBC', name: 'Ngân hàng TNHH MTV HSBC Việt Nam', bin: '458761', color: '#DB0011', aliases: 'hsbc' },
  { code: 'SCVN', shortName: 'Standard Chartered', name: 'Ngân hàng TNHH MTV Standard Chartered VN', bin: '970410', color: '#0473EA', aliases: 'standard chartered' },
  { code: 'UOB', shortName: 'UOB', name: 'Ngân hàng United Overseas Bank Việt Nam', bin: '970458', color: '#0B3B8C', aliases: 'uob' },
  { code: 'PBVN', shortName: 'Public Bank', name: 'Ngân hàng TNHH MTV Public Việt Nam', bin: '970439', color: '#C8102E', aliases: 'public bank' },
  { code: 'HLBVN', shortName: 'Hong Leong', name: 'Ngân hàng TNHH MTV Hong Leong Việt Nam', bin: '970442', color: '#002D62', aliases: 'hong leong' },
  { code: 'CIMB', shortName: 'CIMB', name: 'Ngân hàng TNHH MTV CIMB Việt Nam', bin: '422589', color: '#EC1D23', aliases: 'cimb' },
  { code: 'IVB', shortName: 'Indovina', name: 'Ngân hàng TNHH Indovina', bin: '970434', color: '#00529B', aliases: 'indovina' },
  { code: 'CBB', shortName: 'VCBNeo (CBBank)', name: 'Ngân hàng TM TNHH MTV Xây dựng Việt Nam', bin: '970444', color: '#059669', aliases: 'xay dung cbbank vcbneo' },
  { code: 'GPB', shortName: 'GPBank', name: 'Ngân hàng TM TNHH MTV Dầu Khí Toàn Cầu', bin: '970408', color: '#2563EB', aliases: 'dau khi gpbank' },
  { code: 'MBV', shortName: 'MBV (OceanBank)', name: 'Ngân hàng TNHH MTV Việt Nam Hiện Đại', bin: '970414', color: '#0284C7', aliases: 'oceanbank dai duong mbv' },
];

export const POPULAR_BANKS = BANKS.filter((b) => b.popular);

export function findBank(codeOrBin: string): BankInfo | undefined {
  const q = codeOrBin.trim().toUpperCase();
  return BANKS.find(
    (b) => b.code.toUpperCase() === q || b.bin === q || b.shortName.toUpperCase() === q,
  );
}

/** Đường dẫn logo chính thức của ngân hàng (lưu nội bộ để không bao giờ dính lỗi CORS trên Canvas) */
export const bankLogoUrl = (bank: Pick<BankInfo, 'bin'>) => `/logos/banks/${bank.bin}.png`;

