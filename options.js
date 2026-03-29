document.addEventListener('DOMContentLoaded', () => {
  const rulesList = document.getElementById('rulesList');
  const emptyState = document.getElementById('emptyState');
  const modal = document.getElementById('modal');
  const modalTitle = document.getElementById('modalTitle');
  const ruleForm = document.getElementById('ruleForm');
  const addRuleBtn = document.getElementById('addRuleBtn');
  const closeModalBtn = document.getElementById('closeModal');
  const resetBtn = document.getElementById('resetBtn');
  const resetAllBtn = document.getElementById('resetAllBtn');
  const exportBtn = document.getElementById('exportBtn');
  const importBtn = document.getElementById('importBtn');
  const importFile = document.getElementById('importFile');
  const themeToggle = document.getElementById('themeToggle');

  let rules = [];
  let editingRuleId = null;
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

  function generateId() {
    return 'rule_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  }

  function loadRules() {
    chrome.storage.local.get(['rules'], (result) => {
      rules = result.rules || [];
      renderRules();
    });
  }

  function saveRules() {
    chrome.storage.local.set({ rules }, () => {
      chrome.runtime.sendMessage({ action: 'rulesUpdated' });
      renderRules();
    });
  }

  function renderRules() {
    rulesList.innerHTML = '';
    
    if (rules.length === 0) {
      emptyState.style.display = 'block';
      return;
    }
    
    emptyState.style.display = 'none';
    
    rules.forEach(rule => {
      const ruleCard = createRuleCard(rule);
      rulesList.appendChild(ruleCard);
    });
  }

  function createRuleCard(rule) {
    const card = document.createElement('div');
    card.className = 'rule-card';
    card.dataset.id = rule.id;
    
    const statusClass = rule.enabled ? 'status-enabled' : 'status-disabled';
    const statusText = rule.enabled ? '已启用' : '已禁用';
    
    card.innerHTML = `
      <div class="rule-header">
        <div class="rule-status ${statusClass}">${statusText}</div>
        <div class="rule-actions">
          <button class="btn-icon btn-edit" title="编辑">✏️</button>
          <button class="btn-icon btn-delete" title="删除">🗑️</button>
        </div>
      </div>
      <div class="rule-body">
        <div class="rule-field">
          <label>网站匹配:</label>
          <code>${escapeHtml(rule.urlPattern)}</code>
        </div>
        <div class="rule-field">
          <label>目标 XPath:</label>
          <code>${escapeHtml(rule.xpath)}</code>
        </div>
        <div class="rule-meta">
          <span>策略: ${rule.strategy === 'dom' ? '页面加载' : '持续监听'}</span>
          <span>执行: ${rule.maxExecutions === '1' ? '一次' : '无限制'}</span>
        </div>
      </div>
    `;
    
    card.querySelector('.btn-edit').addEventListener('click', () => editRule(rule.id));
    card.querySelector('.btn-delete').addEventListener('click', () => deleteRule(rule.id));
    
    return card;
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function openModal(rule = null) {
    modal.classList.add('active');
    
    if (rule) {
      editingRuleId = rule.id;
      modalTitle.textContent = '编辑规则';
      document.getElementById('ruleId').value = rule.id;
      document.getElementById('urlPattern').value = rule.urlPattern;
      document.getElementById('xpath').value = rule.xpath;
      document.getElementById('strategy').value = rule.strategy;
      document.getElementById('maxExecutions').value = rule.maxExecutions;
      document.getElementById('enabled').checked = rule.enabled;
    } else {
      editingRuleId = null;
      modalTitle.textContent = '添加规则';
      ruleForm.reset();
      document.getElementById('enabled').checked = true;
    }
  }

  function closeModal() {
    modal.classList.remove('active');
    editingRuleId = null;
    ruleForm.reset();
  }

  function editRule(id) {
    const rule = rules.find(r => r.id === id);
    if (rule) {
      openModal(rule);
    }
  }

  function deleteRule(id) {
    if (confirm('确定要删除这条规则吗？')) {
      rules = rules.filter(r => r.id !== id);
      saveRules();
    }
  }

  function saveRule(e) {
    e.preventDefault();
    
    const ruleData = {
      id: editingRuleId || generateId(),
      urlPattern: document.getElementById('urlPattern').value.trim(),
      xpath: document.getElementById('xpath').value.trim(),
      strategy: document.getElementById('strategy').value,
      maxExecutions: document.getElementById('maxExecutions').value,
      enabled: document.getElementById('enabled').checked,
      executed: false
    };
    
    if (editingRuleId) {
      const index = rules.findIndex(r => r.id === editingRuleId);
      if (index !== -1) {
        rules[index] = ruleData;
      }
    } else {
      rules.push(ruleData);
    }
    
    saveRules();
    closeModal();
  }

  function resetForm() {
    ruleForm.reset();
    document.getElementById('enabled').checked = true;
  }

  function resetAllRules() {
    if (confirm('确定要重置所有规则吗？这将清空所有已配置的规则。')) {
      rules = [];
      saveRules();
    }
  }

  function exportConfig() {
    const config = { rules };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'synapseclick-config.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  function importConfig(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const config = JSON.parse(event.target.result);
        if (config.rules && Array.isArray(config.rules)) {
          rules = config.rules;
          saveRules();
          alert('配置导入成功！');
        } else {
          alert('配置文件格式不正确');
        }
      } catch (error) {
        alert('配置文件解析失败：' + error.message);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  addRuleBtn.addEventListener('click', () => openModal());
  closeModalBtn.addEventListener('click', closeModal);
  ruleForm.addEventListener('submit', saveRule);
  resetBtn.addEventListener('click', resetForm);
  resetAllBtn.addEventListener('click', resetAllRules);
  exportBtn.addEventListener('click', exportConfig);
  importBtn.addEventListener('click', () => importFile.click());
  importFile.addEventListener('change', importConfig);
  themeToggle.addEventListener('click', toggleTheme);

  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('active')) {
      closeModal();
    }
  });

  loadTheme();
  loadRules();
});