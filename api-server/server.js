const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Middleware
app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '50mb' }));

// Store connected extension clients
let extensionClient = null;
const pendingRequests = new Map();
let requestIdCounter = 0;

// WebSocket connection handler
wss.on('connection', (ws) => {
    console.log('✅ Extension connected via WebSocket');
    extensionClient = ws;

    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            console.log('📨 Received from extension:', data);

            // Handle responses to pending requests
            if (data.requestId && pendingRequests.has(data.requestId)) {
                const { resolve } = pendingRequests.get(data.requestId);
                pendingRequests.delete(data.requestId);
                resolve(data);
            }
        } catch (error) {
            console.error('❌ Error parsing WebSocket message:', error);
        }
    });

    ws.on('close', () => {
        console.log('❌ Extension disconnected');
        extensionClient = null;
    });

    ws.on('error', (error) => {
        console.error('❌ WebSocket error:', error);
    });
});

// Helper function to send command to extension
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

        // Store pending request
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

// ============================================
// API ENDPOINTS
// ============================================

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        status: 'running',
        extensionConnected: extensionClient !== null && extensionClient.readyState === WebSocket.OPEN,
        timestamp: new Date().toISOString()
    });
});

// Get extension status
app.get('/api/status', async (req, res) => {
    try {
        const response = await sendToExtension('getStatus');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Create new job
app.post('/api/jobs/create', async (req, res) => {
    try {
        const {
            mode,              // "text-to-video" or "image-to-video"
            prompts,           // Array of strings
            images,            // Array of base64 images (for I2V mode)
            downloadFolder,    // String
            repeatCount,       // 1-4
            model,             // "default", "veo3_quality", etc.
            aspectRatio,       // "landscape" or "portrait"
            startFrom          // Number (optional)
        } = req.body;

        // Validate required fields
        if (!mode || !prompts || !Array.isArray(prompts)) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: mode, prompts (array)'
            });
        }

        if (mode === 'image-to-video' && (!images || !Array.isArray(images))) {
            return res.status(400).json({
                success: false,
                error: 'Image-to-video mode requires images array'
            });
        }

        const response = await sendToExtension('createJob', {
            mode,
            prompts,
            images,
            downloadFolder: downloadFolder || 'API Downloads',
            repeatCount: repeatCount || 1,
            model: model || 'default',
            aspectRatio: aspectRatio || 'landscape',
            startFrom: startFrom || 1
        });

        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Start queue
app.post('/api/jobs/start', async (req, res) => {
    try {
        const { runOnCurrentPage } = req.body;
        const response = await sendToExtension('startQueue', {
            runOnCurrentPage: runOnCurrentPage || false
        });
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Stop queue
app.post('/api/jobs/stop', async (req, res) => {
    try {
        const response = await sendToExtension('stopQueue');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Pause/Resume queue
app.post('/api/jobs/pause', async (req, res) => {
    try {
        const response = await sendToExtension('pauseQueue');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Get queue list
app.get('/api/jobs/list', async (req, res) => {
    try {
        const response = await sendToExtension('getQueue');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Delete job
app.delete('/api/jobs/:jobId', async (req, res) => {
    try {
        const { jobId } = req.params;
        const response = await sendToExtension('deleteJob', { jobId });
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Clear all queue
app.delete('/api/jobs', async (req, res) => {
    try {
        const response = await sendToExtension('clearQueue');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Reset job
app.post('/api/jobs/:jobId/reset', async (req, res) => {
    try {
        const { jobId } = req.params;
        const response = await sendToExtension('resetJob', { jobId });
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Get failed tasks
app.get('/api/jobs/failed', async (req, res) => {
    try {
        const response = await sendToExtension('getFailedTasks');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Get downloaded videos
app.get('/api/jobs/downloads', async (req, res) => {
    try {
        const { jobId, limit } = req.query;
        const response = await sendToExtension('getDownloads', { 
            jobId,
            limit: limit ? parseInt(limit) : 100
        });
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Get logs
app.get('/api/logs', async (req, res) => {
    try {
        const { limit } = req.query;
        const response = await sendToExtension('getLogs', { 
            limit: limit ? parseInt(limit) : 100 
        });
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Update settings
app.post('/api/settings', async (req, res) => {
    try {
        const response = await sendToExtension('updateSettings', req.body);
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// Get settings
app.get('/api/settings', async (req, res) => {
    try {
        const response = await sendToExtension('getSettings');
        res.json(response);
    } catch (error) {
        res.status(500).json(error);
    }
});

// ============================================
// START SERVER
// ============================================

const PORT = process.env.PORT || 3000;

server.listen(PORT, () => {
    console.log('');
    console.log('🚀 ========================================');
    console.log(`🚀 AutoFlow API Server running on port ${PORT}`);
    console.log('🚀 ========================================');
    console.log('');
    console.log('📡 API Endpoints:');
    console.log(`   GET    http://localhost:${PORT}/api/health`);
    console.log(`   GET    http://localhost:${PORT}/api/status`);
    console.log(`   POST   http://localhost:${PORT}/api/jobs/create`);
    console.log(`   POST   http://localhost:${PORT}/api/jobs/start`);
    console.log(`   POST   http://localhost:${PORT}/api/jobs/stop`);
    console.log(`   POST   http://localhost:${PORT}/api/jobs/pause`);
    console.log(`   GET    http://localhost:${PORT}/api/jobs/list`);
    console.log(`   DELETE http://localhost:${PORT}/api/jobs/:jobId`);
    console.log(`   DELETE http://localhost:${PORT}/api/jobs`);
    console.log(`   GET    http://localhost:${PORT}/api/jobs/failed`);
    console.log(`   GET    http://localhost:${PORT}/api/jobs/downloads`);
    console.log(`   GET    http://localhost:${PORT}/api/logs`);
    console.log(`   GET    http://localhost:${PORT}/api/settings`);
    console.log(`   POST   http://localhost:${PORT}/api/settings`);
    console.log('');
    console.log(`🔌 WebSocket: ws://localhost:${PORT}`);
    console.log('');
    console.log('⏳ Waiting for extension to connect...');
    console.log('');
});
