# Thiết kế robot AI Mecanum bản nhỏ nhất (bánh Ø48, motor N20)

Bản này dành cho người bắt đầu từ số 0, chưa mua linh kiện. Mọi số đo tính bằng mm, lấy từ `src/compactSpecs.js`, cùng nguồn với mô hình 3D. Xem mô hình: mở web, mục **Loại bánh Mecanum** chọn **Ø48**.

## 1. Kích thước

| Thông số | Bản nhỏ nhất (Ø48) | Bản Ø60 để so sánh |
|---|---|---|
| Thân vỏ (dài × rộng × cao) | **146 × 88 × 84** | 220 × 156 × 126 |
| Phủ ngoài 4 bánh | **146 × 145** | 220 × 230 |
| Khoảng sáng gầm | 12 | 18 |
| Trục cơ sở (trước tới sau) | 96 | 154 |
| Tâm bánh trái tới tâm bánh phải | 119.5 | 200 |

**Vì sao không nhỏ hơn được nữa?** Với bộ linh kiện này:

- Chiều dài bị khóa bởi pin 18650 dài 77 nằm giữa hai cặp motor, cộng cảm biến ở mũi và công tắc ở đuôi.
- Chiều rộng bị khóa bởi khoang pin 47 cộng hai mạch lái motor hai bên.
- Chiều cao bị khóa bởi ESP32-S3 cao 19 (cả chân cắm), loa và màn hình.

Muốn nhỏ hơn phải bỏ bớt chức năng (loa, màn hình) hoặc đổi sang pin LiPo dẹt.

## 2. Danh sách cần mua

| # | Linh kiện | SL | Khi mua cần đúng |
|---|---|---|---|
| 1 | Bánh Mecanum Ø48 | 4 | **2 trái + 2 phải**, rộng 25–25.5 |
| 2 | Khớp nối bánh Ø48, lỗ trục **3 mm** | 4 | Có vít hãm. Chọn loại dài 24; loại dài 30.5 sẽ thò ra ngoài bánh |
| 3 | Motor GA12-N20 **6 V, khoảng 200 vòng/phút** | 4 | Trục chữ D Ø3 × 10. Dòng kẹt dưới 1 A; tránh loại "HP" dòng kẹt 1.6 A |
| 4 | Ke bắt motor N20 + vít M2 | 4 | |
| 5 | Mạch lái motor DRV8833 loại mini | 2 | Cỡ khoảng 18.5 × 16 |
| 6 | ESP32-S3-Zero (Waveshare) | 1 | 23.5 × 18. Lái motor, nhận tay cầm Xbox |
| 7 | ESP32-S3 N16R8, 2 cổng USB-C | 1 | Cỡ khoảng 58 × 28. Chạy Xiaozhi AI |
| 8 | OLED 1.3" I2C | 1 | Mạch 35.4 × 34 |
| 9 | Mic INMP441 | 1 | Bản tròn Ø14 |
| 10 | Ampli MAX98357A | 1 | |
| 11 | Loa 2828 (28 × 28) | 1 | 4 hoặc 8 Ω, 2–3 W |
| 12 | Cảm biến siêu âm HC-SR04 | 1 | |
| 13 | Hạ áp mini MP1584EN | 1 | 22 × 17 |
| 14 | Pin 18650 + khay 2 viên | 2 + 1 | Pin chính hãng, cả khay dài tối đa 77 |
| 15 | Mạch BMS 2S | 1 | Từ 5 A trở lên |
| 16 | Sạc 2S **8.4 V** + giắc DC 5.5 × 2.1 | 1 bộ | Không dùng adapter 9 V hay 12 V |
| 17 | Công tắc bập bênh nhỏ | 1 | Thân khoảng 13 × 9 |
| 18 | Trụ đồng M3 × 12, vít M3 | 4 | |
| 19 | Điện trở 1 kΩ và 2 kΩ | 1 + 1 | Chia áp cho chân Echo |
| 20 | Mica 2.5 hoặc nhựa in 3D, dây, đầu cắm | | |

Nên mua mục 1–5 trước, lắp thử xe chạy được rồi mới mua phần AI. Kích thước module giữa các nhà bán lệch nhau 1–2 mm: **đo đồ thật trước khi in vỏ**.

## 3. Chi tiết cắt và in

| Chi tiết | Kích thước | Ghi chú |
|---|---|---|
| Tấm tầng 1 | 124 × 82.4 × 2.5 | Khoét 83 × 47 cho pin. Tâm lỗ khoét lệch 8.4 về phía trước so với tâm tấm |
| Tấm tầng 2 | 130 × 82.4 × 2.5 | |
| Khoang pin | 83 × 47, đáy dày 2.8 | Treo dưới tầng 1 |
| 2 vách sườn | 141 × 39 × 2.4 | 2 lỗ 12.7 × 10.7 cho motor, tâm cao 24, cách nhau 96 |
| Vòm nóc | Rộng 88, vách 2.4, bo R13 | Lỗ loa trên nóc |
| Mũi trước | 88 × 27 × 2.4 | 2 lỗ Ø16.8, tâm cách nhau 26, cao 28 |
| Mặt nạ | 88 × 45.7 × 2.4, ngửa 10° | Ô màn hình 32 × 19, lỗ mic Ø2.8 |
| Tấm sau | 88 × 72 × 2.4 | Lỗ USB, công tắc, sạc, khe thoáng |

Dung sai in 0.35 mỗi khe. Vách 2.4 là 6 đường in với đầu phun 0.4.

## 4. Vị trí linh kiện

Gốc tọa độ là mặt sàn, giữa xe. X ngang, Y cao, Z dọc (dương về phía mặt robot). X âm là bên trái **khi đứng trước nhìn vào mặt robot**.

| Linh kiện | Dài × rộng × cao | X / Y / Z (tâm) | Nơi lắp |
|---|---|---|---|
| Bánh Ø48 | 48 × 25.5 × 48 | ±59.8 / 24 / ±48 | Ngoài vỏ |
| Motor N20 | 12 × 24 × 10 | ±32 / 24 / ±48 | Dưới tầng 1, nằm ngang |
| Pin 2S + BMS | 77 × 41 × 25 | 0 / 27.5 / 0 | Khoang pin |
| DRV8833 (×2) | 18.5 × 16 × 5 | ±32.4 / 35.5 / 4 | Tầng 1, hai bên pin |
| MP1584EN | 17 × 22 × 5 | 0 / 35.5 / -53 | Tầng 1, phía sau |
| Công tắc | 14 × 13 × 9 | -26 / 37.5 / -63.5 | Tấm sau |
| Giắc sạc | 14 × 11 × 11 | 26 / 38.5 / -63.5 | Tấm sau |
| HC-SR04 | 17 × 45 × 20 | 0 / 28 / 64 | Mũi trước |
| ESP32-S3-Zero | 23.5 × 18 × 8 | -25 / 51.5 / -58.5 | Tầng 2, USB ra sau |
| ESP32-S3 N16R8 | 58 × 28 × 19 | 24 / 57 / -41 | Tầng 2, USB ra sau |
| MAX98357A | 18 × 19 × 10 | -25 / 52.5 / -18 | Tầng 2 |
| OLED 1.3" | 9 × 35.4 × 34 | 0 / 60.8 / 65.1 | Sau mặt nạ, ngửa 10° |
| Mic INMP441 | 11 × 14 × 14 | -30 / 65 / 64 | Sau lỗ mic |
| Hộp loa | 32 × 32 × 16 | 0 / 73.3 / 14 | Sát nóc |
| Trụ đồng M3 × 12 (×4) | | ±37.5 / 39 / ±47 | Tầng 1 lên tầng 2 |

Khe hở quan trọng: bánh tới vỏ 3, motor tới tầng 1 là 1.5, trên DRV8833 là 7, ăng-ten tới linh kiện gần nhất 12.

## 5. Nối dây

**Nguồn:** Pin 2S → BMS → công tắc → chia 2 đường: (a) thẳng vào VM của hai DRV8833, (b) qua MP1584EN ra 5.0 V cho hai ESP32, HC-SR04, MAX98357A. OLED và mic lấy 3.3 V từ ESP32-S3 N16R8. **Tất cả GND nối chung.**

**ESP32-S3-Zero (lái xe).** Trái/phải ở bảng này tính theo thân robot, như người ngồi trên xe.

| Chân | Nối tới |
|---|---|
| GPIO 1, 2 | DRV8833 số 1: IN1, IN2 (bánh trước trái) |
| GPIO 4, 5 | DRV8833 số 1: IN3, IN4 (bánh sau trái) |
| GPIO 6, 7 | DRV8833 số 2: IN1, IN2 (bánh trước phải) |
| GPIO 8, 9 | DRV8833 số 2: IN3, IN4 (bánh sau phải) |
| GPIO 10 | HC-SR04 Trig |
| GPIO 11 | HC-SR04 Echo, **qua cầu chia 1 kΩ / 2 kΩ** |
| GPIO 12, 13 | TX, RX nối chéo sang ESP32-S3 N16R8 |
| 3V3 | Chân EEP / SLEEP của hai DRV8833 |

**ESP32-S3 N16R8 (Xiaozhi AI).** Theo sơ đồ bản "bread compact" của Xiaozhi; đối chiếu lại với đúng phiên bản firmware bạn nạp.

| Chân | Nối tới |
|---|---|
| GPIO 4, 5, 6 | INMP441: WS, SCK, SD |
| GPIO 7, 15, 16 | MAX98357A: DIN, BCLK, LRC |
| GPIO 41, 42 | OLED: SDA, SCL |
| GPIO 17, 8 | TX, RX nối chéo sang ESP32-S3-Zero |

## 6. Thứ tự làm

1. Chỉnh MP1584EN ra đúng **5.0 V** bằng đồng hồ đo **trước khi** nối vào mạch nào.
2. Bắt 4 motor và khoang pin dưới tầng 1, gắn hai DRV8833.
3. Gắn bánh. **Nhìn từ trên xuống, con lăn 4 bánh tạo thành chữ X**, sai thì xe không trượt ngang được.
4. Kê xe hở sàn, thử từng motor. Bánh quay ngược thì đổi hai dây của motor đó.
5. Chạy thử trên sàn phẳng bằng tay cầm.
6. Lắp tầng 2 và phần AI, thử riêng, rồi mới nối UART giữa hai mạch.
7. Đo lại linh kiện thật, in vỏ, chụp vỏ từ trên xuống.

## 7. Giới hạn cần biết

- **Chỉ chạy tốt trên sàn phẳng.** Gầm 12 mm, không qua được bậc cửa hay thảm dày.
- **Motor 6 V dùng pin 8.4 V:** giới hạn PWM tối đa khoảng 70%.
- **Khe motor tới tầng 1 chỉ 1.5 mm:** không luồn dây qua đây, dùng ke thấp hoặc ke in 3D.
- **Chưa ai lắp thật bản này.** Mô hình đã kiểm tra không có chi tiết nào đè lên nhau, nhưng chưa tính chỗ cho đầu cắm và bó dây. Nên hàn dây trực tiếp thay vì dùng dây cắm.
- Vỏ **chưa có file in STL**, chưa có tai bắt ốc và lỗ vít.
