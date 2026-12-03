/**
 * ============================================================================
 * FEATURE FLAGS (Frontend) — Bật/tắt tính năng KHÔNG cần sửa logic
 * ============================================================================
 * Đổi giá trị các hằng số dưới đây rồi build lại để áp dụng.
 */

/**
 * Bật/tắt tiến trình 4 bước chuẩn của từng lượt xe ở tab Điều Phối Ghép Lệnh:
 *   1. Vào cổng & Cân lần 1 (Weighing.Mass) → 2. Vào kho (InOut MIN)
 *   → 3. Ra kho (InOut MAX) → 4. Cân lần 2 & Ra cổng (Weighing.Tare/Net).
 *
 * - `true` (mặc định): Hiển thị Stepper 4 bước ngay dưới mỗi dòng xe và Timeline chi tiết trong modal.
 * - `false`: Ẩn thanh Stepper 4 bước trên bảng.
 */
export const SHOW_FOUR_STEP_PROGRESS = true;

/**
 * Bật/tắt chế độ "BẢNG DANH SÁCH XE" (bảng phẳng) ở tab Điều Phối Ghép Lệnh.
 *
 * - `false` (mặc định hiện tại): ẨN nút chuyển đổi chế độ trên thanh công cụ; tab Điều Phối
 *   luôn hiển thị DUY NHẤT chế độ "GỘP THEO LỆNH" (danh sách bảng nhóm theo lệnh).
 *   Toàn bộ code của `DispatchTableView.tsx` VẪN ĐƯỢC GIỮ LẠI (không xoá).
 * - `true`: hiện lại nút chuyển đổi để dùng lại giao diện "Bảng Danh Sách Xe".
 */
export const SHOW_DISPATCH_TABLE_VIEW = false;
