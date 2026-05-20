export let state = {
    isRunning: false,
    isPaused: false,
    stopRequested: false,
    promptList: [],
    failedPromptsList: [],
    taskList: [],
    masterTaskList: [],
    masterQueue: [],
    currentJobIndex: 0,
    imageFileList: [],
    currentMode: 'text-to-video',
    currentIndex: 0,
    flowTabId: null,
    currentProjectId: null,
    zoomResetTimerId: null,
    downloadInterval: null,
    scanIntervalMs: 5000,
    finalScanTimerId: null,
    downloadedVideoUrls: new Set(),
    newlyDownloadedCount: 0,
    selectors: {},
    currentLang: 'vi',
    activeRunMode: null,
    MAX_RETRIES: 5,
    fetchedToolsList: [],
    nextProjectCounter: 1,
    downloadHistory: [], // List of {url, filename, prompt, timestamp}
    logs: [],            // List of {message, type, timestamp}
    
    // Settings (synchronized with storage)
    autoDownload: true,
    minInitialWait: 30,
    maxInitialWait: 60,
    videoCount: "1",
    aspectRatio: 'landscape',
    model: 'default'
};