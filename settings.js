import { dom } from './dom.js';
import { state } from './state.js';

export function loadSettings(callback) {
    const browserLang = chrome.i18n.getUILanguage().split('-')[0];
    const supportedLangs = ['vi', 'en', 'hi', 'th', 'ur', 'bn', 'es'];
    const initialLang = supportedLangs.includes(browserLang) ? browserLang : 'en';
    
    const defaults = {
        prompts: '', 
        startFrom: 1, 
        language: initialLang, 
        videoCount: "1",
        minInitialWait: 30, 
        maxInitialWait: 60, 
        autoDownload: true,
        downloadFolder: 'Flow Downloads',
        mode: 'text-to-video',
        aspectRatio: 'landscape', 
        model: 'default',
        lastRunMode: null,
        imageSort: 'az',
        masterQueue: [],
        nextProjectCounter: 1
    };

    chrome.storage.local.get(defaults, (result) => {
        // Update State (Shared between UI and Background)
        state.autoDownload = result.autoDownload;
        state.minInitialWait = result.minInitialWait;
        state.maxInitialWait = result.maxInitialWait;
        state.videoCount = result.videoCount;
        state.aspectRatio = result.aspectRatio;
        state.model = result.model;
        state.currentLang = result.language;
        state.currentMode = result.mode;
        state.activeRunMode = result.lastRunMode;
        state.nextProjectCounter = result.nextProjectCounter;
        
        const loadedQueue = result.masterQueue || [];
        state.masterQueue = loadedQueue.map(job => ({
            ...job,
            repeatCount: job.repeatCount || result.videoCount || "1",
            model: job.model || result.model || "default",
            aspectRatio: job.aspectRatio || result.aspectRatio || "landscape"
        }));

        // Update UI (If available)
        if (dom.promptsTextarea) dom.promptsTextarea.value = result.prompts;
        if (dom.startFromInput) dom.startFromInput.value = result.startFrom;
        if (dom.repeatCountInput) dom.repeatCountInput.value = result.videoCount;
        if (dom.minInitialWaitTimeInput) dom.minInitialWaitTimeInput.value = result.minInitialWait;
        if (dom.maxInitialWaitTimeInput) dom.maxInitialWaitTimeInput.value = result.maxInitialWait;
        if (dom.languageSelector) dom.languageSelector.value = result.language;
        if (dom.autoDownloadCheckbox) dom.autoDownloadCheckbox.checked = result.autoDownload;
        if (dom.modeSelector) dom.modeSelector.value = result.mode;
        if (dom.aspectRatioSelector) dom.aspectRatioSelector.value = result.aspectRatio; 
        if (dom.modelSelector) dom.modelSelector.value = result.model;
        if (dom.imageSortSelector) dom.imageSortSelector.value = result.imageSort;
        
        if (callback) callback();
    });
}
