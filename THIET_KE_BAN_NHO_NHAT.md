# Thiết kế robot AI Mecanum bản nhỏ nhất (bánh Ø48, motor N20)

Bản này dành cho người bắt đầu từ số 0, chưa mua linh kiện. Mọi số đo tính bằng mm, lấy từ `src/compactSpecs.js`, cùng nguồn với mô hình 3D trên web. Nối dây xem [sơ đồ nguyên lý](docs/so_do_nguyen_ly.svg) và [danh sách 62 sợi dây](docs/danh_sach_day.md).

## 1. Kích thước

| Thông số | Bản này | Bản Ø48 trước | Bản Ø60 |
|---|---|---|---|
| Thân vỏ (dài × rộng × cao) | **100 × 54 × 57** | 146 × 88 × 84 | 220 × 156 × 126 |
| Phủ ngoài 4 bánh | **100 × 110** | 146 × 145 | 220 × 230 |
| Khoảng sáng gầm | 12 | 12 | 18 |
| Trục cơ sở (trước tới sau) | 52 | 96 | 154 |
| Tâm bánh trái tới tâm bánh phải | 84.5 | 119.5 | 200 |

Thể tích khối hộp bao ngoài giảm khoảng 65% so với bản Ø48 trước, vẫn đủ chức năng: lái bằng tay cầm, Xiaozhi AI, màn hình, mic, loa, đo khoảng cách.

**Đã thay gì để nhỏ lại:**

| Trước | Bây giờ | Lợi |
|---|---|---|
| Pin 2 × 18650 trong khay (77 × 41 × 25) | 2 viên LiPo dẹt 803040 (42 × 30 × 17) | Hết bị pin khóa chiều dài |
| ESP32-S3 N16R8 (58 × 28) | XIAO ESP32S3 (21 × 17.8) | Bỏ được tầng 2 |
| HC-SR04 (45 × 20 × 17) | VL53L0X (25 × 12 × 4.4) | Mũi xe mỏng hơn 13 |
| Loa 2828 + hộp in | Loa 2030 có sẵn hộp kín (30 × 20 × 5.5) | Thấp hơn 10 |
| OLED 1.3" (35.4 × 34) | LCD màu 1.47" đặt ngang (38.5 × 22) | Thấp hơn 12 mà vùng hiện lớn hơn |
| Mạch có chân cắm | Hàn dây trực tiếp | Thấp hơn khoảng 10 |

**Giới hạn hiện tại:** hai bánh cùng bên chỉ còn cách nhau 4 mm, hai đuôi motor cách nhau 6 mm. Muốn nhỏ nữa phải đổi bánh nhỏ hơn 48 hoặc bỏ bớt chức năng.

## 2. Danh sách cần mua

| # | Linh kiện | SL | Khi mua cần đúng |
|---|---|---|---|
| 1 | Bánh Mecanum Ø48 | 4 | **2 trái + 2 phải**, rộng 25–25.5 |
| 2 | Khớp nối bánh, lỗ trục **3 mm** | 4 | Có vít hãm, dài tối đa 24 |
| 3 | Motor GA12-N20 **6 V, khoảng 200 vòng/phút** | 4 | Thân dài 24, trục chữ D Ø3 × 10. Dòng kẹt dưới 1 A |
| 4 | Mạch lái motor DRV8833 loại mini | 2 | 18.5 × 16, **chưa hàn chân** |
| 5 | ESP32-S3-Zero (Waveshare) | 1 | 23.5 × 18, **loại không hàn chân** |
| 6 | Seeed XIAO ESP32S3 | 1 | 21 × 17.8, 8 MB PSRAM, có ăng-ten rời kèm theo |
| 7 | LCD IPS màu 1.47", 172 × 320, ST7789, SPI | 1 | Mạch 38.5 × 22, 8 chân GND VCC SCL SDA RES DC CS BLK. Chọn loại chân hàn ở cạnh ngắn, chưa hàn chân cắm |
| 8 | Mic INMP441 | 1 | Bản tròn Ø14 |
| 9 | Ampli MAX98357A | 1 | 19 × 18 |
| 10 | Loa 2030 hộp kín, 8 Ω 2 W | 1 | 30 × 20 × 5.5 |
| 11 | Cảm biến VL53L0X (GY-530) | 1 | 25 × 10.7 tới 12 |
| 12 | Hạ áp mini MP1584EN | 1 | 22 × 17 |
| 13 | Diode Schottky SS34, vỏ SMA | 1 | |
| 14 | Pin LiPo 803040, 3.7 V khoảng 1000 mAh | 2 | **Cùng lô**, xả liên tục từ 3 A trở lên, có dây sẵn |
| 15 | Mạch BMS 2S, 5 A trở lên | 1 | Tối đa 41 × 8 × 2.3, có chân BM |
| 16 | Sạc 2S **8.4 V** (CC/CV) + giắc DC tròn nhỏ | 1 bộ | Thân giắc tối đa Ø11 × 12. Không dùng adapter 9 V hay 12 V |
| 17 | Công tắc bập bênh nhỏ | 1 | Thân tối đa 13 × 9 × 12 |
| 18 | Trụ M2 × 18, vít M2 | 4 | |
| 19 | Dây silicone 22 / 26 / 30 AWG | 1.1 / 1.3 / 3.9 m | Đã cộng khoảng 20% hao hụt |
| 20 | Tụ gốm 100 nF, ống co nhiệt, băng xốp 1.5 mm, nhựa in PETG | | 4 tụ |

Nên mua mục 1–5 và 12–16 trước, chạy được xe rồi mới mua phần AI. Kích thước module giữa các nhà bán lệch nhau 1–2 mm: **đo đồ thật trước khi in vỏ**.

## 3. Chi tiết in 3D

| Chi tiết | Kích thước | Ghi chú |
|---|---|---|
| Khay đáy | 95 × 49.3 × 2 | 4 yên motor cao 5, khuyết giữa phía trước cho cảm biến |
| Tấm đỡ mạch | 79.1 × 49.2 × 2 | Khe giữa 29 × 7.2 để luồn dây |
| Vỏ | 100 × 54 × 45, vách 2, bo nóc R10 | Hở đáy. Mỗi bên 2 rãnh rộng 12.7 cho motor. Mặt trước ngửa 10° |

Lỗ trên vỏ: màn hình 33.2 × 18.2, cảm biến 9 × 4.5, mic Ø2.4, cụm lỗ loa trên nóc, 2 lỗ USB 10 × 4.6, công tắc 9.8 × 6.8, giắc sạc Ø8.4, khe thoáng phía sau. Dung sai in 0.35.

## 4. Vị trí linh kiện

Gốc tọa độ là mặt sàn, giữa xe. X ngang, Y cao, Z dọc (dương về phía mặt robot). X âm là bên trái **khi đứng trước nhìn vào mặt robot**, tức là bên phải của chính xe.

| Linh kiện | Dài × rộng × cao | X / Y / Z (tâm) | Nơi lắp |
|---|---|---|---|
| Bánh Ø48 (×4) | 48 × 25.5 × 48 | ±42.3 / 24 / ±26 | Ngoài vỏ |
| Motor N20 (×4) | 12 × 24 × 10 | ±15 / 24 / ±26 | Yên trên khay đáy |
| Pin 2S | 30 × 42 × 17 | 0 / 22.5 / 0 | Giữa hai cặp motor |
| BMS | 2.3 × 41 × 8 | 0 / 24 / 34.7 | Dựng đứng trước motor |
| Công tắc | 12 × 13 × 9 | -12 / 23 / -42 | Mặt sau |
| Giắc sạc | 12 × 11 × 11 | 12 / 23 / -42 | Mặt sau |
| ESP32-S3-Zero | 23.5 × 18 × 5.9 | -13.5 / 37 / -36 | Tấm đỡ mạch, USB ra sau |
| XIAO ESP32S3 | 21 × 17.8 × 5.9 | 13.5 / 37 / -37.3 | Tấm đỡ mạch, USB ra sau |
| DRV8833 (×2) | 18.5 × 16 × 4 | ±9.5 / 36 / -5 | Tấm đỡ mạch |
| MP1584EN | 22 × 17 × 5.7 | -11.5 / 36.9 / 18 | Tấm đỡ mạch |
| MAX98357A | 19 × 18 × 3.9 | 11.5 / 36 / 18 | Tấm đỡ mạch |
| LCD 1.47" | 4 × 38.5 × 22 | 1.4 / 40.3 / 40.7 | Sau mặt trước, đặt ngang, hàng chân về phía XIAO |
| VL53L0X | 4.4 × 25 × 12 | 0 / 19.3 / 44.2 | Sau mặt trước |
| Loa 2030 | 20 × 30 × 5.5 | 0 / 52.3 / -5 | Dán dưới nóc |
| Mic INMP441 | 14 × 14 × 3 | 0 / 53.5 / 26 | Dán dưới nóc |

Khe hở quan trọng: bánh tới vỏ 2.5, pin tới tấm đỡ mạch 1, khoang đi dây giữa các mạch và loa 9.6.

## 5. Nối dây

Trái/phải ở phần này tính theo thân xe, như người ngồi trên xe.

**ESP32-S3-Zero (lái xe)**

| Chân | Nối tới |
|---|---|
| GP1, GP2, GP4, GP5 | DRV8833 phải: IN1, IN2, IN3, IN4 |
| GP7, GP8, GP9, GP10 | DRV8833 trái: IN1, IN2, IN3, IN4 |
| GP6, GP11 | VL53L0X: SDA, SCL |
| GP12 (TX), GP13 (RX) | XIAO: D7, D6 |
| 3V3 | VL53L0X VIN, chân EEP của hai DRV8833 |

Ở mỗi DRV8833, OUT1 và OUT2 là motor trước, OUT3 và OUT4 là motor sau. Không dùng GP3 vì chân này ảnh hưởng lúc khởi động.

**XIAO ESP32S3 (Xiaozhi AI)**

| Chân | GPIO | Nối tới |
|---|---|---|
| D0, D1, D3 | 1, 2, 4 | INMP441: WS, SCK, SD |
| D10, D9, D8 | 9, 8, 7 | MAX98357A: DIN, BCLK, LRC |
| D4, D5, D2 | 5, 6, 3 | LCD: SDA, SCL, DC |
| D6 (TX), D7 (RX) | 43, 44 | ESP32-S3-Zero: GP13, GP12 |
| 3V3 | | LCD VCC, INMP441 VDD |

Hàn cầu dây ngắn ngay tại linh kiện: LCD **CS với GND**, **RES và BLK với VCC**; INMP441 **L/R với GND**.

**Mát chung GND**

Vỏ nhựa không dẫn điện nên mát đi hoàn toàn bằng dây, không nối vào khung. Điểm gốc là **P− của BMS**, không phải B− của pin.

| Nhánh | Thứ tự nối | Cỡ dây |
|---|---|---|
| Giắc sạc | P− → cực âm giắc sạc | 22 AWG |
| Motor | P− → MP1584EN IN− → DRV8833 phải → DRV8833 trái | 22 AWG |
| Điều khiển | MP1584EN OUT− → XIAO → ESP32-S3-Zero → VL53L0X | 26 AWG, đoạn cuối 30 AWG |
| Âm thanh, màn hình | MP1584EN OUT− → MAX98357A → INMP441 → LCD | 26 AWG, hai đoạn cuối 30 AWG |

IN− và OUT− nối sẵn với nhau trên MP1584EN. Không nối chân loa hay dây motor xuống GND. Trước khi cắm pin, đo thông mạch từ P− tới chân GND của từng mạch.

**Xiaozhi chưa có cấu hình sẵn cho đúng bộ này.** Khi biên dịch, lấy board `bread-compact-wifi-lcd`, chọn màn `ST7789 172*320` và phân vùng flash 8 MB, rồi sửa `config.h`: các chân theo bảng trên; `DISPLAY_CS_PIN`, `DISPLAY_RST_PIN`, `DISPLAY_BACKLIGHT_PIN` đặt `GPIO_NUM_NC`. Màn đặt ngang nên đổi thành rộng 320, cao 172, `DISPLAY_SWAP_XY true`, `DISPLAY_OFFSET_X 0`, `DISPLAY_OFFSET_Y 34`; hình bị lật thì đổi `DISPLAY_MIRROR_X` hoặc `DISPLAY_MIRROR_Y`. Phần này chưa thử trên mạch thật.

## 6. Thứ tự làm

Web có chế độ **Lắp từng bước** với 18 bước có hình. Các mốc cần nhớ:

1. Hàn dây motor **trước khi** đặt pin.
2. Chỉnh MP1584EN ra **5.3 V** đo tại OUT+ trước khi nối các mạch 5 V. Diode SS34 làm điện áp còn khoảng 5 V.
3. Nạp chương trình lái và thử 4 motor khi vỏ còn mở. Bánh quay ngược thì đổi hai dây của motor đó.
4. Thử mic, loa, màn hình, cảm biến rồi mới chụp vỏ.
5. Lắp bánh sau cùng. **Nhìn từ trên xuống, con lăn 4 bánh tạo thành chữ X.**

## 7. An toàn và giới hạn

- **Pin LiPo không được chập, đâm thủng, ép chặt.** Sạc khi tắt công tắc, có người trông.
- **Tắt công tắc trước khi cắm USB** để nạp chương trình.
- **Motor 6 V dùng pin 8.4 V:** giới hạn PWM tối đa khoảng 70%.
- **Chỉ chạy tốt trên sàn phẳng.** Gầm 12 mm. Trục cơ sở ngắn nên tăng tốc từ từ để xe không chúi.
- **Cần tay nghề hàn khá:** 124 mối hàn trong khoang 96 × 50. Người mới nên ráp thử trên bàn trước khi cho vào vỏ.
- **Chưa ai lắp thật bản này.** Mô hình đã kiểm tra linh kiện không đè lên nhau và dây không xuyên qua linh kiện, nhưng chưa tính phần dây dư 60 mm gấp trong nóc.
- Vỏ **chưa có file in STL**, chưa có ngàm cài và lỗ vít.
