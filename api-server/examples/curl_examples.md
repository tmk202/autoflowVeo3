# AutoFlow API - cURL Examples

## Health Check

```bash
curl http://localhost:3000/api/health
```

## Get Status

```bash
curl http://localhost:3000/api/status
```

## Create Text-to-Video Job

```bash
curl -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-video",
    "prompts": [
      "A beautiful sunset over the ocean",
      "A cat playing with a ball"
    ],
    "downloadFolder": "cURL Test",
    "repeatCount": 2,
    "model": "default",
    "aspectRatio": "landscape"
  }'
```

## Create Image-to-Video Job

```bash
# First, convert image to base64
IMAGE_BASE64=$(base64 -w 0 image.jpg)

curl -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d "{
    \"mode\": \"image-to-video\",
    \"prompts\": [\"Make this image come to life\"],
    \"images\": [{
      \"dataUrl\": \"data:image/jpeg;base64,$IMAGE_BASE64\",
      \"name\": \"image.jpg\",
      \"type\": \"image/jpeg\"
    }],
    \"downloadFolder\": \"I2V Test\",
    \"repeatCount\": 1,
    \"model\": \"veo3_quality\",
    \"aspectRatio\": \"portrait\"
  }"
```

## Start Queue

```bash
curl -X POST http://localhost:3000/api/jobs/start \
  -H "Content-Type: application/json" \
  -d '{"runOnCurrentPage": false}'
```

## Stop Queue

```bash
curl -X POST http://localhost:3000/api/jobs/stop
```

## Pause/Resume Queue

```bash
curl -X POST http://localhost:3000/api/jobs/pause
```

## Get Queue List

```bash
curl http://localhost:3000/api/jobs/list
```

## Delete Job

```bash
curl -X DELETE http://localhost:3000/api/jobs/{JOB_ID}
```

## Clear All Queue

```bash
curl -X DELETE http://localhost:3000/api/jobs
```

## Reset Job

```bash
curl -X POST http://localhost:3000/api/jobs/{JOB_ID}/reset
```

## Get Failed Tasks

```bash
curl http://localhost:3000/api/jobs/failed
```

## Get Settings

```bash
curl http://localhost:3000/api/settings
```

## Update Settings

```bash
curl -X POST http://localhost:3000/api/settings \
  -H "Content-Type: application/json" \
  -d '{
    "autoDownload": true,
    "minInitialWait": "90",
    "maxInitialWait": "120",
    "language": "vi"
  }'
```

## Complete Workflow Example

```bash
#!/bin/bash

# 1. Check health
echo "Checking server health..."
curl http://localhost:3000/api/health
echo -e "\n"

# 2. Create job
echo "Creating job..."
JOB_RESPONSE=$(curl -s -X POST http://localhost:3000/api/jobs/create \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "text-to-video",
    "prompts": [
      "A beautiful sunset",
      "A cat playing"
    ],
    "downloadFolder": "Bash Script Test",
    "repeatCount": 1
  }')
echo $JOB_RESPONSE
echo -e "\n"

# 3. Start queue
echo "Starting queue..."
curl -s -X POST http://localhost:3000/api/jobs/start \
  -H "Content-Type: application/json" \
  -d '{"runOnCurrentPage": false}'
echo -e "\n"

# 4. Monitor progress
echo "Monitoring progress..."
while true; do
  STATUS=$(curl -s http://localhost:3000/api/status)
  IS_RUNNING=$(echo $STATUS | jq -r '.data.isRunning')
  
  if [ "$IS_RUNNING" = "false" ]; then
    echo "Queue completed!"
    break
  fi
  
  CURRENT_JOB=$(echo $STATUS | jq -r '.data.currentJobIndex')
  TOTAL_JOBS=$(echo $STATUS | jq -r '.data.totalJobs')
  DOWNLOADED=$(echo $STATUS | jq -r '.data.downloadedVideos')
  
  echo "Progress: Job $((CURRENT_JOB + 1))/$TOTAL_JOBS, Downloaded: $DOWNLOADED videos"
  sleep 5
done

# 5. Get final status
echo -e "\nFinal status:"
curl -s http://localhost:3000/api/status | jq
```

## PowerShell Examples (Windows)

### Health Check
```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/health" -Method Get
```

### Create Job
```powershell
$body = @{
    mode = "text-to-video"
    prompts = @(
        "A beautiful sunset",
        "A cat playing"
    )
    downloadFolder = "PowerShell Test"
    repeatCount = 1
    model = "default"
    aspectRatio = "landscape"
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/jobs/create" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

### Start Queue
```powershell
$body = @{
    runOnCurrentPage = $false
} | ConvertTo-Json

Invoke-RestMethod -Uri "http://localhost:3000/api/jobs/start" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
```

### Monitor Progress
```powershell
while ($true) {
    $status = Invoke-RestMethod -Uri "http://localhost:3000/api/status" -Method Get
    
    if (-not $status.data.isRunning) {
        Write-Host "Queue completed!"
        break
    }
    
    $currentJob = $status.data.currentJobIndex + 1
    $totalJobs = $status.data.totalJobs
    $downloaded = $status.data.downloadedVideos
    
    Write-Host "Progress: Job $currentJob/$totalJobs, Downloaded: $downloaded videos"
    Start-Sleep -Seconds 5
}
```
