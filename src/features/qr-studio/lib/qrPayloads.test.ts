import { describe, expect, it } from 'vitest';
import {
  buildEmailPayload,
  buildPhonePayload,
  buildVCardPayload,
  buildWifiPayload,
  evaluateQrContrast,
  normalizeUrl,
} from './qrPayloads';

describe('qrPayloads', () => {
  it('escape đúng ký tự đặc biệt trong mật khẩu & SSID Wi-Fi', () => {
    const qr = buildWifiPayload({
      ssid: 'KTIT;Cafe:1',
      password: 'a;b:c\\d,e"f',
      encryption: 'WPA',
      hidden: false,
    });
    expect(qr).toBe('WIFI:T:WPA;S:KTIT\\;Cafe\\:1;P:a\\;b\\:c\\\\d\\,e\\"f;H:false;;');
  });

  it('hỗ trợ mạng Wi-Fi không mật khẩu (nopass) và mạng ẩn (H:true)', () => {
    const openWifi = buildWifiPayload({
      ssid: 'FreeWifi',
      password: 'ignored',
      encryption: 'nopass',
      hidden: true,
    });
    expect(openWifi).toBe('WIFI:T:nopass;S:FreeWifi;H:true;;');
  });

  it('chuẩn hóa URL tự thêm https:// khi thiếu giao thức', () => {
    expect(normalizeUrl('ktitstore.vn/bang-gia')).toBe('https://ktitstore.vn/bang-gia');
    expect(normalizeUrl('https://zalo.me/0862391429')).toBe('https://zalo.me/0862391429');
    expect(normalizeUrl('   ')).toBe('');
  });

  it('sinh chuẩn vCard 3.0 hỗ trợ đầy đủ tiếng Việt có dấu', () => {
    const vc = buildVCardPayload({
      fullName: 'Võ Kế Thiện',
      phone: '0862391429',
      email: 'kethien@ktitstore.vn',
      company: 'KTIT Store',
      title: 'Quản trị viên',
      website: 'ktitstore.vn',
      address: 'TP. Hồ Chí Minh, Việt Nam',
    });
    expect(vc).toContain('BEGIN:VCARD');
    expect(vc).toContain('VERSION:3.0');
    expect(vc).toContain('FN;CHARSET=UTF-8:Võ Kế Thiện');
    expect(vc).toContain('ORG;CHARSET=UTF-8:KTIT Store');
    expect(vc).toContain('URL:https://ktitstore.vn');
    expect(vc).toContain('END:VCARD');
  });

  it('sinh chuẩn tel: và mailto:', () => {
    expect(buildPhonePayload('0862 391 429')).toBe('tel:0862391429');
    expect(buildEmailPayload('info@ktit.vn', 'Hợp tác', 'Xin chào')).toContain('mailto:info@ktit.vn?');
  });

  it('kiểm tra độ tương phản màu cảnh báo đúng màu nhạt trên nền trắng', () => {
    expect(evaluateQrContrast('#0F172A', '#FFFFFF').isLowContrast).toBe(false);
    expect(evaluateQrContrast('#CBD5E1', '#FFFFFF').isLowContrast).toBe(true);
    expect(evaluateQrContrast('#FACC15', '#FFFFFF').isLowContrast).toBe(true);
    // Màu chấm sáng hơn nền tối cũng cảnh báo
    expect(evaluateQrContrast('#FFFFFF', '#0F172A').isLowContrast).toBe(true);
  });
});
