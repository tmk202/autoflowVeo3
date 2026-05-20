import { state } from './state.js';
import { startQueue, resetState } from './automation.js';
import { clearAllImages, saveImage } from './db.js';
import { fetchConfigAndAuthorInfo } from './config.js';
import { loadSettings } from './settings.js';

// WebSocket connection to local API server
let ws = null;
let reconnectInterval = null;
const WS_URL = 'ws://localhost:3000';

// Connect to API server
export function connectToAPIServer() {
    if (ws && ws.readyState === WebSocket.OPEN) {
        return;
    }

    console.log('🔌 Connecting to API server...');
    
    try {
        ws = new WebSocket(WS_URL);

        ws.onopen = async () => {
            console.log('✅ Connected to API server');
            if (reconnectInterval) {
                clearInterval(reconnectInterval);
                reconnectInterval = null;
            }
            // Fetch config and settings to ensure selectors and local settings are available in background
            await fetchConfigAndAuthorInfo();
            await new Promise(resolve => loadSettings(resolve));
        };

        ws.onmessage = async (event) => {
            try {
                const message = JSON.parse(event.data);
                console.log('📨 Received command from API:', message);
                
                const response = await handleAPICommand(message);
                
                // Send response back
                ws.send(JSON.stringify({
                    requestId: message.requestId,
                    ...response
                }));
            } catch (error) {
                console.error('❌ Error handling API command:', error);
                ws.send(JSON.stringify({
                    requestId: message.requestId,
                    success: false,
                    error: error.message
                }));
            }
        };

        ws.onerror = (error) => {
            console.error('❌ WebSocket error:', error);
        };

        ws.onclose = () => {
            console.log('❌ Disconnected from API server');
            ws = null;
            
            // Auto reconnect
            if (!reconnectInterval) {
                reconnectInterval = setInterval(() => {
                    console.log('🔄 Attempting to reconnect...');
                    connectToAPIServer();
                }, 5000);
            }
        };
    } catch (error) {
        console.error('❌ Failed to connect to API server:', error);
    }
}

// Disconnect from API server
export function disconnectFromAPIServer() {
    if (ws) {
        ws.close();
        ws = null;
    }
    if (reconnectInterval) {
        clearInterval(reconnectInterval);
        reconnectInterval = null;
    }
}

// Handle API commands
async function handleAPICommand(message) {
    const { command, data } = message;

    try {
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

            case 'getFailedTasks':
                return await getFailedTasks();

            case 'getDownloads':
                return await getDownloads(data);

            case 'getLogs':
                return await getLogs(data);

            case 'updateSettings':
                return await updateSettings(data);

            case 'getSettings':
                return await getSettings();

            default:
                return {
                    success: false,
                    error: `Unknown command: ${command}`
                };
        }
    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
}

// Command handlers
async function getStatus() {
    return {
        success: true,
        data: {
            isRunning: state.isRunning,
            isPaused: state.isPaused,
            currentJobIndex: state.currentJobIndex,
            currentTaskIndex: state.currentIndex,
            totalJobs: state.masterQueue.length,
            pendingJobs: state.masterQueue.filter(j => j.status === 'pending').length,
            runningJobs: state.masterQueue.filter(j => j.status === 'running').length,
            completedJobs: state.masterQueue.filter(j => j.status === 'done').length,
            failedJobs: state.masterQueue.filter(j => j.status === 'failed').length,
            failedTasks: state.failedPromptsList.length,
            downloadedVideos: state.downloadedVideoUrls.size,
            currentProjectId: state.currentProjectId
        }
    };
}

async function createJob(data) {
    const {
        mode,
        prompts,
        images,
        downloadFolder,
        repeatCount,
        model,
        aspectRatio,
        startFrom
    } = data;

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
        try {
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
        } catch (error) {
            return {
                success: false,
                error: `Failed to process images: ${error.message}`
            };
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

async function startQueueCommand(data) {
    const { runOnCurrentPage } = data;

    if (state.isRunning) {
        return {
            success: false,
            error: 'Queue is already running'
        };
    }

    // Ensure config is loaded (selectors needed)
    if (!state.selectors || Object.keys(state.selectors).length === 0) {
        try {
            await fetchConfigAndAuthorInfo();
        } catch (e) {
            console.error('Failed to load config during API start:', e);
        }
    }

    const pendingJobs = state.masterQueue.filter(j => j.status === 'pending');
    if (pendingJobs.length === 0) {
        return {
            success: false,
            error: 'No pending jobs in queue'
        };
    }

    // Start queue
    startQueue(runOnCurrentPage || false);

    return {
        success: true,
        data: {
            message: 'Queue started',
            pendingJobs: pendingJobs.length
        }
    };
}

async function stopQueueCommand() {
    if (!state.isRunning) {
        return {
            success: false,
            error: 'Queue is not running'
        };
    }

    state.stopRequested = true;
    state.isPaused = false;

    return {
        success: true,
        data: {
            message: 'Stop requested'
        }
    };
}

async function pauseQueueCommand() {
    if (!state.isRunning) {
        return {
            success: false,
            error: 'Queue is not running'
        };
    }

    state.isPaused = !state.isPaused;

    return {
        success: true,
        data: {
            message: state.isPaused ? 'Queue paused' : 'Queue resumed',
            isPaused: state.isPaused
        }
    };
}

async function getQueue() {
    return {
        success: true,
        data: {
            queue: state.masterQueue,
            totalJobs: state.masterQueue.length,
            pendingJobs: state.masterQueue.filter(j => j.status === 'pending').length,
            runningJobs: state.masterQueue.filter(j => j.status === 'running').length,
            completedJobs: state.masterQueue.filter(j => j.status === 'done').length,
            failedJobs: state.masterQueue.filter(j => j.status === 'failed').length
        }
    };
}

async function deleteJob(data) {
    const { jobId } = data;

    const jobIndex = state.masterQueue.findIndex(j => j.id === jobId);
    if (jobIndex === -1) {
        return {
            success: false,
            error: 'Job not found'
        };
    }

    const job = state.masterQueue[jobIndex];

    if (job.status === 'running') {
        return {
            success: false,
            error: 'Cannot delete running job'
        };
    }

    // Delete images if I2V mode
    if (job.mode === 'image-to-video' && job.images) {
        for (const img of job.images) {
            try {
                await deleteImage(img.id);
            } catch (e) {
                console.error('Failed to delete image:', e);
            }
        }
    }

    state.masterQueue.splice(jobIndex, 1);
    await chrome.storage.local.set({ masterQueue: state.masterQueue });

    return {
        success: true,
        data: {
            message: 'Job deleted',
            jobId: jobId
        }
    };
}

async function clearQueue() {
    if (state.isRunning) {
        return {
            success: false,
            error: 'Cannot clear queue while running'
        };
    }

    state.masterQueue = [];
    await chrome.storage.local.set({ masterQueue: [] });
    await clearAllImages();

    return {
        success: true,
        data: {
            message: 'Queue cleared'
        }
    };
}

async function resetJob(data) {
    const { jobId } = data;

    const job = state.masterQueue.find(j => j.id === jobId);
    if (!job) {
        return {
            success: false,
            error: 'Job not found'
        };
    }

    if (job.status === 'running') {
        return {
            success: false,
            error: 'Cannot reset running job'
        };
    }

    job.status = 'pending';
    job.progress.completed = 0;
    job.currentIndex = 0;

    await chrome.storage.local.set({ masterQueue: state.masterQueue });

    return {
        success: true,
        data: {
            message: 'Job reset',
            job: job
        }
    };
}

async function getFailedTasks() {
    return {
        success: true,
        data: {
            failedTasks: state.failedPromptsList,
            count: state.failedPromptsList.length
        }
    };
}

async function getLogs(data) {
    const { limit } = data;
    const logs = state.logs || [];
    const count = limit ? Math.min(logs.length, limit) : logs.length;
    
    return {
        success: true,
        data: {
            logs: logs.slice(-count),
            totalCount: logs.length
        }
    };
}

async function getDownloads(data) {
    const { jobId, limit } = data;
    let downloads = state.downloadHistory || [];
    
    if (jobId) {
        downloads = downloads.filter(d => d.jobId === jobId);
    }
    
    const count = limit ? Math.min(downloads.length, limit) : downloads.length;
    
    return {
        success: true,
        data: {
            downloads: downloads.slice(-count),
            totalCount: downloads.length
        }
    };
}

async function updateSettings(data) {
    await chrome.storage.local.set(data);
    
    // Also update current memory state immediately
    Object.assign(state, data);

    return {
        success: true,
        data: {
            message: 'Settings updated',
            settings: data
        }
    };
}

async function getSettings() {
    const settings = await chrome.storage.local.get(null);

    return {
        success: true,
        data: {
            settings: settings
        }
    };
}
