# Thiết kế khung vỏ và bố trí linh kiện robot AI Mecanum

Tài liệu dùng để cắt, in 3D và lắp robot. Mọi số đo tính bằng mm và lấy từ `src/robotSpecs.js`, cùng nguồn với mô hình 3D trên web.

## 1. Quy ước

- Gốc tọa độ nằm trên mặt sàn, ngay tâm xe. **X** là ngang, **Y** là cao, **Z** là dọc (dương về phía mặt robot).
- **Vị trí linh kiện:** "trái/phải" là khi bạn **đứng trước, nhìn vào mặt robot**. X âm là bên trái.
- **Bánh xe và đấu dây motor:** "trái/phải" là **theo thân robot**, như người ngồi trên xe nhìn về trước. Bánh FL (trước trái) vì vậy nằm ở phía X dương.
- Kích thước ghi theo thứ tự dài (dọc Z) × rộng (ngang X) × cao (Y).

## 2. Kích thước tổng thể

| Thông số | Bánh Ø60, motor TT | Bánh Ø80, JGA25-370 |
|---|---|---|
| Thân vỏ | 220 × 156 × 126 | 220 × 156 × 136 |
| Kể cả nẹp hông cam | 220 × 164 | 220 × 164 |
| Phủ ngoài 4 bánh | 220 × 230 | 220 × 246 |
| Khoảng sáng gầm | 18 | 26 |
| Trục cơ sở (trục trước tới trục sau) | 154 | 154 |
| Mặt trên tầng 1 | Y = 45 | Y = 58 |
| Mặt trên tầng 2 | Y = 67 | Y = 80 |
| Lòng trong (dài × rộng × cao) | 214.4 × 150.4 × 102.4 | 214.4 × 150.4 × 104.4 |

Chiều dài thân đổi được từ 180 đến 280. Trục cơ sở luôn bằng chiều dài trừ 66. Số liệu vị trí ở mục 4 áp dụng cho chiều dài 220.

## 3. Chi tiết cần cắt và in

| Chi tiết | Kích thước | Ghi chú |
|---|---|---|
| Tấm tầng 1 | 214.4 × 150.4 × 2.5 | Khoét giữa 83 × 47 cho khoang pin, bo góc R4 |
| Tấm tầng 2 | 206.4 × 146.4 × 2.5 | Khoan lỗ trụ đồng và lỗ luồn dây |
| Khoang pin hạ thấp | 83 × 47, đáy dày 2.8 | Treo dưới tầng 1 |
| Trụ đồng | M3 × 19.5, 4 cái | Tâm tại X = ±72, Z = ±100 |
| Vòm vỏ | Vách 2.8, bo nóc R18 | Hở đáy, chụp từ trên xuống |
| Mặt nạ trước | 152 × 59, nghiêng ngửa 10° | Viền cam, mặt đen nhám, kính khói |
| Tấm mũi dưới | 154 rộng | 2 lỗ Ø16.8 cho HC-SR04, tâm cách nhau 26 |
| Tấm sau | 149.4 rộng | Lỗ USB, công tắc, sạc, khe tản nhiệt |
| Vách sườn dưới | Dày 2 | Lỗ trục motor Ø14 (TT) hoặc Ø25 (JGA25-370) |
| Hộp loa | 32 × 32 × 16 | In liền, kín 5 mặt, hở lên lưới loa |

Trụ đồng 19.5 không phải cỡ bán sẵn. Dùng trụ M3 × 20 và mài bớt 0.5, hoặc in ống lót đúng cỡ.

### Thông số in FDM gợi ý

- Dung sai lắp ghép **0.35** (trong khoảng 0.3–0.4) cho mỗi khe trượt, lỗ linh kiện.
- Vách dày **2.8**, tức 7 đường in với đầu phun 0.4.
- Lớp in 0.2, độ đặc 20–25%. Phần gần LM2596 và motor nên dùng PETG vì chịu nhiệt tốt hơn PLA.
- In thử một góc vỏ và một lỗ HC-SR04 trước khi in cả bộ.

## 4. Vị trí linh kiện (chiều dài 220)

Cột tọa độ là **tâm** linh kiện theo X / Y / Z.

| Linh kiện | Kích thước | Ø60: X / Y / Z | Ø80: X / Y / Z | Nơi lắp |
|---|---|---|---|---|
| Pin 2S 18650 + BMS | 77 × 41 × 25 | 0 / 33.5 / 0 | 0 / 41.5 / 0 | Khoang pin, giữa xe |
| TB6612FNG số 1 | 20.3 × 20.3 × 15 | -52 / 52.5 / 34.6 | -52 / 65.5 / 34.6 | Tầng 1, sườn trước |
| TB6612FNG số 2 | 20.3 × 20.3 × 15 | 52 / 52.5 / -34.6 | 52 / 65.5 / -34.6 | Tầng 1, sườn sau |
| Hạ áp LM2596S | 21 × 43 × 17 | 0 / 53.5 / -82 | 0 / 66.5 / -82 | Tầng 1, cạnh khe tản nhiệt sau |
| Công tắc nguồn | 14 × 15 × 16 | -46 / 53 / -100 | -46 / 66 / -100 | Tấm sau |
| Giắc sạc | 16 × 14 × 14 | 46 / 53 / -100 | 46 / 66 / -100 | Tấm sau |
| HC-SR04 | 17 × 45 × 20 | 0 / 32 / 100.5 | 0 / 41 / 100.5 | Mũi trước |
| ESP32 WROOM-32 | 54 × 28 × 19 | -26 / 76.5 / -71 | -26 / 89.5 / -71 | Tầng 2, USB quay ra sau |
| ESP32-S3 N16R8 | 58 × 28 × 19 | 26 / 76.5 / -69 | 26 / 89.5 / -69 | Tầng 2, USB quay ra sau |
| OLED 1.3" I2C | 14 × 35.4 × 34 | 0 / 95 / 99 | 0 / 106 / 99 | Sau mặt nạ, nghiêng 10° |
| Mic INMP441 | 11 × 14 × 14 | -40 / 106 / 99 | -40 / 116 / 99 | Sau lỗ mic Ø2.8 |
| Loa 2828 | 28 × 28 × 11 | 0 / 115.2 / 12 | 0 / 125.2 / 12 | Trong hộp loa trên nóc |
| Ampli MAX98357A | 18 × 19 × 10 | 0 / 117.2 / -15 | 0 / 127.2 / -15 | Giá sát sau hộp loa |

Đổi chiều dài thì mở web, kéo thanh **Chiều dài khung** và xem mục **Kiểm tra khe hở lắp ráp**.

## 5. Khe hở cần giữ

| Vị trí | Thiết kế | Tối thiểu |
|---|---|---|
| Bánh xe tới thành vỏ | 7.0 | 6 |
| Motor tới đáy tầng 1 | 1.5 | Lớn hơn 0 |
| Khoảng thoáng trên TB6612FNG | 4.5 | 4 |
| Ăng-ten ESP32 tới linh kiện gần nhất | 13.8 | 12 |
| ESP32 tới ESP32-S3 | 24 | 12 |
| Con lăn bánh xe tới vè che | 7.1 | Không chạm khi quay |

Khe motor tới tầng 1 chỉ có 1.5. Dùng ốc đầu bằng ở mặt dưới tầng 1 và không luồn dây qua chỗ này.

## 6. Thứ tự lắp ráp

1. Gắn 4 motor. Với motor TT, hai motor sau quay ngược 180° để thân motor hướng vào giữa xe. Với JGA25-370, bắt qua ke nhôm chữ L 32 × 28 × 30.
2. Lắp khoang pin dưới tầng 1, **chưa cắm pin**.
3. Bắt LM2596S, hai TB6612FNG, công tắc, giắc sạc và HC-SR04 lên tầng 1.
4. Cấp điện cho LM2596S và **chỉnh đầu ra đúng 5.0 V trước khi nối vào bất kỳ mạch nào**.
5. Vặn 4 trụ đồng, luồn dây motor và dây PWM lên tầng 2.
6. Lắp tầng 2, bắt ESP32 bên trái và ESP32-S3 bên phải (nhìn từ trước), cổng USB quay ra sau.
7. Lắp cụm đầu: OLED, mic, hộp loa, ampli.
8. Lắp 4 bánh Mecanum. **Nhìn từ trên xuống, con lăn của 4 bánh phải tạo thành chữ X.** Lắp sai thì xe không trượt ngang được.
9. Kê xe cho bánh hở sàn rồi thử từng motor theo bảng ở mục 7.
10. Chụp vỏ từ trên xuống, bắt tấm sau, tấm mũi và vè che bánh.

## 7. Chiều quay bánh khi chạy thử

Dấu + là bánh lăn về phía trước, dấu − là lăn về phía sau. Trái/phải tính theo thân robot.

| Động tác | FL (trước trái) | FR (trước phải) | RL (sau trái) | RR (sau phải) |
|---|---|---|---|---|
| Tiến | + | + | + | + |
| Lùi | − | − | − | − |
| Trượt phải | + | − | − | + |
| Trượt trái | − | + | + | − |
| Xoay phải (thuận chiều kim đồng hồ) | + | − | + | − |
| Xoay trái | − | + | − | + |

Bánh nào quay ngược bảng thì đổi chỗ hai dây của motor đó.

## 8. Lưu ý về điện

- **HC-SR04 chạy 5 V:** chân Echo trả về 5 V, phải qua cầu chia áp (ví dụ 1 kΩ và 2 kΩ) trước khi vào ESP32, vì chân ESP32 chỉ chịu 3.3 V.
- **Motor TT** thường ghi 3–6 V, trong khi pin 2S đầy là 8.4 V. Giới hạn PWM khoảng 70% để motor không nóng.
- **JGA25-370:** TB6612FNG chịu liên tục khoảng 1.2 A mỗi kênh. Kiểm tra dòng kẹt trục của loại motor bạn mua; nếu vượt mức đỉnh của driver thì cần driver lớn hơn.
- Nối chung GND giữa pin, LM2596S, hai ESP32, TB6612FNG và ampli.
- Pin 18650 phải có BMS, và dùng bộ sạc 2S (8.4 V) đúng loại.

## 9. Giới hạn của thiết kế

Mô hình web dùng để kiểm tra kích thước và bố trí. Nó **chưa phải file in**: repo chưa có STL hoặc STEP, chưa có tai bắt ốc, ngàm cài và lỗ vít trên vỏ. Kích thước module giữa các nhà bán có thể lệch 1–2 mm, nên đo linh kiện thật trước khi cắt.
