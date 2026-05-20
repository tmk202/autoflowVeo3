# AutoFlow API Server

Local API Server to control AutoFlow Chrome Extension from external applications.

## 🚀 Installation

```bash
cd api-server
npm install
```

## 📡 Running the Server

```bash
npm start
```

Default simple URL: `http://localhost:3000`

## 📚 API Endpoints

### 1. System & Health
- `GET /api/health`: Check if Server and Extension are connected.
- `GET /api/status`: Get current extension running status, job counts, and project ID.
- `GET /api/logs?limit=100`: Get recent activity logs from the extension.
- `GET /api/settings`: Get current extension settings.
- `POST /api/settings`: Update settings (e.g., `autoDownload`, `minInitialWait`).

### 2. Job Management
- `POST /api/jobs/create`: Create a new generation job.
  - Supports `text-to-video` and `image-to-video`.
  - Supports **Complex JSON Prompts** (automatically stringified).
- `GET /api/jobs/list`: View all jobs in the master queue.
- `DELETE /api/jobs`: Clear the entire queue.
- `DELETE /api/jobs/{jobId}`: Delete a specific job.
- `POST /api/jobs/{jobId}/reset`: Reset a job status to 'pending'.

### 3. Execution Control
- `POST /api/jobs/start`: Start processing the queue.
  - Body: `{"runOnCurrentPage": false}`
- `POST /api/jobs/stop`: Emergency stop.
- `POST /api/jobs/pause`: Toggle pause/resume.

### 4. Results & Tracking
- `GET /api/jobs/downloads?limit=50`: Get history of successfully downloaded videos (filenames, URLs, prompts).
- `GET /api/jobs/failed`: Get list of prompts that failed due to Policy or Technical errors.

## 🛠 Usage Examples

### Create a Job with Complex Metadata
```bash
curl -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-video",
    "downloadFolder": "Sci-Fi_Movie",
    "prompts": [
      {
        "prompt": "Astronaut on Mars",
        "style": "cinematic",
        "camera": "wide shot",
        "mood": "epic"
      }
    ]
  }'
```

### Start Generating
```bash
curl -X POST http://localhost:3000/api/jobs/start
```

## 📐 Supported Constants

- **Models**: `default`, `veo3_quality`, `veo3_fast_low`, `veo2_quality`, `veo2_fast`
- **Aspect Ratios**: `landscape` (16:9), `portrait` (9:16)
- **Repeat Count**: `1`, `2`, `3`, `4`

## 📝 Note for Auto-Download
For seamless downloading without prompts, ensure **"Ask where to save each file before downloading"** is turned **OFF** in `chrome://settings/downloads`.
