# Danh sách dây (robot Ø48)

File sinh tự động từ `src/wiring.js` bằng lệnh `npm run schematic`, đừng sửa tay. Chiều dài là chiều dài cắt, đã cộng phần tuốt vỏ; dây đi lên vỏ cộng thêm 60 mm để mở vỏ.

## Nguồn pin

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 1 | Pin LiPo 2S (2 × 803040) · B- | BMS 2S 8.4 V · B- | Cực âm pin | 22 AWG | 60 |
| 2 | Pin LiPo 2S (2 × 803040) · BM | BMS 2S 8.4 V · BM | Điểm giữa 2 pin | 30 AWG | 45 |
| 3 | Pin LiPo 2S (2 × 803040) · B+ | BMS 2S 8.4 V · B+ | Cực dương pin | 22 AWG | 60 |
| 4 | BMS 2S 8.4 V · P+ | Công tắc · 1 | 8.4 V sau BMS | 22 AWG | 135 |
| 5 | Giắc sạc 8.4 V · + | BMS 2S 8.4 V · P+ | 8.4 V sau BMS | 22 AWG | 145 |
| 7 | Công tắc · 2 | Hạ áp MP1584EN · IN+ | 8.4 V sau công tắc | 22 AWG | 105 |
| 8 | Hạ áp MP1584EN · IN+ | DRV8833 phải · VCC | 8.4 V sau công tắc | 22 AWG | 50 |
| 9 | DRV8833 phải · VCC | DRV8833 trái · VCC | 8.4 V sau công tắc | 22 AWG | 45 |

## Mát GND

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 6 | Giắc sạc 8.4 V · - | BMS 2S 8.4 V · P- | GND (mát chung) | 22 AWG | 145 |
| 10 | BMS 2S 8.4 V · P- | Hạ áp MP1584EN · IN- | GND (mát chung) | 22 AWG | 70 |
| 11 | Hạ áp MP1584EN · IN- | DRV8833 phải · GND | GND (mát chung) | 22 AWG | 55 |
| 12 | DRV8833 phải · GND | DRV8833 trái · GND | GND (mát chung) | 22 AWG | 45 |
| 16 | Hạ áp MP1584EN · OUT- | XIAO ESP32S3 · GND | GND (mát chung) | 26 AWG | 120 |
| 17 | XIAO ESP32S3 · GND | ESP32-S3-Zero · GND | GND (mát chung) | 26 AWG | 75 |
| 18 | Hạ áp MP1584EN · OUT- | MAX98357A · GND | GND (mát chung) | 26 AWG | 45 |
| 23 | MAX98357A · GND | INMP441 · GND | GND (mát chung) | 30 AWG | 100 |
| 24 | INMP441 · L/R | INMP441 · GND | GND (mát chung) | 30 AWG | 30 |
| 25 | INMP441 · GND | LCD 1.47" · GND | GND (mát chung) | 30 AWG | 45 |
| 26 | LCD 1.47" · CS | LCD 1.47" · GND | GND (mát chung) | 30 AWG | 40 |
| 28 | ESP32-S3-Zero · GND | VL53L0X (GY-530) · GND | GND (mát chung) | 30 AWG | 200 |

## 5 V / 3.3 V

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 13 | Hạ áp MP1584EN · 5V | XIAO ESP32S3 · 5V | 5 V | 26 AWG | 125 |
| 14 | XIAO ESP32S3 · 5V | ESP32-S3-Zero · 5V | 5 V | 26 AWG | 70 |
| 15 | Hạ áp MP1584EN · 5V | MAX98357A · VIN | 5 V | 26 AWG | 50 |
| 19 | XIAO ESP32S3 · 3V3 | LCD 1.47" · VCC | 3.3 V từ XIAO | 30 AWG | 150 |
| 20 | LCD 1.47" · VCC | INMP441 · VDD | 3.3 V từ XIAO | 30 AWG | 45 |
| 21 | LCD 1.47" · VCC | LCD 1.47" · RES | 3.3 V từ XIAO | 30 AWG | 30 |
| 22 | LCD 1.47" · VCC | LCD 1.47" · BLK | 3.3 V từ XIAO | 30 AWG | 40 |
| 27 | ESP32-S3-Zero · 3V3 | VL53L0X (GY-530) · VIN | 3.3 V từ S3-Zero | 30 AWG | 200 |
| 29 | ESP32-S3-Zero · 3V3 | DRV8833 phải · EEP | 3.3 V từ S3-Zero | 30 AWG | 75 |
| 30 | DRV8833 phải · EEP | DRV8833 trái · EEP | 3.3 V từ S3-Zero | 30 AWG | 40 |

## Motor

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 39 | DRV8833 phải · OUT1 | Motor trước phải · M1 | Motor FR dây 1 | 26 AWG | 85 |
| 40 | DRV8833 phải · OUT2 | Motor trước phải · M2 | Motor FR dây 2 | 26 AWG | 75 |
| 41 | DRV8833 phải · OUT3 | Motor sau phải · M1 | Motor RR dây 1 | 26 AWG | 75 |
| 42 | DRV8833 phải · OUT4 | Motor sau phải · M2 | Motor RR dây 2 | 26 AWG | 60 |
| 43 | DRV8833 trái · OUT1 | Motor trước trái · M1 | Motor FL dây 1 | 26 AWG | 75 |
| 44 | DRV8833 trái · OUT2 | Motor trước trái · M2 | Motor FL dây 2 | 26 AWG | 70 |
| 45 | DRV8833 trái · OUT3 | Motor sau trái · M1 | Motor RL dây 1 | 26 AWG | 70 |
| 46 | DRV8833 trái · OUT4 | Motor sau trái · M2 | Motor RL dây 2 | 26 AWG | 70 |

## Lái motor (PWM)

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 31 | ESP32-S3-Zero · GP1 | DRV8833 phải · IN1 | PWM R IN1 | 30 AWG | 60 |
| 32 | ESP32-S3-Zero · GP2 | DRV8833 phải · IN2 | PWM R IN2 | 30 AWG | 55 |
| 33 | ESP32-S3-Zero · GP4 | DRV8833 phải · IN3 | PWM R IN3 | 30 AWG | 45 |
| 34 | ESP32-S3-Zero · GP5 | DRV8833 phải · IN4 | PWM R IN4 | 30 AWG | 40 |
| 35 | ESP32-S3-Zero · GP7 | DRV8833 trái · IN1 | PWM L IN1 | 30 AWG | 50 |
| 36 | ESP32-S3-Zero · GP8 | DRV8833 trái · IN2 | PWM L IN2 | 30 AWG | 55 |
| 37 | ESP32-S3-Zero · GP9 | DRV8833 trái · IN3 | PWM L IN3 | 30 AWG | 50 |
| 38 | ESP32-S3-Zero · GP10 | DRV8833 trái · IN4 | PWM L IN4 | 30 AWG | 55 |

## SPI / I2C / UART

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 47 | ESP32-S3-Zero · GP6 | VL53L0X (GY-530) · SDA | I2C SDA (cảm biến) | 30 AWG | 170 |
| 48 | ESP32-S3-Zero · GP11 | VL53L0X (GY-530) · SCL | I2C SCL (cảm biến) | 30 AWG | 180 |
| 49 | ESP32-S3-Zero · GP12 | XIAO ESP32S3 · D7 | UART: S3-Zero → XIAO | 30 AWG | 60 |
| 50 | XIAO ESP32S3 · D6 | ESP32-S3-Zero · GP13 | UART: XIAO → S3-Zero | 30 AWG | 40 |
| 51 | XIAO ESP32S3 · D4 | LCD 1.47" · SDA | SPI SDA (màn hình) | 30 AWG | 155 |
| 52 | XIAO ESP32S3 · D5 | LCD 1.47" · SCL | SPI SCL (màn hình) | 30 AWG | 150 |
| 53 | XIAO ESP32S3 · D2 | LCD 1.47" · DC | SPI DC (màn hình) | 30 AWG | 165 |
| 62 | XIAO ESP32S3 · ANT | Ăng-ten dán Wi-Fi / BLE · 1 | Dây ăng-ten (kèm theo XIAO) | - | kèm theo |

## Âm thanh

| # | Từ | Đến | Mạch | Cỡ | Cắt (mm) |
|---|---|---|---|---|---|
| 54 | XIAO ESP32S3 · D0 | INMP441 · WS | Mic WS | 30 AWG | 145 |
| 55 | XIAO ESP32S3 · D1 | INMP441 · SCK | Mic SCK | 30 AWG | 140 |
| 56 | XIAO ESP32S3 · D3 | INMP441 · SD | Mic SD | 30 AWG | 150 |
| 57 | XIAO ESP32S3 · D10 | MAX98357A · DIN | Ampli DIN | 30 AWG | 75 |
| 58 | XIAO ESP32S3 · D9 | MAX98357A · BCLK | Ampli BCLK | 30 AWG | 70 |
| 59 | XIAO ESP32S3 · D8 | MAX98357A · LRC | Ampli LRC | 30 AWG | 65 |
| 60 | MAX98357A · SPK+ | Loa 2030 · + | Loa + | 30 AWG | 105 |
| 61 | MAX98357A · SPK- | Loa 2030 · - | Loa − | 30 AWG | 105 |
