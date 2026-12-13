# ⚡ KTIT Store – Kho Công Cụ Tiện Ích & Sản Phẩm Số

Nền tảng website đa tính năng mang thương hiệu **KTIT Store**, kết hợp **Kho công cụ tiện ích trực tuyến miễn phí** và **Bảng giá sản phẩm số chính hãng bảo hành Full-time**.

## Các trang & tính năng hiện có

- **`/` (Trang chủ – Kho công cụ KTIT Store)**: Tìm kiếm nhanh công cụ (`Ctrl + K`), lọc danh mục, ghim công cụ yêu thích (`⭐`), điểm nhấn các nhóm dịch vụ số KTIT Store.
- **`/bang-gia` (Bảng Giá Sản Phẩm Số KTIT Store)**:
  - Đầy đủ 16 gói dịch vụ (YouTube Premium, Spotify Premium, Netflix 4K, Google One & Gemini AI Pro).
  - Chế độ **Bảng tiêu chuẩn** (tự gộp ô `rowSpan` thông minh giống bảng giá gốc) & chế độ **Thẻ sản phẩm** tối ưu cho điện thoại.
  - Lọc nhanh theo dịch vụ, tìm kiếm theo từ khóa và nút **Chọn gói** tự động sao chép nội dung đặt mua để dán vào Zalo/Messenger.
- **`/tinh-so-dien` (Tính Ngược Số Điện ⇄ Tiền Điện)**: Quy đổi 2 chiều theo biểu giá 5 bậc mới & 6 bậc cũ, VAT tùy chọn, dùng chung công tơ nhiều hộ, biểu đồ & lịch sử.
- **`/gioi-thieu` (Giới thiệu & Chính sách Bảo hành)**.

## Hướng dẫn chỉnh sửa nhanh

1. **Đổi link Zalo / Facebook Messenger / Tên thương hiệu**: sửa tại `src/data/siteConfig.ts`.
2. **Sửa giá hoặc thêm sản phẩm số mới**: sửa mảng `PRODUCTS` tại `src/data/products.ts`.
3. **Thêm công cụ tiện ích mới**:
   - Tạo thư mục component trong `src/features/<ten-cong-cu>/`.
   - Khai báo thêm 1 mục vào mảng `TOOLS` tại `src/registry/tools.tsx` với `status: 'ready'`.

## Lệnh chạy & Build

```bash
npm install
npm run dev      # Chạy thử tại http://localhost:5173
npm test         # Chạy kiểm thử Vitest
npm run build    # Xuất gói tĩnh kèm .htaccess ra thư mục dist/
```
