# 🚀 HƯỚNG DẪN SỬ DỤNG AUTOFLOW API

## 📋 MỤC LỤC

1. [Giới thiệu](#giới-thiệu)
2. [Cài đặt](#cài-đặt)
3. [Khởi chạy](#khởi-chạy)
4. [Sử dụng API](#sử-dụng-api)
5. [Troubleshooting](#troubleshooting)

---

## 🎯 GIỚI THIỆU

AutoFlow API cho phép bạn điều khiển Chrome Extension AutoFlow từ bên ngoài thông qua HTTP REST API. Điều này giúp bạn:

- ✅ Tự động hóa việc tạo video từ scripts/code
- ✅ Tích hợp vào workflow hiện có
- ✅ Batch processing từ Python, Node.js, hoặc bất kỳ ngôn ngữ nào
- ✅ Theo dõi tiến độ realtime
- ✅ Quản lý queue từ xa

---

## 🔧 CÀI ĐẶT

### Bước 1: Cài đặt API Server

```bash
cd api-server
npm install
```

### Bước 2: Update Extension

Extension đã được tự động cập nhật với API handler. Bạn cần **reload extension**:

1. Mở Chrome và vào `chrome://extensions/`
2. Tìm extension **Auto Flow**
3. Click nút **Reload** (icon reload)

### Bước 3: Kiểm tra kết nối

Extension sẽ tự động kết nối đến API server khi server chạy.

---

## 🚀 KHỞI CHẠY

### 1. Start API Server

```bash
cd api-server
npm start
```

Bạn sẽ thấy:
```
🚀 ========================================
🚀 AutoFlow API Server running on port 3000
🚀 ========================================

📡 API Endpoints:
   GET    http://localhost:3000/api/health
   POST   http://localhost:3000/api/jobs/create
   ...

🔌 WebSocket: ws://localhost:3000

⏳ Waiting for extension to connect...
```

### 2. Extension tự động kết nối

Khi extension đã load, nó sẽ tự động kết nối:
```
✅ Extension connected via WebSocket
```

### 3. Test kết nối

```bash
curl http://localhost:3000/api/health
```

Kết quả:
```json
{
  "success": true,
  "status": "running",
  "extensionConnected": true,
  "timestamp": "2025-12-26T04:30:00.000Z"
}
```

---

## 📚 SỬ DỤNG API

### Ví dụ 1: Tạo video từ Text (Python)

```python
import requests

# Tạo job
response = requests.post('http://localhost:3000/api/jobs/create', json={
    "mode": "text-to-video",
    "prompts": [
        "A beautiful sunset over the ocean",
        "A cat playing with a ball"
    ],
    "downloadFolder": "My Videos",
    "repeatCount": 2,
    "model": "default",
    "aspectRatio": "landscape"
})

print(response.json())

# Bắt đầu queue
requests.post('http://localhost:3000/api/jobs/start', json={
    "runOnCurrentPage": False
})
```

### Ví dụ 2: Tạo video từ Ảnh (Node.js)

```javascript
const axios = require('axios');
const fs = require('fs');

// Đọc ảnh và convert sang base64
const imageBuffer = fs.readFileSync('image.jpg');
const base64Image = imageBuffer.toString('base64');

// Tạo job
await axios.post('http://localhost:3000/api/jobs/create', {
    mode: 'image-to-video',
    prompts: ['Make this image come to life'],
    images: [{
        dataUrl: `data:image/jpeg;base64,${base64Image}`,
        name: 'image.jpg',
        type: 'image/jpeg'
    }],
    downloadFolder: 'I2V Videos',
    repeatCount: 1,
    model: 'veo3_quality',
    aspectRatio: 'portrait'
});

// Start queue
await axios.post('http://localhost:3000/api/jobs/start', {
    runOnCurrentPage: false
});
```

### Ví dụ 3: Theo dõi tiến độ

```python
import requests
import time

while True:
    status = requests.get('http://localhost:3000/api/status').json()
    
    if not status['data']['isRunning']:
        print("✅ Completed!")
        break
    
    data = status['data']
    print(f"Job {data['currentJobIndex']+1}/{data['totalJobs']}, "
          f"Downloaded: {data['downloadedVideos']} videos")
    
    time.sleep(5)
```

### Ví dụ 4: Batch Processing

```bash
# Script bash để tạo nhiều jobs
#!/bin/bash

# Job 1
curl -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-video",
    "prompts": ["Prompt 1", "Prompt 2"],
    "downloadFolder": "Batch 1"
  }'

# Job 2
curl -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-video",
    "prompts": ["Prompt 3", "Prompt 4"],
    "downloadFolder": "Batch 2"
  }'

# Start queue
curl -X POST http://localhost:3000/api/jobs/start \
  -H "Content-Type: application/json" \
  -d '{"runOnCurrentPage": false}'
```

---

## 🔍 TROUBLESHOOTING

### ❌ Extension không kết nối

**Triệu chứng:**
```
⏳ Waiting for extension to connect...
```

**Giải pháp:**
1. Kiểm tra extension đã được cài đặt và enabled
2. Reload extension tại `chrome://extensions/`
3. Kiểm tra console của extension:
   - Vào `chrome://extensions/`
   - Click "Inspect views: service worker"
   - Xem có lỗi gì không

### ❌ WebSocket connection failed

**Triệu chứng:**
```
❌ WebSocket error: ...
```

**Giải pháp:**
1. Kiểm tra API server đang chạy
2. Kiểm tra port 3000 không bị chiếm:
   ```bash
   # Windows
   netstat -ano | findstr :3000
   
   # Linux/Mac
   lsof -i :3000
   ```
3. Thử đổi port:
   ```bash
   PORT=8080 npm start
   ```
   Sau đó update `WS_URL` trong `api-handler.js`:
   ```javascript
   const WS_URL = 'ws://localhost:8080';
   ```

### ❌ Request timeout

**Triệu chứng:**
```json
{
  "success": false,
  "error": "Request timeout"
}
```

**Giải pháp:**
1. Extension có thể đang bận xử lý
2. Đợi một chút rồi thử lại
3. Kiểm tra extension có đang chạy job nào không

### ❌ Cannot create job while running

**Triệu chứng:**
```json
{
  "success": false,
  "error": "Queue is already running"
}
```

**Giải pháp:**
- Đợi queue hiện tại hoàn thành
- Hoặc stop queue trước:
  ```bash
  curl -X POST http://localhost:3000/api/jobs/stop
  ```

---

## 📖 TÀI LIỆU THAM KHẢO

### API Endpoints đầy đủ

Xem file `README.md` trong thư mục `api-server/`

### Examples

- **Python**: `api-server/examples/python_example.py`
- **Node.js**: `api-server/examples/nodejs_example.js`
- **cURL**: `api-server/examples/curl_examples.md`

### Cấu trúc Request/Response

Chi tiết tại: `api-server/README.md`

---

## 💡 TIPS & TRICKS

### 1. Auto-restart server khi code thay đổi

```bash
npm install -g nodemon
cd api-server
nodemon server.js
```

### 2. Chạy server ở background

```bash
# Linux/Mac
nohup npm start &

# Windows (PowerShell)
Start-Process npm -ArgumentList "start" -WindowStyle Hidden
```

### 3. Sử dụng environment variables

```bash
# .env file
PORT=8080
WS_PORT=8080

# Chạy
PORT=8080 npm start
```

### 4. Log requests

Server tự động log tất cả requests. Xem console để debug.

---

## 🎉 HOÀN THÀNH!

Bây giờ bạn có thể:
- ✅ Tạo video tự động từ code
- ✅ Tích hợp vào CI/CD pipeline
- ✅ Batch processing hàng trăm videos
- ✅ Theo dõi tiến độ realtime
- ✅ Quản lý queue từ xa

**Happy coding! 🚀**
