import { describe, expect, it } from 'vitest';
import { filterMediaByQuery, stripMediaExtension } from './driveApiUpdate';

const SAMPLE = [
  { id: '1', name: 'MXC09998.JPG' },
  { id: '2', name: 'MXC09993.JPG' },
  { id: '3', name: 'MXC09931.PNG' },
  { id: '4', name: 'MXC09920.ARW' },
  { id: '5', name: 'anh cuoi 01.jpg' },
  { id: '6', name: 'anh cuoi 02.jpg' },
];

describe('stripMediaExtension', () => {
  it('bỏ đuôi ảnh/video phổ biến và chuyển thường', () => {
    expect(stripMediaExtension('MXC09998.JPG')).toBe('mxc09998');
    expect(stripMediaExtension('MXC09920.ARW')).toBe('mxc09920');
    expect(stripMediaExtension('MXC09998')).toBe('mxc09998');
  });

  it('giữ nguyên khi chỉ nhập phần đuôi bắt đầu bằng dấu chấm', () => {
    expect(stripMediaExtension('.png')).toBe('.png');
  });
});

describe('filterMediaByQuery', () => {
  it('lọc nhiều file cách nhau bằng dấu cách (có hoặc không có đuôi)', () => {
    expect(filterMediaByQuery(SAMPLE, 'MXC09998.JPG MXC09993.JPG').map((x) => x.id)).toEqual([
      '1',
      '2',
    ]);
    expect(filterMediaByQuery(SAMPLE, 'MXC09998 MXC09993').map((x) => x.id)).toEqual(['1', '2']);
  });

  it('bỏ qua lệch đuôi file (nhập .JPG vẫn khớp .PNG và .ARW)', () => {
    expect(filterMediaByQuery(SAMPLE, 'MXC09931.JPG MXC09920.JPG').map((x) => x.id)).toEqual([
      '3',
      '4',
    ]);
    expect(filterMediaByQuery(SAMPLE, 'MXC09920.JPG').map((x) => x.id)).toEqual(['4']);
  });

  it('hỗ trợ dấu phẩy, chấm phẩy và xuống dòng khi dán danh sách', () => {
    expect(filterMediaByQuery(SAMPLE, 'MXC09998, MXC09931;\nMXC09920').map((x) => x.id)).toEqual([
      '1',
      '3',
      '4',
    ]);
  });

  it('ưu tiên khớp nguyên chuỗi cho tên file có dấu cách', () => {
    expect(filterMediaByQuery(SAMPLE, 'anh cuoi 01').map((x) => x.id)).toEqual(['5']);
  });

  it('vẫn lọc được theo đuôi khi chỉ nhập .png', () => {
    expect(filterMediaByQuery(SAMPLE, '.png').map((x) => x.id)).toEqual(['3']);
  });
});
