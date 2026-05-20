// Import API handler
import { connectToAPIServer, disconnectFromAPIServer } from './api-handler.js';

// Connect to API server on extension load
connectToAPIServer();

chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
     chrome.sidePanel.open({ windowId: tab.windowId });
  } else {
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'openDownloadsSettings') {
      chrome.tabs.create({ url: 'chrome://settings/downloads' });
    }
    if (message.type === 'downloadFile') {
      if (message.url && message.filename) { 
        console.log('📥 Attempting download:', message.filename);
        chrome.downloads.download({
          url: message.url,
          filename: message.filename,
          conflictAction: 'uniquify'
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error('❌ Download error:', chrome.runtime.lastError.message);
            sendResponse({ success: false, error: chrome.runtime.lastError.message });
          } else if (downloadId === undefined) {
             
             sendResponse({ success: false, error: "Download failed: downloadId is undefined." });
          } else {
            console.log('✅ Download started, ID:', downloadId);
            sendResponse({ success: true, downloadId: downloadId });
          }
        });
        return true;
      } else {
         
         sendResponse({ success: false, error: "Invalid message parameters (missing url or filename)" });
      }
    }
});