# Robot AI Mecanum 3D Studio

Mô hình 3D tỉ lệ 1:1 (mm) của robot AI bánh Mecanum: xem kích thước, soi linh kiện bên trong vỏ, kiểm tra khe hở lắp ráp và lái thử.

- **Mở trên web:** https://mrdinhhoa.github.io/RobotAIMini/
- **Bản chạy không cần mạng (1 file HTML):** https://mrdinhhoa.github.io/RobotAIMini/robot_mecanum_3d_studio.html
- **Tài liệu cắt, in và lắp ráp:** [THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md](THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md)

## Điều khiển

| Thao tác | Bàn phím | Cảm ứng | Tay cầm Xbox |
|---|---|---|---|
| Di chuyển | W A S D hoặc phím mũi tên | Cần tròn bên trái | Cần trái |
| Xoay thân | Q / E | Nút ↺ ↻ | Cần phải |
| Dừng khẩn cấp | Phím cách | Nút đỏ | Nút B |

Trái/phải tính theo thân robot. Chọn góc nhìn **Sau xe (lái)** để lái thuận tay.

## Lệnh cho người phát triển

```bash
npm install
npm run dev            # chạy thử tại http://localhost:5173
npm test               # kiểm tra kích thước và giao cắt vỏ với linh kiện
npm run build:single   # tạo dist/ và bản 1 file HTML
npm run deploy         # build rồi đẩy lên GitHub Pages (nhánh gh-pages)
```

Test E2E cần Python 3.12, `pip install playwright pillow` và Google Chrome:

```bash
npm run build:single && npm run preview
python tests/e2e/run_e2e.py --url http://localhost:4173/
```

Đặt `E2E_GPU=1` để chạy bằng GPU thật, nhanh hơn nhiều so với mặc định.

## Ghi chú kỹ thuật

- **Trái/phải:** tên bánh trong `src/robotSpecs.js` và vị trí linh kiện là nhìn từ trước mặt robot. Điều khiển và PWM trong `src/main.js` là theo thân robot, nên `main.js` đổi chéo bánh khi quay mô hình.
- **Nguồn số đo:** mọi kích thước lấy từ `src/robotSpecs.js`. Đổi số đo thì chạy `npm test` để kiểm tra va chạm.
- **Ảnh tham chiếu kiểu dáng vỏ:** [docs/reference_shell.png](docs/reference_shell.png)

## Việc có thể làm tiếp

- Thử trên Galaxy Tab S10 FE, tay cầm Xbox và khóa Gemini thật.
- Xuất STL/STEP để in 3D: thêm tai bắt ốc, ngàm cài và lỗ vít cho vỏ.
