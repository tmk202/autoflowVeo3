const axios = require('axios');

const BASE_URL = 'http://localhost:3000/api';

async function testAPI() {
    console.log('🧪 Testing AutoFlow API...\n');

    try {
        // 1. Health check
        console.log('1️⃣ Testing health check...');
        const health = await axios.get(`${BASE_URL}/health`);
        console.log('   ✅ Health:', health.data);
        console.log('   Extension connected:', health.data.extensionConnected);
        console.log('');

        if (!health.data.extensionConnected) {
            console.log('⚠️  Extension not connected! Please:');
            console.log('   1. Make sure Chrome extension is installed and enabled');
            console.log('   2. Reload the extension at chrome://extensions/');
            console.log('   3. Check extension console for errors');
            return;
        }

        // 2. Get status
        console.log('2️⃣ Testing get status...');
        const status = await axios.get(`${BASE_URL}/status`);
        console.log('   ✅ Status:', status.data);
        console.log('');

        // 3. Get queue
        console.log('3️⃣ Testing get queue...');
        const queue = await axios.get(`${BASE_URL}/jobs/list`);
        console.log('   ✅ Queue:', queue.data);
        console.log('');

        // 4. Get settings
        console.log('4️⃣ Testing get settings...');
        const settings = await axios.get(`${BASE_URL}/settings`);
        console.log('   ✅ Settings retrieved');
        console.log('');

        // 5. Create a test job (won't actually run)
        console.log('5️⃣ Testing create job...');
        const createJob = await axios.post(`${BASE_URL}/jobs/create`, {
            mode: 'text-to-video',
            prompts: ['API Test Prompt - This is a test'],
            downloadFolder: 'API Test',
            repeatCount: 1,
            model: 'default',
            aspectRatio: 'landscape'
        });
        console.log('   ✅ Job created:', createJob.data);
        console.log('');

        const jobId = createJob.data.data.jobId;

        // 6. Get queue again
        console.log('6️⃣ Testing get queue after creation...');
        const queueAfter = await axios.get(`${BASE_URL}/jobs/list`);
        console.log('   ✅ Queue now has', queueAfter.data.data.totalJobs, 'jobs');
        console.log('');

        // 7. Delete the test job
        console.log('7️⃣ Testing delete job...');
        const deleteJob = await axios.delete(`${BASE_URL}/jobs/${jobId}`);
        console.log('   ✅ Job deleted:', deleteJob.data);
        console.log('');

        console.log('✅ All tests passed!\n');
        console.log('🎉 API is working correctly!');
        console.log('');
        console.log('📚 Next steps:');
        console.log('   - Check examples/ folder for usage examples');
        console.log('   - Read API_GUIDE.md for detailed documentation');
        console.log('   - Try creating real jobs and starting the queue!');

    } catch (error) {
        console.error('❌ Test failed:', error.message);
        if (error.response) {
            console.error('   Response:', error.response.data);
        }
        console.log('');
        console.log('💡 Troubleshooting:');
        console.log('   1. Make sure API server is running (npm start)');
        console.log('   2. Make sure extension is installed and connected');
        console.log('   3. Check server console for errors');
    }
}

testAPI();
