# Phân Tích Luồng Xử Lý Extension AutoFlow

## 📋 Mục Lục
1. [Tổng Quan Kiến Trúc](#tổng-quan-kiến-trúc)
2. [Luồng Khởi Động](#luồng-khởi-động)
3. [Luồng Tạo Job](#luồng-tạo-job)
4. [Luồng Xử Lý Queue](#luồng-xử-lý-queue)
5. [Luồng Tạo Video](#luồng-tạo-video)
6. [Luồng Download Video](#luồng-download-video)
7. [Luồng API Control](#luồng-api-control)
8. [State Management](#state-management)
9. [Error Handling](#error-handling)

---

## 🏗️ Tổng Quan Kiến Trúc

### **Cấu Trúc Module**

```
AutoFlow Extension
├── background.js          # Service Worker - Entry point
├── sidepanel.js          # UI Initialization
├── state.js              # Global State Management
├── config.js             # Configuration Loader
├── handlers.js           # Event Handlers
├── automation.js         # Core Automation Logic
├── injector.js           # Page Script Injection
├── scanner.js            # Video Scanner & Downloader
├── api-handler.js        # WebSocket API Handler
└── ui.js                 # UI Updates
```

### **Luồng Dữ Liệu Chính**

```
User Input → Handlers → State → Automation → Injector → Google Flow Page
                ↓                    ↓
         Chrome Storage        Scanner → Downloader
                                    ↓
                            Downloaded Videos
```

---

## 🚀 Luồng Khởi Động

### **1. Extension Load (background.js)**

```javascript
// background.js - Line 5
connectToAPIServer();  // Kết nối WebSocket API Server
```

**Nhiệm vụ:**
- Kết nối đến local API server (ws://localhost:3000)
- Lắng nghe sự kiện click vào extension icon
- Xử lý download requests

### **2. Side Panel Initialization (sidepanel.js)**

```mermaid
graph TD
    A[DOMContentLoaded] --> B[Query DOM Elements]
    B --> C{All Elements Found?}
    C -->|No| D[Disable UI & Show Error]
    C -->|Yes| E[Fetch Config from Worker]
    E --> F{Config Loaded?}
    F -->|No| G[Disable UI & Show Error]
    F -->|Yes| H[Load Settings from Storage]
    H --> I[Set Language]
    I --> J[Attach Event Listeners]
    J --> K[Update UI State]
    K --> L[Ready to Use]
```

**Chi tiết từng bước:**

#### **Bước 1: Query DOM Elements**
```javascript
// sidepanel.js - Line 34
queryDOMElements();
```
- Lấy tất cả các element cần thiết từ DOM
- Lưu vào `dom` object để sử dụng toàn cục

#### **Bước 2: Fetch Configuration**
```javascript
// sidepanel.js - Line 63
const configLoaded = await fetchConfigAndAuthorInfo();
```

**Gọi đến Cloudflare Worker:**
```javascript
// config.js - Line 14
const response = await fetch(WORKER_URL, {
  method: 'GET',
  headers: {
    'X-AutoFlow-Key': 'af-key-v1-duckmartians-initial-release',
    'X-Extension-Id': extensionId,
    'Content-Type': 'application/json'
  }
});
```

**Nhận về:**
- `selectors`: XPath selectors cho các element trên Google Flow
- `authorInfo`: Thông tin tác giả
- `otherTools`: Danh sách công cụ khác

#### **Bước 3: Load Settings**
```javascript
// sidepanel.js - Line 71
loadSettings(() => {
  setLanguage(state.currentLang);
  updateUIAfterModeChange();
  attachEventListeners();
  updateButtonStates();
});
```

**Load từ Chrome Storage:**
- `mode`: text-to-video hoặc image-to-video
- `prompts`: Danh sách prompts
- `videoCount`: Số video mỗi prompt
- `model`: Model AI (veo2_fast, veo3_quality, etc.)
- `aspectRatio`: landscape hoặc portrait
- `masterQueue`: Queue các job đang chờ
- `autoDownload`: Bật/tắt auto download
- `currentLang`: Ngôn ngữ (vi/en)

---

## 📝 Luồng Tạo Job

### **Quy Trình Tạo Job Mới**

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant Handler
    participant State
    participant Storage
    participant IndexedDB

    User->>UI: Click "Add to Queue"
    UI->>Handler: handleAddToQueueClick()
    Handler->>Handler: Validate Input
    
    alt Image-to-Video Mode
        Handler->>IndexedDB: saveImage() for each image
        IndexedDB-->>Handler: Return image metadata
    end
    
    Handler->>Handler: Create Job Object
    Handler->>State: Push to masterQueue
    State->>Storage: Save masterQueue
    Handler->>UI: Update Queue Modal
    Handler->>UI: Clear Input Fields
```

### **Chi Tiết Code Flow**

#### **1. User Input Validation**
```javascript
// handlers.js - Line 179-214
async function handleAddToQueueClick() {
  const mode = dom.modeSelector.value;
  const prompts = dom.promptsTextarea.value.trim().split(/[\r\n]{2,}/);
  const images = [...state.imageFileList];
  
  // Validate
  if (mode === 'text-to-video' && prompts.length === 0) {
    logMessage('No prompts provided', 'error');
    return;
  }
  
  if (mode === 'image-to-video' && images.length === 0) {
    logMessage('No images provided', 'error');
    return;
  }
}
```

#### **2. Image Processing (I2V Mode)**
```javascript
// handlers.js - Line 216-231
if (mode === 'image-to-video') {
  for (const img of images) {
    const imageMetadata = await saveImage(img);  // Save to IndexedDB
    imageTasks.push(imageMetadata);
  }
}
```

**IndexedDB Structure:**
```javascript
{
  id: "timestamp_random",
  name: "image.png",
  type: "image/png",
  size: 1024000,
  lastModified: 1234567890
}
```

#### **3. Create Job Object**
```javascript
// handlers.js - Line 234-247
const newJob = {
  id: Date.now().toString(),
  mode: mode,
  prompts: prompts,
  images: imageTasks,
  downloadFolder: downloadFolder,
  repeatCount: repeatCount,
  model: model,
  aspectRatio: aspectRatio,
  startFrom: startFrom,
  status: 'pending',
  progress: { completed: 0, total: prompts.length },
  currentIndex: 0
};
```

#### **4. Save to Queue**
```javascript
// handlers.js - Line 249-250
state.masterQueue.push(newJob);
chrome.storage.local.set({ masterQueue: state.masterQueue });
```

---

## ⚙️ Luồng Xử Lý Queue

### **Start Queue Flow**

```mermaid
graph TD
    A[User Click Start] --> B{Choose Start Mode}
    B -->|New Project| C[Navigate to Flow Homepage]
    B -->|Current Project| D[Stay on Current Project]
    
    C --> E[Click New Project Button]
    E --> F[Wait for Project Page Load]
    
    D --> G[Get Current Project ID]
    F --> G
    
    G --> H[Apply Page Settings]
    H --> I[Set Zoom to 50%]
    I --> J[Scan Existing Videos]
    J --> K[Apply Grid View]
    K --> L[Set Video Count]
    L --> M[Set Model]
    M --> N[Set Aspect Ratio]
    N --> O[Select Mode T2V/I2V]
    
    O --> P[Start Scanner if Auto-Download]
    P --> Q[Process Job Loop]
```

### **Chi Tiết Từng Bước**

#### **1. Start Queue**
```javascript
// automation.js - Line 96
export async function startQueue(runFirstJobOnCurrentPage = false) {
  // Find first pending job
  const firstJobIndex = state.masterQueue.findIndex(j => j.status === 'pending');
  
  if (firstJobIndex === -1) {
    logMessage('No pending jobs', 'warn');
    return;
  }
  
  // Initialize state
  state.isRunning = true;
  state.stopRequested = false;
  state.isPaused = false;
  state.currentJobIndex = firstJobIndex;
  state.failedPromptsList = [];
  
  // Start processing
  await runNextJob(runFirstJobOnCurrentPage);
}
```

#### **2. Navigate to Google Flow**
```javascript
// automation.js - Line 224
await chrome.tabs.update(state.flowTabId, { 
  url: "https://labs.google/fx/tools/flow" 
});

// Wait for page load
await new Promise((resolve, reject) => {
  const listener = (tabId, changeInfo, updatedTab) => {
    if (tabId === state.flowTabId && 
        updatedTab.url?.includes("/tools/flow") && 
        changeInfo.status === 'complete') {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }
  };
  chrome.tabs.onUpdated.addListener(listener);
  setTimeout(() => reject(new Error('Timeout')), 60000);
});
```

#### **3. Click New Project Button**
```javascript
// automation.js - Line 250
const clicked = await injectScript(clickNewProjectButton);

// injector.js - Line 98
export function clickNewProjectButton(injectedSelectors) {
  const configXPath = injectedSelectors?.NEW_PROJECT_BUTTON_XPATH;
  const button = document.evaluate(configXPath, document, null, 
                                   XPathResult.FIRST_ORDERED_NODE_TYPE, null)
                          .singleNodeValue;
  if (button) {
    button.click();
    return true;
  }
  return false;
}
```

#### **4. Apply Page Settings**
```javascript
// automation.js - Line 49
export async function applyPageSettings(job) {
  // Set zoom to 50%
  await chrome.tabs.setZoom(state.flowTabId, 0.5);
  
  // Apply grid view
  await applyGridView();
  
  // Scan existing videos
  const existingUrls = await injectScript(scanExistingVideos);
  existingUrls.forEach(url => state.downloadedVideoUrls.add(url));
  
  // Set video count, model, aspect ratio
  const settingsApplied = await injectScript(setInitialSettings, 
    [videoCount, model, aspectRatio]);
  
  // Select mode (T2V or I2V)
  if (job.mode === 'image-to-video') {
    await injectScript(selectImageMode);
  } else {
    await injectScript(selectTextMode);
  }
}
```

---

## 🎬 Luồng Tạo Video

### **Process Job Loop**

```mermaid
graph TD
    A[Start Job Loop] --> B{More Tasks?}
    B -->|No| C[Job Complete]
    B -->|Yes| D[Get Next Task]
    
    D --> E{Mode?}
    E -->|Text-to-Video| F[Process Prompt]
    E -->|Image-to-Video| G[Process Image + Prompt]
    
    F --> H[Inject Prompt to Textarea]
    G --> I[Upload Image]
    I --> J[Crop Image]
    J --> H
    
    H --> K[Click Generate Button]
    K --> L{Check for Errors}
    
    L -->|Queue Full| M[Wait & Retry]
    L -->|Policy Error| N[Mark Failed & Skip]
    L -->|Success| O[Wait for Video Generation]
    
    M --> K
    N --> P[Next Task]
    O --> P
    P --> B
    
    C --> Q{More Jobs?}
    Q -->|Yes| R[Next Job]
    Q -->|No| S[All Complete]
```

### **Chi Tiết Xử Lý Task**

#### **1. Text-to-Video Processing**
```javascript
// automation.js - Line 488-493
success = await injectScript(processPromptOnPage, 
  [task.prompt, 
   state.selectors.PROMPT_TEXTAREA_ID, 
   state.selectors.GENERATE_BUTTON_XPATH]);

// injector.js - Line 128
export async function processPromptOnPage(prompt, textareaId, buttonXPath) {
  // 1. Focus textarea
  const promptInput = document.getElementById(textareaId);
  promptInput.focus();
  await new Promise(r => setTimeout(r, 50));
  
  // 2. Set value using native setter
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")
        .set.call(promptInput, prompt);
  
  // 3. Trigger input event
  promptInput.dispatchEvent(new Event('input', { bubbles: true }));
  await new Promise(r => setTimeout(r, 50));
  
  // 4. Blur
  promptInput.blur();
  
  // 5. Wait for Generate button to be enabled
  for (let i = 0; i < 30; i++) {
    const generateButton = document.evaluate(buttonXPath, document, null, 
                                            XPathResult.FIRST_ORDERED_NODE_TYPE, null)
                                   .singleNodeValue;
    
    if (generateButton && !generateButton.disabled) {
      generateButton.click();
      
      // 6. Check for errors
      await new Promise(r => setTimeout(r, 1000));
      
      for (let j = 0; j < 10; j++) {
        const queueFull = document.evaluate(
          injectedSelectors.QUEUE_FULL_POPUP_XPATH, 
          document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
        ).singleNodeValue;
        
        if (queueFull) return 'QUEUE_FULL';
        
        const policyError = document.evaluate(
          injectedSelectors.PROMPT_POLICY_ERROR_POPUP_XPATH,
          document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
        ).singleNodeValue;
        
        if (policyError) return 'POLICY_PROMPT';
        
        await new Promise(r => setTimeout(r, 1000));
      }
      
      return true;
    }
    
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  
  return false;
}
```

#### **2. Image-to-Video Processing**
```javascript
// injector.js - Line 320
export async function processImageAndPromptOnPage(
  dataUrl, fileName, fileType, prompt, aspectRatio, injectedSelectors
) {
  // 1. Click "Add Image" button
  const addImageButton = document.evaluate(
    injectedSelectors.START_IMAGE_ADD_BUTTON_XPATH,
    document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
  ).singleNodeValue;
  addImageButton.click();
  await new Promise(r => setTimeout(r, 2000));
  
  // 2. Find hidden file input
  const inputsSnapshot = document.evaluate(
    injectedSelectors.HIDDEN_FILE_INPUT_XPATH,
    document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null
  );
  const inputElement = inputsSnapshot.snapshotItem(inputsSnapshot.snapshotLength - 1);
  
  // 3. Convert dataUrl to File
  const response = await fetch(dataUrl);
  const blob = await response.blob();
  const file = new File([blob], fileName, { type: fileType });
  
  // 4. Inject file to input
  const dataTransfer = new DataTransfer();
  dataTransfer.items.add(file);
  inputElement.files = dataTransfer.files;
  inputElement.dispatchEvent(new Event('change', { bubbles: true }));
  
  // 5. Wait for upload spinner
  let uploadSpinner = document.evaluate(
    injectedSelectors.UPLOAD_SPINNER_XPATH,
    document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
  ).singleNodeValue;
  
  while (uploadSpinner && timeout > 0) {
    await new Promise(r => setTimeout(r, 500));
    timeout -= 500;
    uploadSpinner = document.evaluate(...).singleNodeValue;
  }
  
  // 6. Set crop ratio
  const cropRatioDropdown = document.evaluate(
    injectedSelectors.IMAGE_CROP_RATIO_DROPDOWN_XPATH,
    document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
  ).singleNodeValue;
  cropRatioDropdown.click();
  
  const ratioXPath = (aspectRatio === 'portrait') 
    ? injectedSelectors.IMAGE_CROP_RATIO_PORTRAIT_XPATH 
    : injectedSelectors.IMAGE_CROP_RATIO_LANDSCAPE_XPATH;
  
  const ratioOption = document.evaluate(ratioXPath, ...).singleNodeValue;
  ratioOption.click();
  
  // 7. Click "Crop and Save"
  const cropSaveButton = document.evaluate(
    injectedSelectors.CROP_AND_SAVE_BUTTON_XPATH,
    document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
  ).singleNodeValue;
  cropSaveButton.click();
  
  // 8. Inject prompt (same as T2V)
  const promptInput = document.getElementById(injectedSelectors.PROMPT_TEXTAREA_ID);
  promptInput.focus();
  Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")
        .set.call(promptInput, prompt);
  promptInput.dispatchEvent(new Event('input', { bubbles: true }));
  
  // 9. Wait for Generate button & click
  while (timeElapsed < timeout) {
    // Check for policy errors
    const policyErrorImage = document.evaluate(
      injectedSelectors.IMAGE_POLICY_ERROR_POPUP_XPATH,
      document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
    ).singleNodeValue;
    
    if (policyErrorImage) return 'POLICY_IMAGE';
    
    const generateButton = document.evaluate(
      injectedSelectors.GENERATE_BUTTON_XPATH,
      document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null
    ).singleNodeValue;
    
    if (generateButton && !generateButton.disabled) {
      generateButton.click();
      
      // Check for errors
      for (let j = 0; j < 10; j++) {
        const queueFull = document.evaluate(...).singleNodeValue;
        if (queueFull) return 'QUEUE_FULL';
        
        const policyErrorPrompt = document.evaluate(...).singleNodeValue;
        if (policyErrorPrompt) return 'POLICY_PROMPT';
        
        await new Promise(r => setTimeout(r, 1000));
      }
      
      return true;
    }
    
    await new Promise(resolve => setTimeout(resolve, 1000));
    timeElapsed += 1000;
  }
  
  return false;
}
```

#### **3. Error Handling & Retry Logic**
```javascript
// automation.js - Line 414-537
for (let retry = 0; retry <= state.MAX_RETRIES; retry++) {
  if (retry > 0) {
    // Reload page
    await chrome.tabs.reload(state.flowTabId, { bypassCache: true });
    await waitForTabLoad(state.flowTabId);
    await applyPageSettings(job);
    
    // Check if queue is still full
    const stillFull = await handleQueueFullAfterReload();
    if (!stillFull) {
      taskHasFailed = true;
      break;
    }
  }
  
  // Process task
  const success = await injectScript(...);
  
  if (success === true) {
    taskHasFailed = false;
    break;
  } else if (success === 'QUEUE_FULL') {
    const cleared = await handleQueueFull();
    if (cleared) {
      retry--;  // Don't count this as a retry
      continue;
    }
  } else if (success === 'POLICY_IMAGE' || success === 'POLICY_PROMPT') {
    isPolicyError = true;
    addFailedPrompt(task.item, reason, task.index, state.currentJobIndex);
    break;  // Don't retry policy errors
  } else {
    taskHasFailed = true;
    if (retry === state.MAX_RETRIES) {
      addFailedPrompt(task.item, reason, task.index, state.currentJobIndex);
    }
  }
}
```

#### **4. Queue Full Handling**
```javascript
// automation.js - Line 370-386
async function handleQueueFull() {
  // Poll 10 times, every 10 seconds
  let result = await pollForQueueClear(10, 10000, 0);
  if (result === 'CLEARED') return true;
  
  // Wait 30 seconds
  await interruptibleSleep(30000);
  
  // Poll again 10 times
  result = await pollForQueueClear(10, 10000, 10);
  if (result === 'CLEARED') return true;
  
  return false;
}

async function pollForQueueClear(attempts, delay, logOffset) {
  for (let i = 1; i <= attempts; i++) {
    const isQueueFull = await injectScript(scanForQueueFullPopup);
    
    if (!isQueueFull) {
      logMessage('Queue cleared after wait', 'info');
      return 'CLEARED';
    }
    
    logMessage(`Queue full, retrying ${i + logOffset}/30`, 'warn');
    await interruptibleSleep(delay);
  }
  
  return 'STILL_FULL';
}
```

---

## 📥 Luồng Download Video

### **Video Scanner Flow**

```mermaid
sequenceDiagram
    participant Timer
    participant Scanner
    participant Injector
    participant Page
    participant Downloader
    participant Storage

    Timer->>Scanner: Every 5 seconds
    Scanner->>Injector: findAndGroupNewVideos()
    Injector->>Page: Scan for video elements
    Page-->>Injector: Return video URLs
    Injector-->>Scanner: Grouped results
    
    Scanner->>Scanner: Match with pending tasks
    Scanner->>Scanner: Filter new videos
    
    loop For each new video
        Scanner->>Storage: Add to downloadedVideoUrls
        Scanner->>Downloader: chrome.runtime.sendMessage()
        Downloader->>Chrome: chrome.downloads.download()
        Chrome-->>Downloader: Download ID
        Downloader-->>Scanner: Success/Failure
        Scanner->>Scanner: Update task status
    end
```

### **Chi Tiết Code**

#### **1. Start Scanner**
```javascript
// automation.js - Line 322-327
if (dom.autoDownloadCheckbox.checked) {
  startScanner('main');
  logMessage('Scanner started, interval: 5s', 'info');
} else {
  logMessage('Auto-scan is off', 'info');
}

// scanner.js - Line 102-105
export function startScanner(type) {
  stopScanner();
  state.downloadInterval = setInterval(scanAndDownloadVideos, state.scanIntervalMs);
}
```

#### **2. Scan and Download**
```javascript
// scanner.js - Line 8-99
async function scanAndDownloadVideos() {
  if (!dom.autoDownloadCheckbox.checked || !state.flowTabId) return;
  
  // Get grouped results from page
  let groupedResults = await injectScript(findAndGroupNewVideos, 
    [Array.from(state.downloadedVideoUrls)]);
  
  if (!Array.isArray(groupedResults) || groupedResults.length === 0) return;
  
  for (const result of groupedResults) {
    // Find matching task
    const task = state.masterTaskList.find(
      t => t.prompt.trim() === result.prompt.trim() && t.status === "pending"
    );
    
    if (!task) continue;
    
    const jobForThisTask = state.masterQueue.find(j => j.id === task.jobId);
    if (!jobForThisTask) continue;
    
    // Filter new videos
    const newVideoUrls = result.videos.filter(
      url => !state.downloadedVideoUrls.has(url.split('?')[0])
    );
    
    if (newVideoUrls.length === 0) continue;
    
    logMessage(`Found ${newVideoUrls.length} new videos`, 'info');
    
    // Download each video
    for (const videoUrl of newVideoUrls) {
      if (task.foundVideos >= task.expectedVideos) break;
      
      const cleanVideoUrl = videoUrl.split('?')[0];
      if (state.downloadedVideoUrls.has(cleanVideoUrl)) continue;
      
      state.downloadedVideoUrls.add(cleanVideoUrl);
      task.foundVideos++;
      state.newlyDownloadedCount++;
      
      // Generate filename
      const subIndex = 'abcdefghijklmnopqrstuvwxyz'[task.foundVideos - 1];
      const timestamp = '20260107_152000';
      const filename = `${task.index}.${subIndex}. ${timestamp}.mp4`;
      const folderName = jobForThisTask.downloadFolder || 'Flow Downloads';
      const finalFilename = `${folderName}/${filename}`;
      
      // Send download request to background
      chrome.runtime.sendMessage(
        { type: 'downloadFile', url: videoUrl, filename: finalFilename },
        (response) => {
          if (response?.success) {
            logMessage(`Downloaded: ${finalFilename}`, 'success');
            
            if (task.foundVideos >= task.expectedVideos) {
              task.status = "complete";
              logMessage(`Task ${task.index} complete`, 'success');
            }
          } else {
            // Rollback on failure
            state.downloadedVideoUrls.delete(cleanVideoUrl);
            task.foundVideos--;
            state.newlyDownloadedCount--;
          }
        }
      );
      
      await interruptibleSleep(300);
    }
  }
}
```

#### **3. Find Videos on Page**
```javascript
// injector.js - Line 468-518
export function findAndGroupNewVideos(processedUrls, injectedSelectors) {
  const results = [];
  const containerXPath = injectedSelectors.RESULT_CONTAINER_XPATH;
  const promptXPath = injectedSelectors.PROMPT_IN_CONTAINER_XPATH;
  const videoXPath = injectedSelectors.VIDEOS_IN_CONTAINER_XPATH;
  
  // Find all result containers
  const containerIterator = document.evaluate(
    containerXPath, document, null, 
    XPathResult.ORDERED_NODE_ITERATOR_TYPE, null
  );
  
  let container = containerIterator.iterateNext();
  
  while (container) {
    // Find prompt in container
    const promptElement = document.evaluate(
      promptXPath, container, null,
      XPathResult.FIRST_ORDERED_NODE_TYPE, null
    ).singleNodeValue;
    
    if (promptElement && promptElement.textContent) {
      const foundPromptText = promptElement.textContent.trim();
      const newVideosInBlock = [];
      
      // Find all videos in container
      const videoIterator = document.evaluate(
        videoXPath, container, null,
        XPathResult.ORDERED_NODE_ITERATOR_TYPE, null
      );
      
      let videoElement = videoIterator.iterateNext();
      while (videoElement) {
        const videoSrc = videoElement.getAttribute('src');
        
        if (videoSrc && videoSrc.startsWith('http')) {
          const cleanVideoSrc = videoSrc.split('?')[0];
          
          if (!processedUrls.includes(cleanVideoSrc)) {
            newVideosInBlock.push(videoSrc);
          }
        }
        
        videoElement = videoIterator.iterateNext();
      }
      
      if (newVideosInBlock.length > 0) {
        results.push({
          prompt: foundPromptText,
          videos: newVideosInBlock
        });
      }
    }
    
    container = containerIterator.iterateNext();
  }
  
  return results;
}
```

#### **4. Background Download Handler**
```javascript
// background.js - Line 18-36
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'downloadFile') {
    if (message.url && message.filename) {
      chrome.downloads.download({
        url: message.url,
        filename: message.filename,
        conflictAction: 'uniquify'
      }, (downloadId) => {
        if (chrome.runtime.lastError) {
          sendResponse({ 
            success: false, 
            error: chrome.runtime.lastError.message 
          });
        } else if (downloadId === undefined) {
          sendResponse({ 
            success: false, 
            error: "Download failed: downloadId is undefined." 
          });
        } else {
          sendResponse({ success: true, downloadId: downloadId });
        }
      });
      
      return true;  // Keep message channel open
    } else {
      sendResponse({ 
        success: false, 
        error: "Invalid message parameters" 
      });
    }
  }
});
```

---

## 🔌 Luồng API Control

### **WebSocket Communication**

```mermaid
sequenceDiagram
    participant Client
    participant APIServer
    participant WebSocket
    participant Extension
    participant Automation

    Client->>APIServer: POST /api/jobs/create
    APIServer->>WebSocket: Send command
    WebSocket->>Extension: onmessage
    Extension->>Extension: handleAPICommand('createJob')
    Extension->>Extension: Create job & save to queue
    Extension->>WebSocket: Send response
    WebSocket->>APIServer: Resolve promise
    APIServer->>Client: HTTP response
```

### **Chi Tiết Implementation**

#### **1. Extension Connect to API Server**
```javascript
// api-handler.js - Line 11-70
export function connectToAPIServer() {
  if (ws && ws.readyState === WebSocket.OPEN) return;
  
  console.log('🔌 Connecting to API server...');
  
  ws = new WebSocket('ws://localhost:3000');
  
  ws.onopen = () => {
    console.log('✅ Connected to API server');
    if (reconnectInterval) {
      clearInterval(reconnectInterval);
      reconnectInterval = null;
    }
  };
  
  ws.onmessage = async (event) => {
    const message = JSON.parse(event.data);
    console.log('📨 Received command from API:', message);
    
    const response = await handleAPICommand(message);
    
    // Send response back
    ws.send(JSON.stringify({
      requestId: message.requestId,
      ...response
    }));
  };
  
  ws.onclose = () => {
    console.log('❌ Disconnected from API server');
    ws = null;
    
    // Auto reconnect every 5 seconds
    if (!reconnectInterval) {
      reconnectInterval = setInterval(() => {
        console.log('🔄 Attempting to reconnect...');
        connectToAPIServer();
      }, 5000);
    }
  };
}
```

#### **2. Handle API Commands**
```javascript
// api-handler.js - Line 85-141
async function handleAPICommand(message) {
  const { command, data } = message;
  
  switch (command) {
    case 'getStatus':
      return await getStatus();
    
    case 'createJob':
      return await createJob(data);
    
    case 'startQueue':
      return await startQueueCommand(data);
    
    case 'stopQueue':
      return await stopQueueCommand();
    
    case 'pauseQueue':
      return await pauseQueueCommand();
    
    case 'getQueue':
      return await getQueue();
    
    case 'deleteJob':
      return await deleteJob(data);
    
    case 'clearQueue':
      return await clearQueue();
    
    case 'resetJob':
      return await resetJob(data);
    
    default:
      return {
        success: false,
        error: `Unknown command: ${command}`
      };
  }
}
```

#### **3. Create Job via API**
```javascript
// api-handler.js - Line 164-248
async function createJob(data) {
  const { mode, prompts, images, downloadFolder, repeatCount, 
          model, aspectRatio, startFrom } = data;
  
  // Validate
  if (!mode || !prompts || !Array.isArray(prompts)) {
    return {
      success: false,
      error: 'Missing required fields: mode, prompts'
    };
  }
  
  if (mode === 'image-to-video' && (!images || !Array.isArray(images))) {
    return {
      success: false,
      error: 'Image-to-video mode requires images array'
    };
  }
  
  let imageTasks = [];
  
  // Process images for I2V mode
  if (mode === 'image-to-video') {
    for (let i = 0; i < images.length; i++) {
      const imageData = images[i];
      
      // Convert base64 to File
      const response = await fetch(imageData.dataUrl || imageData);
      const blob = await response.blob();
      const file = new File([blob], imageData.name || `image_${i + 1}.png`, {
        type: imageData.type || 'image/png'
      });
      
      // Save to IndexedDB
      const metadata = await saveImage(file);
      imageTasks.push(metadata);
    }
  }
  
  // Create job
  const newJob = {
    id: Date.now().toString(),
    mode: mode,
    prompts: prompts,
    images: imageTasks,
    downloadFolder: downloadFolder || 'API Downloads',
    repeatCount: repeatCount || 1,
    model: model || 'default',
    aspectRatio: aspectRatio || 'landscape',
    startFrom: startFrom || 1,
    status: 'pending',
    progress: {
      completed: 0,
      total: mode === 'image-to-video' ? imageTasks.length : prompts.length
    },
    currentIndex: 0
  };
  
  state.masterQueue.push(newJob);
  await chrome.storage.local.set({ masterQueue: state.masterQueue });
  
  return {
    success: true,
    data: {
      jobId: newJob.id,
      message: 'Job created successfully',
      job: newJob
    }
  };
}
```

#### **4. API Server Implementation**
```javascript
// api-server/server.js - Line 53-85
function sendToExtension(command, data = {}, timeout = 30000) {
  return new Promise((resolve, reject) => {
    if (!extensionClient || extensionClient.readyState !== WebSocket.OPEN) {
      return reject({ success: false, error: 'Extension not connected' });
    }
    
    const requestId = ++requestIdCounter;
    const message = {
      requestId,
      command,
      data,
      timestamp: Date.now()
    };
    
    // Store pending request with timeout
    const timeoutId = setTimeout(() => {
      pendingRequests.delete(requestId);
      reject({ success: false, error: 'Request timeout' });
    }, timeout);
    
    pendingRequests.set(requestId, {
      resolve: (response) => {
        clearTimeout(timeoutId);
        resolve(response);
      },
      reject
    });
    
    // Send message
    extensionClient.send(JSON.stringify(message));
    console.log('📤 Sent to extension:', message);
  });
}
```

#### **5. Example API Usage**
```javascript
// Python Client
import requests

BASE_URL = 'http://localhost:3000/api'

# Create job
response = requests.post(f'{BASE_URL}/jobs/create', json={
  'mode': 'text-to-video',
  'prompts': ['A cat playing piano', 'A dog dancing'],
  'downloadFolder': 'My Videos',
  'repeatCount': 2,
  'model': 'veo3_quality',
  'aspectRatio': 'landscape'
})

job_id = response.json()['data']['jobId']

# Start queue
requests.post(f'{BASE_URL}/jobs/start', json={
  'runOnCurrentPage': False
})

# Monitor status
while True:
  status = requests.get(f'{BASE_URL}/status').json()
  print(f"Running: {status['data']['isRunning']}")
  print(f"Progress: {status['data']['currentTaskIndex']}")
  time.sleep(5)
```

---

## 🗄️ State Management

### **Global State Object**

```javascript
// state.js
export let state = {
  // Execution State
  isRunning: false,              // Is queue processing?
  isPaused: false,               // Is queue paused?
  stopRequested: false,          // User requested stop?
  
  // Queue Management
  masterQueue: [],               // Array of jobs
  currentJobIndex: 0,            // Current job being processed
  masterTaskList: [],            // All tasks from all jobs
  taskList: [],                  // Tasks for current job
  currentIndex: 0,               // Current task index
  
  // Prompts & Images
  promptList: [],                // Current job prompts
  imageFileList: [],             // Selected images (before saving)
  failedPromptsList: [],         // Failed tasks
  
  // Mode & Settings
  currentMode: 'text-to-video',  // 'text-to-video' or 'image-to-video'
  activeRunMode: null,           // Mode of running job
  currentLang: 'vi',             // UI language
  
  // Tab & Project
  flowTabId: null,               // Chrome tab ID
  currentProjectId: null,        // Google Flow project ID
  
  // Download Management
  downloadInterval: null,        // Scanner interval ID
  scanIntervalMs: 5000,          // 5 seconds
  downloadedVideoUrls: new Set(), // Downloaded video URLs
  newlyDownloadedCount: 0,       // Count for current session
  
  // Timers
  zoomResetTimerId: null,        // Zoom reset timer
  finalScanTimerId: null,        // Final scan timer
  
  // Configuration
  selectors: {},                 // XPath selectors from worker
  fetchedToolsList: [],          // Other tools list
  nextProjectCounter: 1,         // Auto-increment project number
  
  // Constants
  MAX_RETRIES: 5                 // Max retry attempts
};
```

### **Chrome Storage Sync**

```javascript
// Saved to chrome.storage.local
{
  mode: 'text-to-video',
  prompts: 'A cat playing piano\n\nA dog dancing',
  videoCount: '2',
  model: 'veo3_quality',
  aspectRatio: 'landscape',
  startFrom: '1',
  minInitialWait: '30',
  maxInitialWait: '60',
  autoDownload: true,
  currentLang: 'vi',
  imageSort: 'name-asc',
  masterQueue: [
    {
      id: '1234567890',
      mode: 'text-to-video',
      prompts: ['...'],
      images: [],
      downloadFolder: 'Project-01',
      repeatCount: '2',
      model: 'veo3_quality',
      aspectRatio: 'landscape',
      startFrom: 1,
      status: 'pending',
      progress: { completed: 0, total: 2 },
      currentIndex: 0
    }
  ],
  nextProjectCounter: 2,
  lastRunMode: null
}
```

### **IndexedDB Structure**

```javascript
// Database: AutoFlowDB
// Object Store: images

{
  id: "1704614400000_abc123",
  name: "cat.png",
  type: "image/png",
  size: 1024000,
  lastModified: 1704614400000,
  file: Blob  // Actual file data
}
```

---

## ⚠️ Error Handling

### **Error Types & Handling**

#### **1. Queue Full Error**
```javascript
// automation.js - Line 500-513
if (success === 'QUEUE_FULL') {
  logMessage('Queue is full', 'warn');
  const cleared = await handleQueueFull();
  
  if (cleared) {
    retry--;  // Don't count as retry
    continue;
  } else {
    taskHasFailed = true;
    if (retry === state.MAX_RETRIES) {
      addFailedPrompt(task.item, 'Queue full', task.index, jobIndex);
    }
    continue;
  }
}
```

**Strategy:**
- Poll every 10 seconds for 10 times (100 seconds)
- Wait 30 seconds
- Poll again 10 times
- If still full after 30 attempts, mark as failed

#### **2. Policy Error**
```javascript
// automation.js - Line 525-529
if (success === 'POLICY_IMAGE' || success === 'POLICY_PROMPT') {
  isPolicyError = true;
  addFailedPrompt(task.item, reason, task.index, jobIndex);
  break;  // Don't retry - policy errors are permanent
}
```

**Strategy:**
- No retry for policy errors
- Mark as failed immediately
- Skip to next task

#### **3. Tab Closed Error**
```javascript
// handlers.js - Line 162-166
export function handleTabRemoval(tabId) {
  if (tabId === state.flowTabId && (state.isRunning || state.downloadInterval)) {
    resetState("Tab was closed", false);
  }
}
```

**Strategy:**
- Stop all processing
- Reset state
- Show error message

#### **4. Injection Error**
```javascript
// injector.js - Line 32-71
try {
  const results = await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    func: func,
    args: [...args, state.selectors],
    world: 'MAIN'
  });
  
  if (chrome.runtime.lastError) {
    const errorMessage = chrome.runtime.lastError.message;
    if (!state.stopRequested && 
        !errorMessage.includes('connection') &&
        !errorMessage.includes('No tab')) {
      logMessage('Scripting error: ' + errorMessage, 'error');
    }
    return undefined;
  }
  
  if (results?.[0]?.error) {
    logMessage('Injected script error: ' + results[0].error.message, 'error');
    return undefined;
  }
  
  return results[0].result;
  
} catch (e) {
  if (!state.stopRequested && !e.message.includes('connection')) {
    logMessage('Scan inject failed: ' + e.message, 'error');
  }
  return undefined;
}
```

**Strategy:**
- Catch all injection errors
- Log only if not user-initiated stop
- Return undefined to signal failure

#### **5. Download Error**
```javascript
// scanner.js - Line 74-96
chrome.runtime.sendMessage(
  { type: 'downloadFile', url: videoUrl, filename: finalFilename },
  (response) => {
    if (chrome.runtime.lastError) {
      const errorMsg = chrome.runtime.lastError.message;
      if (!state.stopRequested && 
          !errorMsg.includes('connection')) {
        logMessage('Download request failed: ' + errorMsg, 'error');
      }
      // Rollback
      state.downloadedVideoUrls.delete(cleanVideoUrl);
      task.foundVideos--;
      state.newlyDownloadedCount--;
    } else if (response?.success) {
      logMessage('Downloaded: ' + finalFilename, 'success');
      if (task.foundVideos >= task.expectedVideos) {
        task.status = "complete";
      }
    } else {
      logMessage('Download failed: ' + response?.error, 'error');
      // Rollback
      state.downloadedVideoUrls.delete(cleanVideoUrl);
      task.foundVideos--;
      state.newlyDownloadedCount--;
    }
  }
);
```

**Strategy:**
- Rollback state on failure
- Decrement counters
- Remove from downloaded set
- Log error message

---

## 📊 Tổng Kết Luồng Xử Lý

### **Complete Flow Diagram**

```
┌─────────────────────────────────────────────────────────────────┐
│                        USER INTERACTION                          │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                    EXTENSION INITIALIZATION                      │
│  1. Load DOM Elements                                            │
│  2. Fetch Config from Cloudflare Worker                          │
│  3. Load Settings from Chrome Storage                            │
│  4. Connect to API Server (WebSocket)                            │
│  5. Attach Event Listeners                                       │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                        JOB CREATION                              │
│  1. User inputs prompts/images                                   │
│  2. Validate input                                               │
│  3. Save images to IndexedDB (I2V mode)                          │
│  4. Create job object                                            │
│  5. Add to masterQueue                                           │
│  6. Save to Chrome Storage                                       │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                        QUEUE PROCESSING                          │
│  1. Find first pending job                                       │
│  2. Navigate to Google Flow                                      │
│  3. Create new project OR use current                            │
│  4. Apply page settings (zoom, grid, model, etc.)                │
│  5. Start scanner if auto-download enabled                       │
│  6. Process job loop                                             │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                        TASK PROCESSING                           │
│  For each task in job:                                           │
│    1. Check if paused/stopped                                    │
│    2. Process prompt (T2V) OR image+prompt (I2V)                 │
│    3. Inject to page using content script                        │
│    4. Click Generate button                                      │
│    5. Check for errors (Queue Full, Policy, etc.)                │
│    6. Retry up to 5 times if failed                              │
│    7. Wait for video generation                                  │
│    8. Move to next task                                          │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                        VIDEO SCANNING                            │
│  Every 5 seconds:                                                │
│    1. Inject script to find new videos                           │
│    2. Group videos by prompt                                     │
│    3. Match with pending tasks                                   │
│    4. Filter out already downloaded                              │
│    5. Download each new video                                    │
│    6. Update task status                                         │
│    7. Mark complete when all videos found                        │
└───────────────────────────┬─────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                        JOB COMPLETION                            │
│  1. All tasks processed                                          │
│  2. Wait for final scan (up to 3 minutes)                        │
│  3. Mark job as done                                             │
│  4. Move to next job in queue                                    │
│  5. If no more jobs, reset state                                 │
└─────────────────────────────────────────────────────────────────┘
```

### **Key Characteristics**

1. **Asynchronous Processing**: Sử dụng async/await cho tất cả operations
2. **Error Resilient**: Retry logic, rollback mechanism, error logging
3. **State Persistence**: Chrome Storage + IndexedDB cho data persistence
4. **Interruptible**: User có thể pause/stop bất cứ lúc nào
5. **Modular Design**: Tách biệt concerns (UI, automation, injection, scanning)
6. **API Controllable**: WebSocket API cho external control
7. **Auto-Recovery**: Auto-reconnect, auto-retry, queue persistence

---

## 🔧 Các Điểm Quan Trọng

### **1. Script Injection Strategy**
- Sử dụng `chrome.scripting.executeScript` với `world: 'MAIN'`
- Inject vào main world để access page's JavaScript context
- Pass selectors as arguments để tránh hardcode

### **2. XPath Selectors**
- Tất cả selectors được load từ Cloudflare Worker
- Dễ dàng update khi Google thay đổi UI
- Không cần update extension code

### **3. Queue Management**
- Persistent queue trong Chrome Storage
- Support multiple jobs
- Each job có own settings (model, aspect ratio, etc.)
- Track progress per job

### **4. Download Strategy**
- Scan every 5 seconds
- Match videos by prompt text
- Prevent duplicates using Set
- Auto-generate filenames with timestamp
- Organize by folder per job

### **5. Error Recovery**
- Retry failed tasks up to 5 times
- Handle queue full with polling
- Skip policy errors (no retry)
- Rollback on download failure
- Auto-reconnect WebSocket

---

**Tài liệu này cung cấp cái nhìn toàn diện về luồng xử lý của AutoFlow Extension.**
