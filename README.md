# Robot AI Mecanum 3D Studio

Mô hình 3D tỉ lệ 1:1 (mm) của robot AI bánh Mecanum: tách rời từng linh kiện, lắp từng bước, xem đi dây bên trong, sơ đồ nguyên lý và lái thử.

- [Kế hoạch phát triển Mini và Mini Pro từ V1.1 đến V2.2](ROADMAP.md)
- **Mở trên web:** https://mrdinhhoa.github.io/RobotAIMini/
- **Bản chạy không cần mạng (1 file HTML):** https://mrdinhhoa.github.io/RobotAIMini/robot_mecanum_3d_studio.html
- **Bắt đầu từ số 0:** [THIET_KE_BAN_NHO_NHAT.md](THIET_KE_BAN_NHO_NHAT.md): robot 100 × 110 × 57 mm, danh sách mua, vị trí lắp, nối dây
- **Nối dây:** [sơ đồ nguyên lý](docs/so_do_nguyen_ly.svg) và [danh sách 62 sợi dây](docs/danh_sach_day.md)
- **Bản lớn Ø60 / Ø80:** [THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md](THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md)

## Tự thiết kế

Mở [Mini](https://mrdinhhoa.github.io/RobotAIMini/?xe=48&xem=design) hoặc [Mini Pro](https://mrdinhhoa.github.io/RobotAIMini/?xe=pro&xem=design) bằng nút **Thiết kế**. Mỗi phiên bản có một bản lưu tự động trên trình duyệt. Dùng **Xuất JSON** và **Nhập JSON** để lưu nhiều phương án hoặc chuyển máy.

### Lắp thử trong 3D

1. **Linh kiện** — Chọn một tầng để dễ lấy bo bị che. Chạm vào linh kiện rồi kéo theo XZ. Chọn **Nâng hạ Y** để kéo lên xuống hoặc **Xoay linh kiện** để kéo ngang, mỗi nấc xoay 90° quanh trục đứng. Có thể nhập tọa độ tâm theo mm. Đổi tầng sẽ đặt lại Y theo mặt gá mặc định. Kéo nền để xoay góc nhìn hoặc chọn **Xoay cảnh** để tránh di chuyển linh kiện. Hai mũi tên dùng để hoàn tác và làm lại.
2. **Đi dây** — Bật **Kéo dây**, chọn hai bo A và B rồi kéo từ nhãn hoặc chấm của một chân tới chân đích. Thả đúng chân sẽ tạo dây. Để thao tác từng đầu, dùng **Chân A** và **Chân B**, sau đó chọn **Tạo dây** hoặc **Đổi hai đầu**. Màu đỏ chỉ nguồn, đen chỉ mát hoặc cực âm, xanh chỉ tín hiệu. Tắt **Kéo dây** để chỉnh đường đi. Chạm đoạn dây để thêm điểm uốn. Kéo chấm theo XZ hoặc dùng **Nâng hạ Y**. Khi dời bo, đầu dây đi theo bo và các điểm uốn giữ nguyên. **Nối thẳng** bỏ điểm uốn của dây đã chọn.
3. **Khung** — Chỉnh hình dạng, kích thước và bề dày. **Ôm bố cục** tính khung chữ nhật cùng tâm với khe hở 1 mm quanh linh kiện, không tính bánh. Đáy bắt đầu ở độ cao 12 mm, chiều cao khung đo từ mặt đất đến mặt nắp. Kiểm tra cả các linh kiện nằm dưới đáy. Chọn **Mọi tầng**, xem với vỏ trong, mở nắp, đóng vỏ hoặc ẩn vỏ. Có thể chuyển sang bản vẽ 2D bất kỳ lúc nào.

### Kiểm tra trước khi đấu

Mũi tên ở chân cho biết hướng thoát dây. Điểm uốn của dây mới bắt đầu cách mỗi chân 3 mm và có thể chỉnh riêng. Trong **Vị trí và hướng ra dây**, nhập số đo thực nếu module khác với [mẫu tham chiếu](docs/mini-pro.md#điểm-đấu-dây-trong-thiết-kế-3d). Dây cũ giữ các điểm uốn đã lưu.

Ứng dụng chặn đường nối sai nguồn theo sơ đồ mẫu, gồm chập nguồn với mát, nối hai đường áp khác nhau hoặc nối nguồn vào chân tín hiệu. Cảnh báo cho bản nhập cũng xuất hiện trong danh sách kiểm tra. Ứng dụng chưa kiểm tra dòng điện, chế độ GPIO, tương thích tín hiệu, đầu ra đấu nhau hay thứ tự dây thực trên module.

### Xuất thân và nắp

STL chứa bề mặt 3D của từng chi tiết. Trong **Khung**, tải thân và nắp riêng rồi mở trong phần mềm in 3D với đơn vị mm. Mặt đáy của mỗi tệp nằm ở Z = 0. Dùng JSON để lưu thiết kế có thể sửa tiếp, gồm cả dây và vị trí linh kiện.

Thân và nắp là mẫu thử kích thước, chưa có trụ gá, chốt giữ, lỗ thông âm hoặc tấm đỡ các tầng. Ứng dụng chiếu vị trí trục bánh, LCD, công tắc, giắc sạc, camera và cảm biến khoảng cách lên các mặt phẳng phù hợp. Lỗ chồng nhau, quá sát mép hoặc trên thành cong có thể bị bỏ qua. Xem danh sách lỗ thiếu trước khi in. Cần đo và kiểm tra vị trí các lỗ thực tế.

Cảnh báo dựa trên hộp bao và đường tâm dây. Dây đi qua vùng trống trên bo hoặc qua lỗ đã khoét vẫn có thể bị báo. Chưa mô phỏng độ nghiêng khi kiểm tra, bán kính uốn, gá lắp hoặc chuyển động bánh. Mini Pro dùng vị trí chân ước tính và nút phân phối nguồn ảo. Kiểm tra đấu nối, dòng tải và kích thước trên phần cứng trước khi lắp. Mô phỏng lái và sơ đồ gốc giữ nguyên.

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
