chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['enabled', 'rules'], (result) => {
    if (result.enabled === undefined) {
      chrome.storage.local.set({ enabled: true });
    }
    if (!result.rules) {
      chrome.storage.local.set({ rules: [] });
    }
  });
});

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getRules') {
    chrome.storage.local.get(['rules', 'enabled'], (result) => {
      sendResponse({ rules: result.rules || [], enabled: result.enabled !== false });
    });
    return true;
  }

  if (request.action === 'togglePlugin') {
    chrome.storage.local.get(['enabled'], (result) => {
      const newState = !result.enabled;
      chrome.storage.local.set({ enabled: newState }, () => {
        sendResponse({ enabled: newState });
      });
    });
    return true;
  }

  if (request.action === 'markExecuted') {
    chrome.storage.local.get(['rules'], (result) => {
      const rules = result.rules || [];
      const updatedRules = rules.map(rule => 
        rule.id === request.ruleId 
          ? { ...rule, executed: true }
          : rule
      );
      chrome.storage.local.set({ rules: updatedRules }, () => {
        sendResponse({ success: true });
      });
    });
    return true;
  }

  if (request.action === 'resetExecuted') {
    chrome.storage.local.get(['rules'], (result) => {
      const rules = result.rules || [];
      const updatedRules = rules.map(rule => ({ ...rule, executed: false }));
      chrome.storage.local.set({ rules: updatedRules }, () => {
        sendResponse({ success: true });
      });
    });
    return true;
  }
});