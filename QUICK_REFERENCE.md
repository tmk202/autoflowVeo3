# 🚀 AUTOFLOW API - QUICK REFERENCE

## 📡 Server

```bash
# Start server
cd api-server
npm start

# Or use quick start (Windows)
.\start.ps1

# Server runs at: http://localhost:3000
# WebSocket at: ws://localhost:3000
```

## 🔌 Connection Status

```bash
# Check if server is running and extension is connected
curl http://localhost:3000/api/health

# Response:
# {
#   "success": true,
#   "extensionConnected": true  ← Must be true!
# }
```

## 📝 Common Commands

### Create Text-to-Video Job

```bash
curl -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-video",
    "prompts": ["Your prompt here"],
    "downloadFolder": "My Videos",
    "repeatCount": 1,
    "model": "default",
    "aspectRatio": "landscape"
  }'
```

### Start Queue

```bash
curl -X POST http://localhost:3000/api/jobs/start \
  -H "Content-Type: application/json" \
  -d '{"runOnCurrentPage": false}'
```

### Check Status

```bash
curl http://localhost:3000/api/status
```

### Stop Queue

```bash
curl -X POST http://localhost:3000/api/jobs/stop
```

## 🐍 Python Quick Start

```python
import requests

BASE = "http://localhost:3000/api"

# Create job
requests.post(f"{BASE}/jobs/create", json={
    "mode": "text-to-video",
    "prompts": ["A beautiful sunset"],
    "downloadFolder": "My Videos"
})

# Start
requests.post(f"{BASE}/jobs/start")

# Monitor
while True:
    s = requests.get(f"{BASE}/status").json()
    if not s['data']['isRunning']:
        break
    print(f"Progress: {s['data']['downloadedVideos']} videos")
    time.sleep(5)
```

## 📊 Models

| Model | Description |
|-------|-------------|
| `default` | Veo 3.1 Fast (recommended) |
| `veo3_quality` | Veo 3.1 Quality (slower, better) |
| `veo3_fast_low` | Veo 3.1 Fast Low Priority |
| `veo2_quality` | Veo 2 Quality |
| `veo2_fast` | Veo 2 Fast |

## 📐 Aspect Ratios

- `landscape` - 16:9 (horizontal)
- `portrait` - 9:16 (vertical)

## 🔢 Repeat Count

- `1`, `2`, `3`, or `4` videos per prompt/image

## 🔍 Troubleshooting

| Problem | Solution |
|---------|----------|
| Extension not connected | Reload extension at chrome://extensions/ |
| Port 3000 in use | Use different port: `PORT=8080 npm start` |
| Request timeout | Extension might be busy, wait and retry |
| Cannot create job | Stop current queue first |

## 📚 Full Documentation

- **Complete Guide**: `API_GUIDE.md`
- **API Reference**: `api-server/README.md`
- **Architecture**: `ARCHITECTURE.md`
- **Examples**: `api-server/examples/`

## 🎯 Quick Test

```bash
cd api-server
node test.js
```

## 💡 Pro Tips

1. **Batch Processing**: Create multiple jobs before starting
2. **Monitor Progress**: Poll `/api/status` every 5 seconds
3. **Error Handling**: Check `/api/jobs/failed` for errors
4. **Auto-Download**: Enable in settings for automatic video downloads

---

**Need Help?** Check `API_GUIDE.md` for detailed documentation!
