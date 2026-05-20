import { dom } from './dom.js';
import { state } from './state.js';
import { logMessage, updateLiveStatus } from './ui.js';
import { i18n } from './i18n.js';
import { injectScript, findAndGroupNewVideos } from './injector.js';
import { interruptibleSleep } from './utils.js';

async function scanAndDownloadVideos() {
    if (!state.autoDownload || !state.flowTabId) return;
    
    // Debug log to confirm scanner is active
    console.log('🔍 Scanner: Checking for new videos...');

    let currentJob = null;
    if (state.isRunning && state.masterQueue.length > 0 && state.currentJobIndex < state.masterQueue.length) {
        currentJob = state.masterQueue[state.currentJobIndex];
    }
    
    let pendingTasks = state.masterTaskList.filter(t => t.status === "pending");

    if (pendingTasks.length === 0 && !state.finalScanTimerId) {
        if (!state.isRunning) return; 
    }

    let groupedResults;
    try {
        groupedResults = await injectScript(findAndGroupNewVideos, [Array.from(state.downloadedVideoUrls)]);
        if (groupedResults && groupedResults.length > 0) {
            console.log(`✅ Scanner: Found ${groupedResults.length} video containers.`);
        }
    } catch (injectError) {
         if (injectError.message.includes("No tab with id") || injectError.message.includes("Receiving end does not exist")) {
            if (!state.stopRequested) {
                logMessage(i18n('error_tab_closed'), 'error');
            }
            stopScanner();
         } else if (!state.stopRequested) {
            logMessage(i18n('log_scan_error', { error: injectError.message }), 'error'); 
         }
         return;
    }
    
    if (!Array.isArray(groupedResults) || groupedResults.length === 0) {
        return;
    }

    for (const result of groupedResults) {
        const foundPromptOnPage = result.prompt.trim();
        
        const task = state.masterTaskList.find(t => {
            if (t.status !== "pending") return false;
            
            const fullPromptText = String(t.prompt || "").trim();
            const innerPromptText = (typeof t.item === 'object' && t.item !== null) ? (t.item.prompt || "").trim() : "";
            
            // Fuzzier matching to handle UI truncation (Google Flow often trims long text)
            // Match if Page text is a prefix of our text, OR our text is a prefix of Page text
            const matchesFull = fullPromptText && (fullPromptText.startsWith(foundPromptOnPage) || foundPromptOnPage.startsWith(fullPromptText));
            const matchesInner = innerPromptText && (innerPromptText.startsWith(foundPromptOnPage) || foundPromptOnPage.startsWith(innerPromptText));
            
            return matchesFull || matchesInner;
        });
        
        if (!task) {
            console.log(`⚠️ Scanner: No matching task. Page has: "${foundPromptOnPage.substring(0, 100)}"`);
            // Only log first 5 pending tasks to avoid spam
            const pendingSamples = state.masterTaskList.filter(t => t.status === 'pending').slice(0, 5).map(t => {
                return (typeof t.item === 'object') ? t.item.prompt : t.prompt;
            });
            console.log(`💡 Pending tasks in memory:`, pendingSamples);
            continue;
        }
        
        const jobForThisTask = state.masterQueue.find(j => j.id === task.jobId);
        if (!jobForThisTask) continue;
        
        const newVideoUrls = result.videos.filter(url => !state.downloadedVideoUrls.has(url.split('?')[0]));
        
        if (newVideoUrls.length === 0) {
            console.log(`ℹ️ Scanner: Videos found for task #${task.index} but they are already in download history.`);
            continue;
        }

        console.log(`🚀 Scanner: Found ${newVideoUrls.length} NEW videos for task #${task.index}. Starting download...`);
        logMessage(i18n('log_scan_found_videos', { count: newVideoUrls.length, prompt: task.prompt.substring(0, 30) + '...' }), 'info');
        
        const subIndices = 'abcdefghijklmnopqrstuvwxyz';

        for (const videoUrl of newVideoUrls) {
            if (task.foundVideos >= task.expectedVideos) break; 
            
            const cleanVideoUrl = videoUrl.split('?')[0];
            if (state.downloadedVideoUrls.has(cleanVideoUrl)) continue; 

            state.downloadedVideoUrls.add(cleanVideoUrl);
            task.foundVideos++;
            state.newlyDownloadedCount++;
            
            const subIndex = subIndices[task.foundVideos - 1] || task.foundVideos;
            const d = new Date();
            const timestamp = `${d.getFullYear()}${(d.getMonth() + 1).toString().padStart(2, '0')}${d.getDate().toString().padStart(2, '0')}_${d.getHours().toString().padStart(2, '0')}${d.getMinutes().toString().padStart(2, '0')}${d.getSeconds().toString().padStart(2, '0')}`;
            
            // SANITIZE FILENAME: Remove invalid Windows/Mac characters
            const sanitize = (str) => str.replace(/[<>:"/\\|?*]/g, '_').substring(0, 100);
            
            const filename = sanitize(`${task.index}.${subIndex}. ${timestamp}.mp4`);
            const folderName = sanitize(jobForThisTask.downloadFolder || 'Flow Downloads');
            const finalFilename = `${folderName}/${filename}`;

            console.log('📥 Requesting Chrome download:', finalFilename);

            chrome.downloads.download({
                url: videoUrl,
                filename: finalFilename,
                conflictAction: 'uniquify'
            }, (downloadId) => {
                if (chrome.runtime.lastError) {
                    const errorMsg = chrome.runtime.lastError.message;
                    console.error('❌ Download failed:', errorMsg);
                    logMessage(i18n('log_download_request_failed', { filename: finalFilename, error: errorMsg }), 'error');
                    
                    // Recover state so it can retry or skip
                    state.downloadedVideoUrls.delete(cleanVideoUrl);
                    task.foundVideos--;
                    state.newlyDownloadedCount--;
                } else {
                    console.log('✅ Download started successfully. ID:', downloadId);
                    logMessage(i18n('log_download_video_named', {filename: finalFilename}), 'success');
                    
                    state.downloadHistory.push({
                        url: videoUrl,
                        filename: finalFilename,
                        prompt: task.prompt,
                        jobId: task.jobId,
                        timestamp: new Date().toISOString()
                    });

                    if (task.foundVideos >= task.expectedVideos) {
                        task.status = "complete";
                        logMessage(i18n('log_task_complete', { index: task.index }), 'success');
                    }
                }
            });
            await interruptibleSleep(500);
        }
    }
}

export function startScanner(type) {
    stopScanner(); 
    state.downloadInterval = setInterval(scanAndDownloadVideos, state.scanIntervalMs);
}

export function stopScanner() {
    if (state.downloadInterval) {
        clearInterval(state.downloadInterval);
        state.downloadInterval = null;
    }
}