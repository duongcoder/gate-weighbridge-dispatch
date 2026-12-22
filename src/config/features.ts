/**
 * ============================================================================
 * FEATURE FLAGS (Frontend) — Bật/tắt tính năng KHÔNG cần sửa logic
 * ============================================================================
 * Đổi giá trị các hằng số dưới đây rồi build lại để áp dụng.
 */

/**
 * Bật/tắt tiến trình 5 bước chuẩn thực tế của từng lượt xe:
 *   1. Cân bì (Weighing.Mass) → 2. Kho (InOut KHO) → 3. Cân tổng (Weighing.Tare/Net)
 *   → 4. Cổng (Bảo vệ) (InOut CONG_BAO_VE) → 5. Cảng (InOut CANG).
 *
 * - `true` (mặc định): Hiển thị Stepper 5 bước và Timeline chi tiết trong modal.
 * - `false`: Ẩn thanh Stepper 5 bước trên bảng.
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
