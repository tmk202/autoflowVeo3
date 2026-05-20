const axios = require('axios');
const fs = require('fs');

const BASE_URL = 'http://localhost:3000/api';

class AutoFlowAPI {
    constructor(baseUrl = BASE_URL) {
        this.baseUrl = baseUrl;
        this.client = axios.create({
            baseURL: baseUrl,
            timeout: 30000
        });
    }

    async healthCheck() {
        const response = await this.client.get('/health');
        return response.data;
    }

    async getStatus() {
        const response = await this.client.get('/status');
        return response.data;
    }

    async createTextToVideoJob(prompts, options = {}) {
        const data = {
            mode: 'text-to-video',
            prompts,
            downloadFolder: options.downloadFolder || 'API Downloads',
            repeatCount: options.repeatCount || 1,
            model: options.model || 'default',
            aspectRatio: options.aspectRatio || 'landscape',
            startFrom: options.startFrom || 1
        };
        const response = await this.client.post('/jobs/create', data);
        return response.data;
    }

    async createImageToVideoJob(prompts, imagePaths, options = {}) {
        // Convert images to base64
        const images = imagePaths.map(path => {
            const buffer = fs.readFileSync(path);
            const base64 = buffer.toString('base64');
            const ext = path.split('.').pop().toLowerCase();
            const mimeType = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
            
            return {
                dataUrl: `data:${mimeType};base64,${base64}`,
                name: path.split('/').pop(),
                type: mimeType
            };
        });

        const data = {
            mode: 'image-to-video',
            prompts,
            images,
            downloadFolder: options.downloadFolder || 'API Downloads',
            repeatCount: options.repeatCount || 1,
            model: options.model || 'default',
            aspectRatio: options.aspectRatio || 'landscape'
        };
        const response = await this.client.post('/jobs/create', data);
        return response.data;
    }

    async startQueue(runOnCurrentPage = false) {
        const response = await this.client.post('/jobs/start', { runOnCurrentPage });
        return response.data;
    }

    async stopQueue() {
        const response = await this.client.post('/jobs/stop');
        return response.data;
    }

    async pauseQueue() {
        const response = await this.client.post('/jobs/pause');
        return response.data;
    }

    async getQueue() {
        const response = await this.client.get('/jobs/list');
        return response.data;
    }

    async deleteJob(jobId) {
        const response = await this.client.delete(`/jobs/${jobId}`);
        return response.data;
    }

    async clearQueue() {
        const response = await this.client.delete('/jobs');
        return response.data;
    }

    async resetJob(jobId) {
        const response = await this.client.post(`/jobs/${jobId}/reset`);
        return response.data;
    }

    async getFailedTasks() {
        const response = await this.client.get('/jobs/failed');
        return response.data;
    }

    async getSettings() {
        const response = await this.client.get('/settings');
        return response.data;
    }

    async updateSettings(settings) {
        const response = await this.client.post('/settings', settings);
        return response.data;
    }

    async waitForCompletion(checkInterval = 5000) {
        console.log('⏳ Waiting for queue to complete...');
        
        while (true) {
            await new Promise(resolve => setTimeout(resolve, checkInterval));
            
            const status = await this.getStatus();
            if (!status.success) {
                console.log('❌ Failed to get status');
                break;
            }

            const data = status.data;
            if (!data.isRunning) {
                console.log('✅ Queue completed!');
                break;
            }

            console.log(`📊 Progress: Job ${data.currentJobIndex + 1}/${data.totalJobs}, ` +
                       `Task ${data.currentTaskIndex + 1}, ` +
                       `Downloaded: ${data.downloadedVideos} videos`);
        }
    }
}

// ============================================
// EXAMPLES
// ============================================

async function exampleTextToVideo() {
    const api = new AutoFlowAPI();

    try {
        // 1. Check server
        console.log('1. Checking server health...');
        const health = await api.healthCheck();
        console.log('   Server status:', health);

        // 2. Create job
        console.log('\n2. Creating Text-to-Video job...');
        const prompts = [
            'A beautiful sunset over the ocean with waves crashing on the shore',
            'A cat playing with a ball of yarn in a cozy living room',
            'A futuristic city with flying cars and neon lights at night'
        ];

        const result = await api.createTextToVideoJob(prompts, {
            downloadFolder: 'Node.js API Test',
            repeatCount: 2,
            model: 'default',
            aspectRatio: 'landscape'
        });
        console.log('   Job created:', result);

        // 3. Start queue
        console.log('\n3. Starting queue...');
        const startResult = await api.startQueue();
        console.log('   Queue started:', startResult);

        // 4. Wait for completion
        await api.waitForCompletion();

        // 5. Check results
        console.log('\n5. Checking results...');
        const finalStatus = await api.getStatus();
        console.log('   Final status:', finalStatus);

        const failed = await api.getFailedTasks();
        console.log('   Failed tasks:', failed);

    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

async function exampleBatchProcessing() {
    const api = new AutoFlowAPI();

    try {
        // Create multiple jobs
        console.log('Creating multiple jobs...');

        // Job 1
        await api.createTextToVideoJob(
            ['Landscape scene 1', 'Landscape scene 2'],
            {
                downloadFolder: 'Batch/Landscape',
                aspectRatio: 'landscape'
            }
        );

        // Job 2
        await api.createTextToVideoJob(
            ['Portrait scene 1', 'Portrait scene 2'],
            {
                downloadFolder: 'Batch/Portrait',
                aspectRatio: 'portrait'
            }
        );

        console.log('Jobs created!');

        // Start processing
        await api.startQueue();
        await api.waitForCompletion();

        // Check results
        const queue = await api.getQueue();
        console.log('Queue status:', queue);

    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

async function exampleMonitorProgress() {
    const api = new AutoFlowAPI();

    try {
        // Create job
        await api.createTextToVideoJob(
            ['Test prompt 1', 'Test prompt 2', 'Test prompt 3'],
            { downloadFolder: 'Monitor Test' }
        );

        // Start
        await api.startQueue();

        // Monitor with custom display
        while (true) {
            await new Promise(resolve => setTimeout(resolve, 3000));

            const status = await api.getStatus();
            if (!status.success) break;

            const data = status.data;
            if (!data.isRunning) {
                console.log('✅ Completed!');
                break;
            }

            console.log('\n' + '='.repeat(50));
            console.log(`Running: ${data.isRunning}`);
            console.log(`Paused: ${data.isPaused}`);
            console.log(`Current Job: ${data.currentJobIndex + 1}/${data.totalJobs}`);
            console.log(`Current Task: ${data.currentTaskIndex + 1}`);
            console.log(`Downloaded Videos: ${data.downloadedVideos}`);
            console.log(`Failed Tasks: ${data.failedTasks}`);
            console.log('='.repeat(50));
        }

    } catch (error) {
        console.error('❌ Error:', error.message);
    }
}

// Run example
if (require.main === module) {
    console.log('🚀 AutoFlow API Node.js Example\n');
    
    // Uncomment to run the example you want:
    exampleTextToVideo();
    // exampleBatchProcessing();
    // exampleMonitorProgress();
}

module.exports = AutoFlowAPI;
