# AI Trade Bot

Bot này là module riêng cho dự án `E:\trade`. Mục tiêu hiện tại là tạo nền chạy được:

- Nhận alert JSON từ TradingView/Pine.
- Lọc tín hiệu bằng baseline AI filter có thể thay bằng model train sau.
- Quản lý risk theo entry/SL/TP.
- Gửi Telegram.
- Ghi journal để học lại từ lệnh thắng/thua.
- Kết nối OKX demo qua `ccxt`.
- Tải nến OKX và backtest logic nền.

## 1. Cài đặt

```powershell
cd E:\trade\ai-trade-bot
npm install
Copy-Item .env.example .env
```

Sau đó mở `E:\trade\ai-trade-bot\.env` và điền key.

## 2. File `.env`

Các biến quan trọng:

```env
PORT=8787
WEBHOOK_SECRET=change-this-long-random-secret
TRADE_MODE=observe

OKX_API_KEY=
OKX_SECRET=
OKX_PASSWORD=
OKX_DEMO=true

TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
```

`TRADE_MODE` có 3 chế độ:

- `observe`: chỉ nhận tín hiệu, ghi journal, gửi Telegram, không đặt lệnh.
- `paper`: đặt lệnh OKX demo.
- `auto`: dành cho live sau này, chưa nên bật khi chưa kiểm thử đủ lâu.

## 3. Lấy OKX demo API key

Trên OKX:

1. Đăng nhập OKX.
2. Chuyển sang demo trading/paper trading.
3. Vào phần API management.
4. Tạo API key mới.
5. Bật quyền trade, không cần bật withdraw.
6. Lưu 3 giá trị:
   - API key -> `OKX_API_KEY`
   - Secret key -> `OKX_SECRET`
   - Passphrase -> `OKX_PASSWORD`
7. Giữ `OKX_DEMO=true` khi test demo.

Không gửi key vào chat. Chỉ dán vào file `.env` trên máy của bạn.

## 4. Lấy Telegram bot token và chat id

Tạo bot:

1. Mở Telegram, tìm `@BotFather`.
2. Gửi `/newbot`.
3. Đặt tên bot và username.
4. BotFather trả về token, dán vào `TELEGRAM_BOT_TOKEN`.

Lấy chat id:

1. Nhắn một tin bất kỳ cho bot vừa tạo.
2. Mở trình duyệt:
   `https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/getUpdates`
3. Tìm trường `chat.id`.
4. Dán vào `TELEGRAM_CHAT_ID`.

## 5. Chạy bot webhook

```powershell
cd E:\trade\ai-trade-bot
npm run dev
```

Kiểm tra:

```powershell
Invoke-RestMethod http://localhost:8787/health
```

Test webhook thủ công:

```powershell
$body = @{
  secret = "change-this-long-random-secret"
  source = "manual"
  symbol = "BTC/USDT:USDT"
  timeframe = "15m"
  side = "long"
  entry = 65000
  sl = 64000
  tp1 = 66500
  tp2 = 68000
  score = 5
  signals = @("MANUAL_TEST")
} | ConvertTo-Json

Invoke-RestMethod -Method Post -Uri http://localhost:8787/webhook/tradingview -Body $body -ContentType "application/json"
```

## 6. Kết nối TradingView

Trong file Pine `E:\trade\pine\auto-structure-ob-volume-profile.pine` đã thêm:

- `Send bot webhook JSON alerts`
- `Bot webhook secret`
- `Bot OKX symbol`

Trên TradingView:

1. Dán lại Pine mới vào TradingView.
2. Bật `Send bot webhook JSON alerts`.
3. Điền `Bot webhook secret` giống `WEBHOOK_SECRET` trong `.env`.
4. Điền `Bot OKX symbol`, ví dụ:
   - `BTC/USDT:USDT`
   - `ETH/USDT:USDT`
   - `SOL/USDT:USDT`
5. Tạo alert.
6. Điều kiện alert chọn script này và chọn `Any alert() function call`.
7. Webhook URL:
   - Local test cần tunnel như ngrok/cloudflared.
   - URL dạng: `https://your-tunnel-url/webhook/tradingview`.

## 7. Tải nến OKX và backtest

Tải 1000 nến:

```powershell
cd E:\trade\ai-trade-bot
npm run fetch:candles -- BTC/USDT:USDT 15m 1000
```

Chạy backtest:

```powershell
npm run backtest -- BTC/USDT:USDT 15m
```

Kết quả hiện tại là baseline đơn giản. Bước sau sẽ port sâu hơn toàn bộ logic Pine rồi train model từ journal/backtest.

## 8. Lộ trình AI học lại

Giai đoạn 1 đang có:

- Baseline feature engine.
- Baseline ML filter theo `score/confidence`.
- Journal JSONL trong `data/journal`.
- Backtest cơ bản.

Giai đoạn tiếp theo nên làm:

1. Port đầy đủ logic OB/key volume/SVP/accumulation từ Pine sang `src/engine/features.ts`.
2. Lưu dataset mỗi setup: feature + outcome.
3. Train model phân loại xác suất thắng.
4. Thêm model file trong `models/`.
5. Thay `src/ml/predictor.ts` để đọc model thật.
6. Chạy walk-forward test trước khi cho paper trade.

Nguyên tắc an toàn: chỉ báo tạo ứng viên lệnh, AI lọc xác suất, risk manager quyết định khối lượng.
