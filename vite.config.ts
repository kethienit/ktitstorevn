import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base '/' chuẩn cho tên miền gốc trên cPanel (public_html) với nhiều đường dẫn con (/bang-gia, /tinh-so-dien...)
export default defineConfig({
  base: '/',
  plugins: [react()],
});
