# AutoFlow API Architecture

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        EXTERNAL CLIENTS                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐   │
│  │  Python  │  │ Node.js  │  │   cURL   │  │  Any HTTP    │   │
│  │  Script  │  │  Script  │  │  Command │  │  Client      │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘   │
└───────┼─────────────┼─────────────┼────────────────┼───────────┘
        │             │             │                │
        └─────────────┴─────────────┴────────────────┘
                              │
                    HTTP REST API (Port 3000)
                              │
        ┌─────────────────────▼─────────────────────┐
        │         API SERVER (Express)              │
        │  ┌────────────────────────────────────┐   │
        │  │  Routes & Controllers              │   │
        │  │  - /api/health                     │   │
        │  │  - /api/status                     │   │
        │  │  - /api/jobs/*                     │   │
        │  │  - /api/settings                   │   │
        │  └────────────────────────────────────┘   │
        │                                            │
        │  ┌────────────────────────────────────┐   │
        │  │  WebSocket Server (ws)             │   │
        │  │  - Bidirectional communication     │   │
        │  │  - Request/Response pattern        │   │
        │  │  - Auto-reconnect                  │   │
        │  └────────────────────────────────────┘   │
        └────────────────┬───────────────────────────┘
                         │
                WebSocket (ws://localhost:3000)
                         │
        ┌────────────────▼───────────────────────────┐
        │    CHROME EXTENSION (Service Worker)      │
        │  ┌────────────────────────────────────┐   │
        │  │  api-handler.js                    │   │
        │  │  - WebSocket client                │   │
        │  │  - Command dispatcher              │   │
        │  │  - Response handler                │   │
        │  └────────────────────────────────────┘   │
        │                                            │
        │  ┌────────────────────────────────────┐   │
        │  │  automation.js                     │   │
        │  │  - Queue management                │   │
        │  │  - Job processing                  │   │
        │  │  - Video generation                │   │
        │  └────────────────────────────────────┘   │
        │                                            │
        │  ┌────────────────────────────────────┐   │
        │  │  injector.js                       │   │
        │  │  - Script injection                │   │
        │  │  - DOM manipulation                │   │
        │  │  - Page interaction                │   │
        │  └────────────────────────────────────┘   │
        └────────────────┬───────────────────────────┘
                         │
              Chrome Scripting API
                         │
        ┌────────────────▼───────────────────────────┐
        │         GOOGLE FLOW WEB PAGE              │
        │  https://labs.google/fx/tools/flow        │
        │                                            │
        │  - Create projects                         │
        │  - Generate videos                         │
        │  - Download results                        │
        └────────────────────────────────────────────┘
```

## Request Flow

```
1. CREATE JOB
   Client → POST /api/jobs/create
        ↓
   API Server → WebSocket message
        ↓
   Extension → handleAPICommand('createJob')
        ↓
   Extension → Save to masterQueue
        ↓
   Extension → WebSocket response
        ↓
   API Server → HTTP response
        ↓
   Client ← Job created

2. START QUEUE
   Client → POST /api/jobs/start
        ↓
   API Server → WebSocket message
        ↓
   Extension → startQueue()
        ↓
   Extension → Navigate to Google Flow
        ↓
   Extension → Create new project
        ↓
   Extension → Apply settings
        ↓
   Extension → Process each task
        ↓
   Extension → Inject prompts/images
        ↓
   Extension → Click Generate
        ↓
   Extension → Wait for videos
        ↓
   Extension → Download videos
        ↓
   Extension → WebSocket response
        ↓
   API Server → HTTP response
        ↓
   Client ← Queue started

3. MONITOR PROGRESS
   Client → GET /api/status (polling)
        ↓
   API Server → WebSocket message
        ↓
   Extension → getStatus()
        ↓
   Extension → Read current state
        ↓
   Extension → WebSocket response
        ↓
   API Server → HTTP response
        ↓
   Client ← Current status
```

## Data Flow

```
┌──────────────┐
│   Client     │
│  (Python)    │
└──────┬───────┘
       │
       │ 1. Create Job Request
       │    {
       │      mode: "text-to-video",
       │      prompts: [...],
       │      settings: {...}
       │    }
       ▼
┌──────────────┐
│ API Server   │
└──────┬───────┘
       │
       │ 2. WebSocket Message
       │    {
       │      requestId: 123,
       │      command: "createJob",
       │      data: {...}
       │    }
       ▼
┌──────────────┐
│  Extension   │
│              │
│  Process:    │
│  - Validate  │
│  - Save to   │
│    Queue     │
│  - Store in  │
│    IndexedDB │
└──────┬───────┘
       │
       │ 3. Response
       │    {
       │      requestId: 123,
       │      success: true,
       │      data: {
       │        jobId: "...",
       │        job: {...}
       │      }
       │    }
       ▼
┌──────────────┐
│ API Server   │
└──────┬───────┘
       │
       │ 4. HTTP Response
       │    {
       │      success: true,
       │      data: {...}
       │    }
       ▼
┌──────────────┐
│   Client     │
└──────────────┘
```

## State Management

```
┌─────────────────────────────────────────┐
│         Extension State                 │
├─────────────────────────────────────────┤
│  isRunning: boolean                     │
│  isPaused: boolean                      │
│  stopRequested: boolean                 │
│  currentJobIndex: number                │
│  currentTaskIndex: number               │
│  masterQueue: Job[]                     │
│  taskList: Task[]                       │
│  failedPromptsList: FailedTask[]        │
│  downloadedVideoUrls: Set<string>       │
│  currentProjectId: string               │
└─────────────────────────────────────────┘
         ▲                    │
         │                    │
         │ Read              │ Update
         │                    │
         │                    ▼
┌─────────────────────────────────────────┐
│      Chrome Storage (Persistent)        │
├─────────────────────────────────────────┤
│  masterQueue: Job[]                     │
│  settings: {...}                        │
│  lastRunMode: string                    │
└─────────────────────────────────────────┘
```

## Error Handling

```
Client Request
    ↓
API Server
    ├─→ Extension not connected
    │   └─→ Return 500 error
    │
    ├─→ Request timeout (30s)
    │   └─→ Return timeout error
    │
    └─→ Extension connected
        ↓
    Send WebSocket message
        ↓
    Extension processes
        ├─→ Success
        │   └─→ Return success response
        │
        ├─→ Validation error
        │   └─→ Return error response
        │
        └─→ Processing error
            └─→ Return error response
```

## Security

```
┌─────────────────────────────────────────┐
│         Security Layers                 │
├─────────────────────────────────────────┤
│  1. Localhost only (127.0.0.1)          │
│     - No external access                │
│                                          │
│  2. CORS enabled                        │
│     - Allow local origins               │
│                                          │
│  3. Chrome Extension permissions        │
│     - Host permissions required         │
│     - Storage access controlled         │
│                                          │
│  4. WebSocket authentication            │
│     - Only one extension connection     │
│     - Request ID validation             │
│                                          │
│  5. Input validation                    │
│     - Type checking                     │
│     - Size limits (50MB)                │
└─────────────────────────────────────────┘
```
