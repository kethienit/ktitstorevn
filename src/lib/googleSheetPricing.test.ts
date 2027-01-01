import { describe, expect, it } from 'vitest';
import {
  buildGoogleSheetGvizUrl,
  mapPublicPricingRows,
  parseGoogleSheetGviz,
} from './googleSheetPricing';

const SAMPLE_GVIZ = `/*O_o*/
google.visualization.Query.setResponse({"version":"0.6","status":"ok","table":{"cols":[],"rows":[
  {"c":[{"v":1},{"v":"Youtube Premium Individual"},{"v":"Cá nhân Chính Chủ"},{"v":"1 THÁNG"},{"v":60000,"f":"60,000"},{"v":"FULL-TIME"},{"v":"GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN"}]},
  {"c":[{"v":2},null,null,{"v":"12 + 1 THÁNG"},{"v":650000,"f":"650,000"},{"v":"FULL-TIME"},{"v":null}]},
  {"c":[{"v":8},{"v":"Spotify Premium Individual"},{"v":"Cá nhân Chính chủ"},{"v":"6 THÁNG"},null,{"v":"FULL-TIME"},{"v":null}]},
  {"c":[{"v":24},{"v":"Chat GPT Plus 20$ Chính Chủ"},{"v":"Nâng Cấp Chính Chủ        Cấp Tài Khoản"},{"v":"1 THÁNG"},{"v":550000},{"v":"FULL-TIME"},{"v":"GỬI TÀI KHOẢN + MẬT KHẨU"}]},
  {"c":[null,{"v":"CÓ NHIỀU SẢN PHẨM KHÔNG UP INBOX MÌNH BÁO GIÁ NHÉ"},null,null,null,null,null]},
  {"c":[null,{"v":"Thông tin liên hệ Kế Thiện (IT)"},{"v":"FACEBOOK"},{"v":"MESSENGER"},null,{"v":"TELEGRAM"},{"v":"CHÍNH SÁCH BẢO HÀNH"}]}
]}});`;

describe('googleSheetPricing', () => {
  it('tạo đúng URL gviz từ link chia sẻ Google Sheet (kể cả có gid)', () => {
    const u1 = buildGoogleSheetGvizUrl(
      'https://docs.google.com/spreadsheets/d/1Xb5YcpWUvQOJFbOm6iCavGu4ziXX-7C3g6bflYZ3e1Y/edit?usp=sharing/',
      false,
    );
    expect(u1).toBe(
      'https://docs.google.com/spreadsheets/d/1Xb5YcpWUvQOJFbOm6iCavGu4ziXX-7C3g6bflYZ3e1Y/gviz/tq?tqx=out%3Ajson',
    );

    const u2 = buildGoogleSheetGvizUrl(
      'https://docs.google.com/spreadsheets/d/1Xb5YcpWUvQOJFbOm6iCavGu4ziXX-7C3g6bflYZ3e1Y/edit#gid=12345',
      false,
    );
    expect(u2).toContain('gid=12345');
  });

  it('tự động điền kế thừa các ô gộp dọc, xử lý giá Liên hệ và trích xuất dòng thông báo cuối bảng', () => {
    const { products, notice } = parseGoogleSheetGviz(SAMPLE_GVIZ);
    expect(products).toHaveLength(4);
    expect(notice).toBe('CÓ NHIỀU SẢN PHẨM KHÔNG UP INBOX MÌNH BÁO GIÁ NHÉ');

    // Dòng 2 kế thừa tên, loại, ghi chú và cùng group với dòng 1
    expect(products[1]).toMatchObject({
      stt: 2,
      name: 'Youtube Premium Individual',
      type: 'Cá nhân Chính Chủ',
      duration: '12 + 1 THÁNG',
      price: 650_000,
      note: 'GỬI TÀI KHOẢN + MẬT KHẨU TÀI KHOẢN',
      nameGroup: products[0].nameGroup,
      typeGroup: products[0].typeGroup,
      noteGroup: products[0].noteGroup,
    });

    // Dòng 3 giá null -> Liên hệ, vẫn kế thừa noteGroup nhưng khác nameGroup
    expect(products[2].price).toBeNull();
    expect(products[2].nameGroup).not.toBe(products[1].nameGroup);
    expect(products[2].noteGroup).toBe(products[1].noteGroup);

    // Dòng 4 phân nhóm AI và chuẩn hóa khoảng trắng dài
    expect(products[3].category).toBe('ai');
    expect(products[3].type).toBe('Nâng Cấp Chính Chủ · Cấp Tài Khoản');
  });

  it('xử lý chính xác cột H (ẨN/HIỆN): T/TRUE hiện không bị lẫn vào highlight, F/FALSE ẩn toàn bộ khối ô gộp dọc', () => {
    const gvizWithVisibility = `/*O_o*/
google.visualization.Query.setResponse({"version":"0.6","status":"ok","table":{"cols":[],"rows":[
  {"c":[{"v":1},{"v":"Youtube Premium"},{"v":"Family"},{"v":"1 THÁNG"},{"v":45000},{"v":"FULL-TIME"},{"v":"Add Family"},{"v":true,"f":"TRUE"}]},
  {"c":[{"v":2},null,null,{"v":"3 THÁNG"},{"v":130000},{"v":"FULL-TIME"},null,null]},
  {"c":[{"v":3},{"v":"Netflix 4k Private Slot"},{"v":"Cấp Tài Khoản"},{"v":"1 THÁNG"},{"v":65000},{"v":"FULL-TIME"},{"v":"Không đổi MK"},{"v":false,"f":"FALSE"}]},
  {"c":[{"v":4},null,null,{"v":"3 THÁNG"},null,{"v":"FULL-TIME"},null,null]},
  {"c":[{"v":5},{"v":"Google One 1TB"},{"v":"Chính chủ"},{"v":"12 THÁNG"},{"v":250000},{"v":"FULL-TIME"},{"v":"Add Family"},{"v":"F"}]},
  {"c":[{"v":6},{"v":"Google One 2TB"},null,{"v":"12 THÁNG"},{"v":450000},{"v":"FULL-TIME"},null,{"v":"T"}]}
]}});`;

    const { products } = parseGoogleSheetGviz(gvizWithVisibility);
    // Youtube Premium (2 dòng) + Google One 2TB (1 dòng) = 3 dòng; Netflix (2 dòng) và Google One 1TB bị ẩn
    expect(products).toHaveLength(3);
    expect(products.map((p) => p.stt)).toEqual([1, 2, 6]);
    expect(products[0].highlight).toBeUndefined();
    // Google One 2TB vẫn kế thừa đúng Loại & Ghi chú dù Google One 1TB phía trên bị ẩn
    expect(products[2].type).toBe('Chính chủ');
    expect(products[2].note).toBe('Add Family');
  });

  it('mapPublicPricingRows giữ nguyên priceLabel = undefined cho giá số và bảo toàn priceText tùy chỉnh khi price là null', () => {
    const { products, notice } = mapPublicPricingRows(
      [
        {
          stt: 1,
          name: 'YouTube Premium',
          type: 'Chính chủ',
          duration: '12 + 1 THÁNG',
          price: '650000',
          priceText: '650000',
          warranty: 'FULL-TIME',
          note: 'Add Family',
          showSavings: true,
          featured: true,
        },
        {
          stt: 2,
          name: 'YouTube Premium',
          type: 'Chính chủ',
          duration: '1 THÁNG',
          price: 60000,
          warranty: 'FULL-TIME',
          note: 'Add Family',
        },
        {
          stt: 3,
          name: 'Google One Custom',
          type: 'Nâng cấp',
          duration: '12 THÁNG',
          price: null,
          priceText: 'Tùy dung lượng',
          warranty: 'FULL-TIME',
          note: 'Inbox tư vấn',
        },
        {
          stt: 4,
          name: 'ChatGPT Team',
          type: 'Cấp tài khoản',
          duration: '1 THÁNG',
          price: 'Liên hệ',
          priceText: 'Liên hệ',
          warranty: 'FULL-TIME',
          note: '',
        },
        {
          stt: 5,
          name: 'Gói Chưa Có Giá',
          type: 'Tiêu chuẩn',
          duration: '6 THÁNG',
          price: null,
          priceText: '',
          warranty: 'FULL-TIME',
          note: '',
        },
      ],
      'Thông báo tùy chỉnh từ Apps Script',
    );

    expect(notice).toBe('Thông báo tùy chỉnh từ Apps Script');
    expect(products).toHaveLength(5);

    // Giá số: price là number, priceLabel phải là undefined (khớp parseGoogleSheetGviz)
    expect(products[0]).toMatchObject({
      stt: 1,
      price: 650_000,
      priceLabel: undefined,
      highlight: 'Tặng thêm tháng',
      showSavings: true,
      featured: true,
    });
    expect(products[1].price).toBe(60_000);
    expect(products[1].priceLabel).toBeUndefined();
    expect(products[1].nameGroup).toBe(products[0].nameGroup);

    // Giá text tùy chỉnh (khi price === null) vẫn giữ nguyên trong priceLabel
    expect(products[2].price).toBeNull();
    expect(products[2].priceLabel).toBe('Tùy dung lượng');

    // "Liên hệ" giữ nguyên "Liên hệ"
    expect(products[3].price).toBeNull();
    expect(products[3].priceLabel).toBe('Liên hệ');

    // Giá trống cả price & priceText -> price: null, priceLabel: undefined
    expect(products[4].price).toBeNull();
    expect(products[4].priceLabel).toBeUndefined();
  });
});
