(function() {
  'use strict';

  let pluginEnabled = true;
  let rules = [];
  let observer = null;
  let processedRules = new Set();
  const MAX_RETRIES = 3;
  const RETRY_DELAY = 1000;

  function matchUrl(urlPattern, currentUrl) {
    if (!urlPattern || !currentUrl) return false;
    
    if (urlPattern.includes('*')) {
      const pattern = urlPattern.replace(/\*/g, '.*');
      const regex = new RegExp(`^${pattern}$`);
      return regex.test(currentUrl);
    }
    
    return currentUrl === urlPattern || currentUrl.startsWith(urlPattern);
  }

  function findElementByXPath(xpath) {
    try {
      const result = document.evaluate(
        xpath,
        document,
        null,
        XPathResult.FIRST_ORDERED_NODE_TYPE,
        null
      );
      return result.singleNodeValue;
    } catch (error) {
      console.error('XPath evaluation error:', error);
      return null;
    }
  }

  function clickElement(element) {
    if (!element) return false;
    
    try {
      const clickEvent = new MouseEvent('click', {
        view: window,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(clickEvent);
      return true;
    } catch (error) {
      console.error('Click error:', error);
      return false;
    }
  }

  function executeRule(rule, retryCount = 0) {
    if (!rule.enabled || rule.executed) return;
    
    if (processedRules.has(rule.id)) return;
    
    const element = findElementByXPath(rule.xpath);
    if (element) {
      const success = clickElement(element);
      if (success) {
        processedRules.add(rule.id);
        chrome.runtime.sendMessage({
          action: 'markExecuted',
          ruleId: rule.id
        });
        console.log(`[SynapseClick] Rule executed: ${rule.id}`);
      }
    } else if (retryCount < MAX_RETRIES) {
      setTimeout(() => executeRule(rule, retryCount + 1), RETRY_DELAY);
    }
  }

  function processRules() {
    if (!pluginEnabled) return;
    
    const currentUrl = window.location.href;
    
    rules.forEach(rule => {
      if (matchUrl(rule.urlPattern, currentUrl)) {
        executeRule(rule);
      }
    });
  }

  function initObserver() {
    if (observer) {
      observer.disconnect();
    }

    observer = new MutationObserver((mutations) => {
      if (!pluginEnabled) return;
      
      let shouldProcess = false;
      mutations.forEach(mutation => {
        if (mutation.type === 'childList' && mutation.addedNodes.length > 0) {
          shouldProcess = true;
        }
      });

      if (shouldProcess) {
        processRules();
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function loadRules() {
    chrome.runtime.sendMessage({ action: 'getRules' }, (response) => {
      if (response) {
        pluginEnabled = response.enabled;
        rules = response.rules || [];
        processRules();
      }
    });
  }

  function init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        loadRules();
        initObserver();
      });
    } else {
      loadRules();
      initObserver();
    }
  }

  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'rulesUpdated') {
      processedRules.clear();
      loadRules();
    }
    
    if (request.action === 'togglePlugin') {
      pluginEnabled = request.enabled;
      if (pluginEnabled) {
        processedRules.clear();
        processRules();
      }
    }
  });

  init();

})();