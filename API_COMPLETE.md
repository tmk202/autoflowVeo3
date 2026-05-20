# 🎉 AUTOFLOW API - COMPLETE DOCUMENTATION

Bản hướng dẫn đầy đủ về cách điều khiển AutoFlow Chrome Extension thông qua REST API.

---

## 🚀 CÁCH KHỞI CHẠY NHANH

1.  **Chạy API Server**:
    ```bash
    cd api-server
    npm install
    npm start
    ```
2.  **Reload Extension**: Vào `chrome://extensions/`, tìm **Auto Flow** và nhấn **Reload**.
3.  **Kiểm tra**: Mở `http://localhost:3000/api/health` để xác nhận Extension đã kết nối.

---

## 📚 DANH SÁCH API ENDPOINTS

| Nhóm | Method | Endpoint | Mô tả |
| :--- | :--- | :--- | :--- |
| **Hệ thống** | GET | `/api/health` | Kiểm tra kết nối Server & Extension |
| | GET | `/api/status` | Lấy trạng thái hoạt động hiện tại |
| | GET | `/api/logs` | Lấy lịch sử log từ Extension |
| | GET | `/api/settings` | Lấy cài đặt hiện tại |
| | POST | `/api/settings` | Cập nhật cài đặt (Auto-download, Wait time...) |
| **Quản lý Job** | POST | `/api/jobs/create` | Tạo Job mới (Text-to-Video hoặc Image-to-Video) |
| | GET | `/api/jobs/list` | Danh sách tất cả các Job trong hàng đợi |
| | DELETE | `/api/jobs` | Xóa sạch hàng đợi |
| | DELETE | `/api/jobs/:id` | Xóa một Job cụ thể |
| | POST | `/api/jobs/:id/reset` | Chuyển trạng thái Job về 'pending' để chạy lại |
| **Điều khiển** | POST | `/api/jobs/start` | Bắt đầu chạy hàng đợi |
| | POST | `/api/jobs/stop` | Dừng khẩn cấp |
| | POST | `/api/jobs/pause` | Tạm dừng hoặc Tiếp tục |
| **Kết quả** | GET | `/api/jobs/downloads` | Lấy lịch sử các video đã tải về thành công |
| | GET | `/api/jobs/failed` | Lấy danh sách các prompt bị lỗi Policy/System |

---

## � CHI TIẾT CÁC API QUAN TRỌNG

### 1. Tạo Job mới (`POST /api/jobs/create`)

Hỗ trợ cả 2 chế độ:
- **`text-to-video`**: Tạo video từ mô tả văn bản.
- **`image-to-video`**: Tạo video từ ảnh gốc + mô tả.

#### Payload mẫu (Complex Prompt):
Extension hỗ trợ gửi Prompt dưới dạng Object. Hệ thống sẽ tự động ghép các trường thành 1 prompt chi tiết hoặc dán nguyên khối JSON vào AI (Veo3 hỗ trợ đọc JSON).

```json
{
  "mode": "text-to-video",
  "downloadFolder": "Adventure_Project",
  "repeatCount": 1,
  "aspectRatio": "landscape",
  "prompts": [
    {
      "id": "scene_01",
      "prompt": "Nhà thám hiểm đứng trước hang động",
      "style": "cinematic realistic",
      "camera": {"type": "wide_shot", "movement": "slow_push_in"},
      "lighting": "dappled sunlight",
      "mood": "adventurous"
    }
  ]
}
```

---

### 2. Lấy kết quả Download (`GET /api/jobs/downloads`)

Sử dụng để lấy danh sách các video đã được Extension tự động tải về máy.

**Query Parameters:**
- `jobId` (Optional): Chỉ lấy video của 1 job nhất định.
- `limit` (Optional): Số lượng bản ghi gần nhất.

**Response:**
```json
{
  "success": true,
  "data": {
    "downloads": [
      {
        "url": "https://...",
        "filename": "Adventure_Project/1.a. 20260112_1642.mp4",
        "prompt": "Nhà thám hiểm...",
        "timestamp": "2026-01-12T..."
      }
    ]
  }
}
```

---

### 3. Cập nhật Cài đặt (`POST /api/settings`)

Thay đổi hành vi của Extension mà không cần mở giao diện.

```json
{
  "autoDownload": true,
  "minInitialWait": 30,
  "maxInitialWait": 60,
  "language": "vi"
}
```

---

## � LƯU Ý QUAN TRỌNG ĐỂ AUTO-DOWNLOAD HOẠT ĐỘNG
Để tính năng tự động tải về chạy trơn tru mà không bị trình duyệt hỏi "Lưu ở đâu?", bạn **BẮT BUỘC** phải:
1. Vào cài đặt Chrome: `chrome://settings/downloads`
2. **Tắt (OFF)** mục: **"Ask where to save each file before downloading"** (Hỏi vị trí lưu từng tệp trước khi tải xuống).
3. Sau đó, Extension sẽ tự động tạo thư mục và lưu video theo đúng `downloadFolder` bạn gửi qua API.

---

## 🔧 THÔNG SỐ KỸ THUẬT

- **Cổng mặc định**: `3000`
- **Models hỗ trợ**: `default`, `veo3_quality`, `veo3_fast_low`, `veo2_quality`, `veo2_fast`
- **Tỉ lệ khung hình**: `landscape` (16:9), `portrait` (9:16)
- **Ký tự đặc biệt**: Extension sẽ tự động "làm sạch" (sanitize) tên file, loại bỏ các ký tự Windows không cho phép như `< > : " / \ | ? *`.

---

## � VÍ DỤ CÒN LẠI (PYTHON/NODE.JS)
Các ví dụ mã nguồn mẫu nằm trong thư mục: `api-server/examples/`
- `python_example.py`
- `nodejs_example.js`
- `curl_examples.md`
