document.addEventListener('DOMContentLoaded', () => {
  const pluginToggle = document.getElementById('pluginToggle');
  const statusIndicator = document.getElementById('statusIndicator');
  const activeRulesCount = document.getElementById('activeRulesCount');
  const totalRulesCount = document.getElementById('totalRulesCount');
  const rulesPreview = document.getElementById('rulesPreview');
  const optionsBtn = document.getElementById('optionsBtn');
  const resetExecutedBtn = document.getElementById('resetExecutedBtn');
  const themeToggle = document.getElementById('themeToggle');

  let pluginEnabled = true;
  let rules = [];
  let currentTheme = 'dark';

  function loadTheme() {
    chrome.storage.local.get(['theme'], (result) => {
      currentTheme = result.theme || 'dark';
      applyTheme(currentTheme);
    });
  }

  function applyTheme(theme) {
    if (theme === 'light') {
      document.body.classList.add('light-theme');
      document.querySelector('.theme-icon').textContent = '☀️';
    } else {
      document.body.classList.remove('light-theme');
      document.querySelector('.theme-icon').textContent = '🌙';
    }
  }

  function toggleTheme() {
    currentTheme = currentTheme === 'dark' ? 'light' : 'dark';
    applyTheme(currentTheme);
    chrome.storage.local.set({ theme: currentTheme });
  }

  function loadStatus() {
    chrome.runtime.sendMessage({ action: 'getRules' }, (response) => {
      if (response) {
        pluginEnabled = response.enabled;
        rules = response.rules || [];
        updateUI();
      }
    });
  }

  function updateUI() {
    pluginToggle.checked = pluginEnabled;
    
    if (pluginEnabled) {
      statusIndicator.classList.add('enabled');
      statusIndicator.classList.remove('disabled');
      statusIndicator.querySelector('.status-text').textContent = '已启用';
    } else {
      statusIndicator.classList.add('disabled');
      statusIndicator.classList.remove('enabled');
      statusIndicator.querySelector('.status-text').textContent = '已禁用';
    }

    const activeRules = rules.filter(r => r.enabled).length;
    activeRulesCount.textContent = activeRules;
    totalRulesCount.textContent = rules.length;

    renderRulesPreview();
  }

  function renderRulesPreview() {
    rulesPreview.innerHTML = '';
    
    if (rules.length === 0) {
      rulesPreview.innerHTML = '<div class="preview-empty">暂无规则</div>';
      return;
    }

    rules.slice(0, 3).forEach(rule => {
      const ruleItem = document.createElement('div');
      ruleItem.className = 'preview-item';
      
      const statusClass = rule.enabled ? 'status-enabled' : 'status-disabled';
      const statusText = rule.enabled ? '✓' : '✗';
      
      ruleItem.innerHTML = `
        <span class="preview-status ${statusClass}">${statusText}</span>
        <span class="preview-url">${escapeHtml(rule.urlPattern)}</span>
      `;
      
      rulesPreview.appendChild(ruleItem);
    });

    if (rules.length > 3) {
      const moreItem = document.createElement('div');
      moreItem.className = 'preview-more';
      moreItem.textContent = `还有 ${rules.length - 3} 条规则...`;
      rulesPreview.appendChild(moreItem);
    }
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function togglePlugin() {
    chrome.runtime.sendMessage({ action: 'togglePlugin' }, (response) => {
      if (response) {
        pluginEnabled = response.enabled;
        updateUI();
        
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          if (tabs[0]) {
            chrome.tabs.sendMessage(tabs[0].id, {
              action: 'togglePlugin',
              enabled: pluginEnabled
            }).catch(() => {});
          }
        });
      }
    });
  }

  function openOptions() {
    chrome.runtime.openOptionsPage();
  }

  function resetExecuted() {
    if (confirm('确定要重置所有规则的执行状态吗？')) {
      chrome.runtime.sendMessage({ action: 'resetExecuted' }, (response) => {
        if (response && response.success) {
          alert('执行状态已重置');
          loadStatus();
        }
      });
    }
  }

  pluginToggle.addEventListener('change', togglePlugin);
  optionsBtn.addEventListener('click', openOptions);
  resetExecutedBtn.addEventListener('click', resetExecuted);
  themeToggle.addEventListener('click', toggleTheme);

  loadTheme();
  loadStatus();
});