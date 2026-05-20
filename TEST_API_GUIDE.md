# 🧪 HƯỚNG DẪN TEST API AUTOFLOW

## 📋 Chuẩn Bị

### ✅ Checklist Trước Khi Test

- [ ] Chrome Extension đã được cài đặt
- [ ] Extension đã được enabled tại `chrome://extensions/`
- [ ] Node.js đã được cài đặt (kiểm tra: `node --version`)
- [ ] npm đã được cài đặt (kiểm tra: `npm --version`)

---

## 🚀 BƯỚC 1: Cài Đặt Dependencies

### 1.1. Mở Terminal tại thư mục api-server

```bash
cd d:\tunn3\CODE\autoflow\api-server
```

### 1.2. Cài đặt packages

```bash
npm install
```

**Kết quả mong đợi:**
```
added 50 packages, and audited 51 packages in 3s
found 0 vulnerabilities
```

### 1.3. Cài đặt axios (cho test script)

```bash
npm install axios
```

---

## 🔧 BƯỚC 2: Khởi Động API Server

### 2.1. Start server

```bash
npm start
```

**Kết quả mong đợi:**
```
🚀 ========================================
🚀 AutoFlow API Server running on port 3000
🚀 ========================================

📡 API Endpoints:
   GET    http://localhost:3000/api/health
   GET    http://localhost:3000/api/status
   POST   http://localhost:3000/api/jobs/create
   POST   http://localhost:3000/api/jobs/start
   POST   http://localhost:3000/api/jobs/stop
   POST   http://localhost:3000/api/jobs/pause
   GET    http://localhost:3000/api/jobs/list
   DELETE http://localhost:3000/api/jobs/:jobId
   DELETE http://localhost:3000/api/jobs
   GET    http://localhost:3000/api/jobs/failed
   GET    http://localhost:3000/api/logs
   GET    http://localhost:3000/api/settings
   POST   http://localhost:3000/api/settings

🔌 WebSocket: ws://localhost:3000

⏳ Waiting for extension to connect...
```

### 2.2. Kiểm tra Extension kết nối

**Nếu extension đã kết nối, bạn sẽ thấy:**
```
✅ Extension connected via WebSocket
```

**Nếu KHÔNG thấy message này:**

#### Cách 1: Reload Extension
1. Mở Chrome
2. Vào `chrome://extensions/`
3. Tìm extension "Auto Flow"
4. Click nút **Reload** (icon tròn)
5. Đợi 2-3 giây
6. Kiểm tra lại terminal

#### Cách 2: Kiểm tra Extension Console
1. Vào `chrome://extensions/`
2. Tìm extension "Auto Flow"
3. Click "Inspect views: **service worker**"
4. Xem console có lỗi gì không
5. Tìm message: `✅ Connected to API server`

#### Cách 3: Restart Extension
1. Tắt extension (toggle OFF)
2. Đợi 2 giây
3. Bật lại (toggle ON)
4. Kiểm tra terminal

---

## 🧪 BƯỚC 3: Test API Cơ Bản

### 3.1. Test Health Check (Terminal mới)

Mở terminal mới (giữ nguyên terminal đang chạy server):

```bash
curl http://localhost:3000/api/health
```

**Kết quả mong đợi:**
```json
{
  "success": true,
  "status": "running",
  "extensionConnected": true,
  "timestamp": "2026-01-07T08:52:33.000Z"
}
```

**Nếu `extensionConnected: false`:**
- Extension chưa kết nối
- Làm theo BƯỚC 2.2 ở trên

### 3.2. Test Get Status

```bash
curl http://localhost:3000/api/status
```

**Kết quả mong đợi:**
```json
{
  "success": true,
  "data": {
    "isRunning": false,
    "isPaused": false,
    "currentJobIndex": 0,
    "currentTaskIndex": 0,
    "totalJobs": 0,
    "pendingJobs": 0,
    "runningJobs": 0,
    "completedJobs": 0,
    "failedJobs": 0,
    "failedTasks": 0,
    "downloadedVideos": 0,
    "currentProjectId": null
  }
}
```

### 3.3. Test Get Queue

```bash
curl http://localhost:3000/api/jobs/list
```

**Kết quả mong đợi:**
```json
{
  "success": true,
  "data": {
    "queue": [],
    "totalJobs": 0,
    "pendingJobs": 0,
    "runningJobs": 0,
    "completedJobs": 0,
    "failedJobs": 0
  }
}
```

---

## 🎯 BƯỚC 4: Chạy Test Script Tự Động

### 4.1. Chạy test script

```bash
cd d:\tunn3\CODE\autoflow\api-server
node test.js
```

**Kết quả mong đợi:**

```
🧪 Testing AutoFlow API...

1️⃣ Testing health check...
   ✅ Health: { success: true, status: 'running', extensionConnected: true, ... }
   Extension connected: true

2️⃣ Testing get status...
   ✅ Status: { success: true, data: { isRunning: false, ... } }

3️⃣ Testing get queue...
   ✅ Queue: { success: true, data: { queue: [], totalJobs: 0, ... } }

4️⃣ Testing get settings...
   ✅ Settings retrieved

5️⃣ Testing create job...
   ✅ Job created: { success: true, data: { jobId: '1704614400000', ... } }

6️⃣ Testing get queue after creation...
   ✅ Queue now has 1 jobs

7️⃣ Testing delete job...
   ✅ Job deleted: { success: true, data: { message: 'Job deleted', ... } }

✅ All tests passed!

🎉 API is working correctly!

📚 Next steps:
   - Check examples/ folder for usage examples
   - Read API_GUIDE.md for detailed documentation
   - Try creating real jobs and starting the queue!
```

**Nếu có lỗi:**

#### Lỗi: "Extension not connected"
```
⚠️  Extension not connected! Please:
   1. Make sure Chrome extension is installed and enabled
   2. Reload the extension at chrome://extensions/
   3. Check extension console for errors
```

**Giải pháp:** Làm theo BƯỚC 2.2

#### Lỗi: "ECONNREFUSED"
```
❌ Test failed: connect ECONNREFUSED 127.0.0.1:3000
```

**Giải pháp:** 
- Server chưa chạy
- Quay lại BƯỚC 2.1

---

## 🎬 BƯỚC 5: Test Tạo Job Thực Tế

### 5.1. Tạo job Text-to-Video

**Tạo file test: `test-create-job.js`**

```javascript
const axios = require('axios');

async function createTestJob() {
  try {
    console.log('📝 Creating test job...\n');
    
    const response = await axios.post('http://localhost:3000/api/jobs/create', {
      mode: 'text-to-video',
      prompts: [
        'A beautiful sunset over the ocean with waves crashing',
        'A cute cat playing with a red ball in a garden'
      ],
      downloadFolder: 'Test Videos',
      repeatCount: 1,
      model: 'default',
      aspectRatio: 'landscape',
      startFrom: 1
    });
    
    console.log('✅ Job created successfully!');
    console.log('Job ID:', response.data.data.jobId);
    console.log('Job details:', JSON.stringify(response.data.data.job, null, 2));
    
    // Get queue
    const queue = await axios.get('http://localhost:3000/api/jobs/list');
    console.log('\n📋 Current queue:');
    console.log('Total jobs:', queue.data.data.totalJobs);
    console.log('Pending jobs:', queue.data.data.pendingJobs);
    
  } catch (error) {
    console.error('❌ Error:', error.message);
    if (error.response) {
      console.error('Response:', error.response.data);
    }
  }
}

createTestJob();
```

**Chạy:**
```bash
node test-create-job.js
```

**Kết quả mong đợi:**
```
📝 Creating test job...

✅ Job created successfully!
Job ID: 1704614400000
Job details: {
  "id": "1704614400000",
  "mode": "text-to-video",
  "prompts": [
    "A beautiful sunset over the ocean with waves crashing",
    "A cute cat playing with a red ball in a garden"
  ],
  "images": [],
  "downloadFolder": "Test Videos",
  "repeatCount": 1,
  "model": "default",
  "aspectRatio": "landscape",
  "startFrom": 1,
  "status": "pending",
  "progress": {
    "completed": 0,
    "total": 2
  },
  "currentIndex": 0
}

📋 Current queue:
Total jobs: 1
Pending jobs: 1
```

### 5.2. Kiểm tra trong Extension UI

1. Mở Chrome
2. Click vào icon Extension "Auto Flow"
3. Vào tab "Queue"
4. Bạn sẽ thấy job vừa tạo trong queue!

### 5.3. Xóa job test

```bash
# Lấy jobId từ kết quả trên (ví dụ: 1704614400000)
curl -X DELETE http://localhost:3000/api/jobs/1704614400000
```

**Hoặc xóa tất cả:**
```bash
curl -X DELETE http://localhost:3000/api/jobs
```

---

## 🚀 BƯỚC 6: Test Start Queue (Tùy chọn)

⚠️ **CHÚ Ý:** Bước này sẽ thực sự bắt đầu tạo video trên Google Flow!

### 6.1. Chuẩn bị

1. Đảm bảo đã login Google Flow tại `https://labs.google/fx/tools/flow`
2. Có ít nhất 1 job pending trong queue
3. Đã bật auto-download trong extension settings

### 6.2. Start queue

```bash
curl -X POST http://localhost:3000/api/jobs/start \
  -H "Content-Type: application/json" \
  -d '{"runOnCurrentPage": false}'
```

**Kết quả:**
```json
{
  "success": true,
  "data": {
    "message": "Queue started",
    "pendingJobs": 1
  }
}
```

### 6.3. Theo dõi tiến độ

**Tạo file: `monitor-progress.js`**

```javascript
const axios = require('axios');

async function monitorProgress() {
  console.log('📊 Monitoring progress...\n');
  
  const interval = setInterval(async () => {
    try {
      const status = await axios.get('http://localhost:3000/api/status');
      const data = status.data.data;
      
      if (!data.isRunning) {
        console.log('\n✅ Queue completed!');
        clearInterval(interval);
        return;
      }
      
      console.log(`Job ${data.currentJobIndex + 1}/${data.totalJobs} | ` +
                  `Task ${data.currentTaskIndex + 1} | ` +
                  `Downloaded: ${data.downloadedVideos} videos | ` +
                  `Paused: ${data.isPaused}`);
      
    } catch (error) {
      console.error('❌ Error:', error.message);
      clearInterval(interval);
    }
  }, 3000); // Check every 3 seconds
}

monitorProgress();
```

**Chạy:**
```bash
node monitor-progress.js
```

### 6.4. Stop queue (nếu cần)

```bash
curl -X POST http://localhost:3000/api/jobs/stop
```

---

## 🔍 TROUBLESHOOTING

### ❌ Lỗi: Port 3000 đã được sử dụng

**Triệu chứng:**
```
Error: listen EADDRINUSE: address already in use :::3000
```

**Giải pháp:**

#### Windows:
```powershell
# Tìm process đang dùng port 3000
netstat -ano | findstr :3000

# Kill process (thay PID bằng số từ lệnh trên)
taskkill /PID <PID> /F
```

#### Hoặc đổi port:
```bash
# Chạy server với port khác
set PORT=8080 && npm start
```

Sau đó update trong test scripts:
```javascript
const BASE_URL = 'http://localhost:8080/api';
```

### ❌ Lỗi: Extension không nhận được command

**Triệu chứng:**
```json
{
  "success": false,
  "error": "Request timeout"
}
```

**Giải pháp:**

1. **Kiểm tra extension console:**
   - Vào `chrome://extensions/`
   - Click "Inspect views: service worker"
   - Xem có lỗi gì không

2. **Reload extension:**
   - Click nút Reload tại `chrome://extensions/`

3. **Restart server:**
   - Ctrl+C để stop server
   - `npm start` để start lại

### ❌ Lỗi: axios not found

**Triệu chứng:**
```
Error: Cannot find module 'axios'
```

**Giải pháp:**
```bash
cd d:\tunn3\CODE\autoflow\api-server
npm install axios
```

---

## ✅ CHECKLIST HOÀN THÀNH

Sau khi test xong, bạn nên có:

- [x] Server chạy thành công trên port 3000
- [x] Extension kết nối thành công (thấy message "✅ Extension connected")
- [x] Health check trả về `extensionConnected: true`
- [x] Test script chạy thành công (7/7 tests passed)
- [x] Tạo được job qua API
- [x] Thấy job trong Extension UI
- [x] Xóa được job qua API

---

## 🎉 HOÀN THÀNH!

Bây giờ bạn có thể:

✅ **Sử dụng API để tự động hóa việc tạo video**
✅ **Tích hợp vào workflow của bạn**
✅ **Batch processing nhiều videos**
✅ **Theo dõi tiến độ realtime**

### 📚 Tài Liệu Tham Khảo

- **API Guide**: `API_GUIDE.md`
- **API Complete**: `API_COMPLETE.md`
- **Examples**: Thư mục `api-server/examples/`
- **Flow Analysis**: `FLOW_ANALYSIS.md`

### 🚀 Next Steps

1. Xem examples trong `api-server/examples/`
2. Tích hợp vào Python/Node.js project của bạn
3. Tạo automation scripts
4. Enjoy! 🎬

---

**Happy Testing! 🧪**
