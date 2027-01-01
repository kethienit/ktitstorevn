import { describe, expect, it } from 'vitest';
import { SITE_CONFIG } from '../data/siteConfig';
import { TOOLS } from '../registry/tools';
import {
  buildSheetTabGvizUrl,
  isSafeUrl,
  mergeSiteConfig,
  mergeToolsWithRemoteConfig,
  parseAdminIdleMinutes,
  parseConfigGviz,
  parseDriveAllowedFolders,
  parseFeaturesGviz,
} from './remoteConfig';

function wrapGviz(rows: Array<Array<string | number | null>>): string {
  const payload = {
    status: 'ok',
    table: {
      rows: rows.map((r) => ({
        c: r.map((v) => (v === null ? null : { v })),
      })),
    },
  };
  return `/*O_o*/\ngoogle.visualization.Query.setResponse(${JSON.stringify(payload)});`;
}

describe('Remote Config (Google Sheet Features & Config)', () => {
  it('builds named-tab gviz URLs cleanly from standard share links', () => {
    const url = buildSheetTabGvizUrl(
      'https://docs.google.com/spreadsheets/d/1XC7CBM3CkzXHqL2HCJfGmiwKCFmoaVmfB-tQN9uwS5g/edit?usp=sharing',
      'Features',
      false,
    );
    expect(url).toBe(
      'https://docs.google.com/spreadsheets/d/1XC7CBM3CkzXHqL2HCJfGmiwKCFmoaVmfB-tQN9uwS5g/gviz/tq?tqx=out%3Ajson&sheet=Features&headers=1',
    );
    expect(buildSheetTabGvizUrl('https://example.com/not-a-sheet', 'Features')).toBeNull();
  });

  it('parses admin_idle_minutes strictly (blank or <= 0 disables, > 0 enables)', () => {
    expect(parseAdminIdleMinutes(undefined)).toBe(0);
    expect(parseAdminIdleMinutes('')).toBe(0);
    expect(parseAdminIdleMinutes('0')).toBe(0);
    expect(parseAdminIdleMinutes('-5')).toBe(0);
    expect(parseAdminIdleMinutes('abc')).toBe(0);
    expect(parseAdminIdleMinutes('1')).toBe(1);
    expect(parseAdminIdleMinutes('15')).toBe(15);
    expect(parseAdminIdleMinutes('30')).toBe(30);
  });

  it('parses drive_allowed_folders across blank, commas, spaces, and newlines', () => {
    expect(parseDriveAllowedFolders(undefined)).toEqual([]);
    expect(parseDriveAllowedFolders('')).toEqual([]);
    expect(
      parseDriveAllowedFolders('1AbCdEfGhIjKlMnOpQrS, 2XyZ_9876543210-abcd\n3MnOpQrStUvWxYz12345; short'),
    ).toEqual([
      '1AbCdEfGhIjKlMnOpQrS',
      '2XyZ_9876543210-abcd',
      '3MnOpQrStUvWxYz12345',
    ]);
  });

  it('parses Features tab with case-insensitivity, whitespace trimming, badge clearing, and invalid status fallback', () => {
    const raw = wrapGviz([
      ['slug', 'status', 'badge', 'order', 'notice'],
      [' tinh-so-dien ', ' MAINTENANCE ', 'HOT', 1, 'Đang nâng cấp biểu giá'],
      ['lay-ma-mau', 'HIDDEN', 'none', 2, ''],
      ['tao-ma-qr', 'typo_status', 'Đề xuất', 3, ''],
    ]);

    const features = parseFeaturesGviz(raw);
    expect(features['tinh-so-dien']).toEqual({
      slug: 'tinh-so-dien',
      status: 'maintenance',
      badge: 'HOT',
      order: 1,
      notice: 'Đang nâng cấp biểu giá',
    });
    expect(features['lay-ma-mau']).toEqual({
      slug: 'lay-ma-mau',
      status: 'hidden',
      badge: '',
      order: 2,
    });
    // Invalid status is ignored so code default applies
    expect(features['tao-ma-qr'].status).toBeUndefined();
    expect(features['tao-ma-qr'].badge).toBe('Đề xuất');
  });

  it('parses Config tab and safely merges price_list_url, contacts, and rejects unsafe URLs', () => {
    const raw = wrapGviz([
      ['key', 'value', 'description'],
      ['price_list_url', 'https://ktit.vn/bang-gia-moi', 'Link ngoài'],
      ['top_banner_text', 'Khuyến mãi cuối năm giảm 20%!', 'Banner'],
      ['zalo_url', 'javascript:alert(1)', 'Link không an toàn'],
      ['support_hours', '09:00 – 22:00', 'Giờ hỗ trợ'],
    ]);

    const cfg = parseConfigGviz(raw);
    const merged = mergeSiteConfig(SITE_CONFIG, cfg);
    expect(merged.priceListUrl).toBe('https://ktit.vn/bang-gia-moi');
    expect(merged.topBannerText).toBe('Khuyến mãi cuối năm giảm 20%!');
    // Unsafe javascript: URL must fall back to default
    expect(merged.contacts.zaloUrl).toBe(SITE_CONFIG.contacts.zaloUrl);
    expect(merged.contacts.supportHours).toBe('09:00 – 22:00');
    expect(isSafeUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeUrl('https://ktit.vn/bang-gia')).toBe(true);
  });

  it('hides hidden tools, flags maintenance tools, reorders by order, and attaches external price_list_url', () => {
    const { allTools, visibleTools, activeTools } = mergeToolsWithRemoteConfig(
      TOOLS,
      {
        'lay-ma-mau': { slug: 'lay-ma-mau', status: 'hidden' },
        'tinh-so-dien': {
          slug: 'tinh-so-dien',
          status: 'maintenance',
          notice: 'Bảo trì 10 phút',
          order: 1,
        },
        'bang-gia': { slug: 'bang-gia', status: 'active', order: 2, badge: 'SALE' },
      },
      { price_list_url: 'https://docs.google.com/spreadsheets/d/abc/edit' },
    );

    expect(visibleTools.some((t) => t.slug === 'lay-ma-mau')).toBe(false);
    expect(activeTools.some((t) => t.slug === 'tinh-so-dien')).toBe(false);
    expect(allTools[0].slug).toBe('tinh-so-dien');
    expect(allTools[0].status).toBe('maintenance');
    expect(allTools[0].notice).toBe('Bảo trì 10 phút');

    const pricingTool = allTools.find((t) => t.slug === 'bang-gia')!;
    expect(pricingTool.badge).toBe('SALE');
    expect(pricingTool.externalUrl).toBe('https://docs.google.com/spreadsheets/d/abc/edit');
  });

  it('validates admin_path, admin_user, and admin_api_url safely without colliding with tool slugs', () => {
    const valid = mergeSiteConfig(SITE_CONFIG, {
      admin_path: 'quan-tri-ktit',
      admin_user: 'kethienit',
      admin_api_url: 'https://script.google.com/macros/s/abc123/exec',
    });
    expect(valid.adminPath).toBe('/quan-tri-ktit');
    expect(valid.adminUser).toBe('kethienit');
    expect(valid.adminApiUrl).toBe('https://script.google.com/macros/s/abc123/exec');

    const colliding = mergeSiteConfig(SITE_CONFIG, {
      admin_path: '/bang-gia',
      admin_api_url: 'javascript:alert(1)',
    });
    expect(colliding.adminPath).toBe('/admin-panel');
    expect(colliding.adminApiUrl).toBe('');

    expect(mergeSiteConfig(SITE_CONFIG, { admin_path: '/bang-gia-update' }).adminPath).toBe(
      '/admin-panel',
    );
    expect(mergeSiteConfig(SITE_CONFIG, { admin_path: '/album' }).adminPath).toBe('/admin-panel');
  });
});
