import { describe, expect, it } from 'vitest';
import { buildGoogleSheetGvizUrl, parseGoogleSheetGviz } from './googleSheetPricing';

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
});
