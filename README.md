# Robot AI Mecanum 3D Studio

Mô hình 3D tỉ lệ 1:1 (mm) của robot AI bánh Mecanum: tách rời từng linh kiện, lắp từng bước, xem đi dây bên trong, sơ đồ nguyên lý và lái thử.

- **Mở trên web:** https://mrdinhhoa.github.io/RobotAIMini/
- **Bản chạy không cần mạng (1 file HTML):** https://mrdinhhoa.github.io/RobotAIMini/robot_mecanum_3d_studio.html
- **Bắt đầu từ số 0:** [THIET_KE_BAN_NHO_NHAT.md](THIET_KE_BAN_NHO_NHAT.md): robot 100 × 110 × 57 mm, danh sách mua, vị trí lắp, nối dây
- **Nối dây:** [sơ đồ nguyên lý](docs/so_do_nguyen_ly.svg) và [danh sách 62 sợi dây](docs/danh_sach_day.md)
- **Bản lớn Ø60 / Ø80:** [THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md](THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md)

## Dùng trên điện thoại và máy tính bảng

Mở địa chỉ web ở trên bằng Chrome (Android) hoặc Safari (iPhone, iPad). Để dùng như ứng dụng, toàn màn hình và chạy được khi mất mạng:

- **Android:** bấm **Cài ứng dụng** trong trang, hoặc menu ⋮ của Chrome → **Thêm vào màn hình chính**.
- **iPhone, iPad:** nút Chia sẻ → **Thêm vào MH chính**.

Trên điện thoại, năm chế độ xem nằm ở thanh dưới cùng (cầm ngang thì ở cạnh trái). Nút danh sách ở góc mở bảng thông tin. Máy yếu thì chọn **Chất lượng hình: Tiết kiệm** trong bảng đó.

## Điều khiển

| Thao tác | Bàn phím | Cảm ứng | Tay cầm Xbox |
|---|---|---|---|
| Di chuyển | W A S D hoặc phím mũi tên | Cần tròn bên trái | Cần trái |
| Xoay thân | Q / E | Nút ↺ ↻ | Cần phải |
| Dừng khẩn cấp | Phím cách | Nút đỏ | Nút B |

Trái/phải tính theo thân robot. Chọn góc nhìn **Sau xe (lái)** để lái thuận tay.

## Các chế độ xem

- **Robot:** xem kích thước, soi vỏ, lái thử.
- **Tách rời:** mọi linh kiện bung ra kèm nhãn. Bấm một linh kiện để xem riêng.
- **Lắp từng bước:** 18 bước từ khay đáy tới lắp bánh, gồm cả thứ tự hàn dây. Dây mát GND có hai bước riêng.
- **Đi dây bên trong:** đủ 62 sợi dây đúng đường đi, cỡ dây và màu. Kéo **Tách lớp** để tách ba lớp đáy, mạch, nóc ra xa nhau; bật tắt từng lớp; bấm một sợi hoặc một linh kiện để làm nổi.
- **Sơ đồ nguyên lý:** dây mát GND vẽ nét đen đậm, đúng thứ tự nối từ P− của BMS. Mọi linh kiện vẽ cùng một tỉ lệ thật, có ghi kích thước và vị trí từng chân; in khổ A3 thì to đúng bằng đồ thật. Bấm vào linh kiện để xem thông số và bảng chân; kéo để di chuyển, chụm hoặc cuộn để phóng to, tải về dạng SVG.

Nút **Xem đường mát GND** ở hai chế độ cuối làm nổi riêng dây mát và liệt kê từng sợi theo thứ tự.

Nút **Ẩn bảng bên** và **Toàn màn hình** ở góc phải cho khung nhìn rộng nhất.

Bốn chế độ sau dùng dữ liệu của Mini Ø48 hoặc Mini Pro. Mở thẳng một cấu hình bằng `?xe=48|60|80|pro` và `?xem=explode|build|wiring|schematic`.

## Lệnh cho người phát triển

```bash
npm install
npm run dev            # chạy thử tại http://localhost:5173
npm test               # kiểm tra va chạm linh kiện, dây và sơ đồ điện
npm run route          # tính lại đường đi dây, sơ đồ và danh sách dây sau khi đổi bố trí
npm run build:single   # tạo dist/ và bản 1 file HTML
```

Đưa lên web: chỉ cần push lên `main`. GitHub tự chạy `npm test`, build rồi cập nhật trang (`.github/workflows/pages.yml`, xem ở tab Actions). Test lỗi thì trang cũ giữ nguyên.

Test E2E cần Python 3.12, `pip install playwright pillow` và Google Chrome:

```bash
npm run build:single && npm run preview
python tests/e2e/run_e2e.py --url "http://localhost:4173/?xe=60"
```

Đặt `E2E_GPU=1` để chạy bằng GPU thật, nhanh hơn nhiều so với mặc định.

## Ghi chú kỹ thuật

- **Trái/phải:** tên bánh trong `src/robotSpecs.js` và vị trí linh kiện là nhìn từ trước mặt robot. Điều khiển và PWM trong `src/main.js` là theo thân robot, nên `main.js` đổi chéo bánh khi quay mô hình.
- **Nguồn số đo:** `src/robotSpecs.js` (Ø60, Ø80) và `src/compactSpecs.js` (Ø48). Đổi số đo thì chạy `npm run route` rồi `npm test`.
- **Nối dây:** `src/wiring.js` là nguồn duy nhất cho mô hình đi dây, sơ đồ nguyên lý và danh sách dây.
- **Ảnh tham chiếu kiểu dáng vỏ:** [docs/reference_shell.png](docs/reference_shell.png)

## Màn hình đã chốt cho bản Ø48

Giữ LCD IPS màu 1.47" ST7789 (SPI, 172 × 320), lắp ngang để hiển thị 320 × 172. Robot giữ kích thước 100 × 110 × 57 mm.

## Việc có thể làm tiếp

1. **Kiểm tra màn hình thật.** Đối chiếu kích thước mạch 38.5 × 22 mm và vị trí 8 chân với mô hình. Thử hiển thị ngang trên Xiaozhi theo [hướng dẫn bản Ø48](THIET_KE_BAN_NHO_NHAT.md).
2. **Hoàn thiện vỏ để in 3D.** Thêm tai bắt ốc, ngàm cài và lỗ vít rồi xuất STL/STEP.
3. **Thử trên máy thật:** điện thoại, Galaxy Tab S10 FE, tay cầm Xbox và khóa Gemini.
4. **In thử sơ đồ** bằng nút **In đúng cỡ (A3)** rồi đo lại thước 50 mm trên giấy.

## Bản Mini Pro

Bấm **Mini Pro** trong ứng dụng để xem vỏ, ba tầng linh kiện, các bước lắp và đường tín hiệu dự kiến. Kích thước mục tiêu là 114 × 140 × 78 mm. Xem cách bố trí chân và xuất STL tấm gá thử trong [tài liệu Mini Pro](docs/mini-pro.md).
