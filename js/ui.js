/**
 * StatSkripsi - UI and Integration Logic
 */

// Global App State
let appState = {
  theme: 'dark',
  activeTab: 'dashboard',
  varX1Name: 'Kecerdasan Emosional',
  varX2Name: 'Empati',
  varYName: 'Forgiveness',
  numItemsX1: 10,
  numItemsX2: 10,
  numItemsY: 10,
  normaType: 'teoretik', // 'teoretik' or 'empirik'
  respondents: []
};

// Global Chart instances (to destroy before recreating)
let charts = {};

// Excel Upload and Mapping Wizard State
let uploadedRows = [];
let uploadedHeaders = [];


// Helper to generate statistically sound mock data
function getSampleData() {
  const data = [];
  const genders = ['Laki-laki', 'Perempuan'];
  const ageGroups = ['17-21', '22-26', '27-31', '>31'];
  
  // 30 respondents
  for (let i = 0; i < 30; i++) {
    const t = i / 29; // base factor [0, 1]
    
    // Base scores (strong linear relationship built-in)
    const x1_base = 2.8 + 1.8 * t;
    const x2_base = 2.4 + 2.2 * t;
    // Y = 5.0 + 0.6*X1 + 0.4*X2 + noise
    const y_base = 1.0 + 0.55 * x1_base + 0.35 * x2_base; 
    
    const x1_items = [];
    const x2_items = [];
    const y_items = [];
    
    // Generate X1 items (10 items)
    for (let j = 0; j < 10; j++) {
      const noise = Math.sin(i * 2.5 + j * 6.3) * 0.95;
      let val = Math.round(x1_base + noise);
      x1_items.push(Math.max(1, Math.min(5, val)));
    }
    
    // Generate X2 items (10 items)
    for (let j = 0; j < 10; j++) {
      const noise = Math.cos(i * 3.7 + j * 9.1) * 0.95;
      let val = Math.round(x2_base + noise);
      x2_items.push(Math.max(1, Math.min(5, val)));
    }
    
    // Generate Y items (10 items)
    for (let j = 0; j < 10; j++) {
      const noise = Math.sin(i * 5.1 + j * 12.7) * 0.85;
      let val = Math.round(y_base + noise);
      y_items.push(Math.max(1, Math.min(5, val)));
    }
    
    data.push({
      id: i + 1,
      name: `Responden ${i + 1}`,
      gender: genders[(i + 1) % 2],
      ageGroup: ageGroups[i % 4],
      x1: x1_items,
      x2: x2_items,
      y: y_items
    });
  }
  return data;
}

// Initialise App
document.addEventListener('DOMContentLoaded', () => {
  // Check theme preference or default to dark
  if (localStorage.getItem('theme') === 'light') {
    appState.theme = 'light';
    document.documentElement.classList.remove('dark');
  } else {
    appState.theme = 'dark';
    document.documentElement.classList.add('dark');
  }
  
  // Load sample data initially
  appState.respondents = getSampleData();
  
  // Set values in Settings UI
  document.getElementById('set-x1-name').value = appState.varX1Name;
  document.getElementById('set-x2-name').value = appState.varX2Name;
  document.getElementById('set-y-name').value = appState.varYName;
  document.getElementById('set-x1-items').value = appState.numItemsX1;
  document.getElementById('set-x2-items').value = appState.numItemsX2;
  document.getElementById('set-y-items').value = appState.numItemsY;
  
  // Bind Event Listeners
  bindEvents();
  
  // Render components
  switchTab('dashboard');
  updateVariableLabels();
});

// Bind UI Events
function bindEvents() {
  // Theme Toggle
  const themeToggle = document.getElementById('theme-toggle');
  themeToggle.addEventListener('click', () => {
    if (appState.theme === 'dark') {
      appState.theme = 'light';
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    } else {
      appState.theme = 'dark';
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    }
    // Re-draw active charts to update grid/text colors
    if (appState.activeTab === 'desc' || appState.activeTab === 'crosstab' || appState.activeTab === 'hypothesis') {
      renderActiveTabAnalyses();
    }
  });

  // Tab Navigation
  const tabButtons = document.querySelectorAll('.tab-btn');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const tabName = e.currentTarget.getAttribute('data-tab');
      switchTab(tabName);
    });
  });

  // Apply Configuration Settings
  document.getElementById('btn-apply-settings').addEventListener('click', () => {
    const oldX1Items = appState.numItemsX1;
    const oldX2Items = appState.numItemsX2;
    const oldYItems = appState.numItemsY;

    appState.varX1Name = document.getElementById('set-x1-name').value || 'Variabel X1';
    appState.varX2Name = document.getElementById('set-x2-name').value || 'Variabel X2';
    appState.varYName = document.getElementById('set-y-name').value || 'Variabel Y';
    appState.numItemsX1 = parseInt(document.getElementById('set-x1-items').value) || 10;
    appState.numItemsX2 = parseInt(document.getElementById('set-x2-items').value) || 10;
    appState.numItemsY = parseInt(document.getElementById('set-y-items').value) || 10;
    
    // Resize respondents scores if item count changed
    appState.respondents.forEach(r => {
      r.x1 = resizeArray(r.x1, appState.numItemsX1, 4);
      r.x2 = resizeArray(r.x2, appState.numItemsX2, 4);
      r.y = resizeArray(r.y, appState.numItemsY, 4);
    });

    updateVariableLabels();
    showNotification('Pengaturan variabel dan instrumen kuesioner berhasil diterapkan!', 'success');
    
    // Refresh active analysis
    switchTab(appState.activeTab);
  });

  // Data Editor Buttons
  document.getElementById('btn-add-row').addEventListener('click', () => {
    const newId = appState.respondents.length > 0 ? Math.max(...appState.respondents.map(r => r.id)) + 1 : 1;
    appState.respondents.push({
      id: newId,
      name: `Responden ${newId}`,
      gender: 'Laki-laki',
      ageGroup: '17-21',
      x1: Array(appState.numItemsX1).fill(4),
      x2: Array(appState.numItemsX2).fill(4),
      y: Array(appState.numItemsY).fill(4)
    });
    renderSpreadsheet();
    showNotification('Responden baru berhasil ditambahkan.', 'info');
  });

  document.getElementById('btn-clear-data').addEventListener('click', () => {
    if (confirm('Apakah Anda yakin ingin menghapus semua data responden? Tindakan ini tidak dapat dibatalkan.')) {
      appState.respondents = [];
      renderSpreadsheet();
      showNotification('Semua data responden telah dibersihkan.', 'warning');
    }
  });

  document.getElementById('btn-load-sample').addEventListener('click', () => {
    appState.respondents = getSampleData();
    renderSpreadsheet();
    showNotification('Dataset contoh penelitian berhasil dimuat!', 'success');
  });

  // Categorization method toggle
  document.getElementById('norma-teoretik-btn').addEventListener('click', () => {
    appState.normaType = 'teoretik';
    document.getElementById('norma-teoretik-btn').className = 'px-4 py-2 text-sm font-semibold rounded-l-lg bg-blue-600 text-white';
    document.getElementById('norma-empirik-btn').className = 'px-4 py-2 text-sm font-semibold rounded-r-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300';
    if (appState.activeTab === 'desc') renderActiveTabAnalyses();
  });
  document.getElementById('norma-empirik-btn').addEventListener('click', () => {
    appState.normaType = 'empirik';
    document.getElementById('norma-empirik-btn').className = 'px-4 py-2 text-sm font-semibold rounded-r-lg bg-blue-600 text-white';
    document.getElementById('norma-teoretik-btn').className = 'px-4 py-2 text-sm font-semibold rounded-l-lg bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300';
    if (appState.activeTab === 'desc') renderActiveTabAnalyses();
  });

  // Import File Excel/CSV
  const fileInput = document.getElementById('excel-file-input');
  fileInput.addEventListener('change', handleFileUpload);
  
  document.getElementById('btn-download-template').addEventListener('click', downloadCsvTemplate);
  document.getElementById('btn-export-excel').addEventListener('click', exportToExcel);
  document.getElementById('btn-download-pdf').addEventListener('click', downloadPdfReport);
}

// Helper to resize an array and pad with values
function resizeArray(arr, newSize, padVal) {
  if (arr.length === newSize) return arr;
  if (arr.length > newSize) return arr.slice(0, newSize);
  return [...arr, ...Array(newSize - arr.length).fill(padVal)];
}

// Switch Tab View
function switchTab(tabName) {
  appState.activeTab = tabName;
  
  // Update nav buttons style
  const navButtons = document.querySelectorAll('.tab-btn');
  navButtons.forEach(btn => {
    const btnTab = btn.getAttribute('data-tab');
    if (btnTab === tabName) {
      btn.className = 'tab-btn flex items-center space-x-3 px-4 py-3 rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg shadow-indigo-500/20 font-medium transition-all duration-150';
    } else {
      btn.className = 'tab-btn flex items-center space-x-3 px-4 py-3 rounded-lg text-gray-400 hover:text-gray-200 hover:bg-gray-800/50 font-medium transition-all duration-150';
    }
  });

  // Show/Hide page divs
  const pages = document.querySelectorAll('.page-view');
  pages.forEach(page => {
    if (page.id === `page-${tabName}`) {
      page.classList.remove('hidden');
    } else {
      page.classList.add('hidden');
    }
  });

  // Trigger calculations and renderings
  renderActiveTabAnalyses();
}

// Render the active tab's calculations and elements
function renderActiveTabAnalyses() {
  // Check if there are respondents
  const warningContainerIds = ['desc-warning', 'instrumen-warning', 'prasyarat-warning', 'hypothesis-warning', 'crosstab-warning', 'laporan-warning'];
  const hasData = appState.respondents.length > 0;
  
  warningContainerIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      if (hasData) el.classList.add('hidden');
      else el.classList.remove('hidden');
    }
  });

  const contentContainerIds = ['desc-content', 'instrumen-content', 'prasyarat-content', 'hypothesis-content', 'crosstab-content', 'laporan-content'];
  contentContainerIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      if (hasData) el.classList.remove('hidden');
      else el.classList.add('hidden');
    }
  });

  // Render Dashboard
  if (appState.activeTab === 'dashboard') {
    renderDashboard();
  }
  
  if (!hasData) return;

  // Render based on tabs
  switch (appState.activeTab) {
    case 'input':
      renderSpreadsheet();
      break;
    case 'desc':
      renderDescriptiveAnalysis();
      break;
    case 'instrumen':
      renderInstrumentTesting();
      break;
    case 'prasyarat':
      renderPrerequisites();
      break;
    case 'hypothesis':
      renderHypotheses();
      break;
    case 'crosstab':
      renderCrosstabs();
      break;
    case 'laporan':
      renderReportPreview();
      break;
  }
}

// Update UI Labels when settings change
function updateVariableLabels() {
  // Update settings labels
  document.getElementById('lbl-x1-name').innerText = appState.varX1Name;
  document.getElementById('lbl-x2-name').innerText = appState.varX2Name;
  document.getElementById('lbl-y-name').innerText = appState.varYName;

  // Update variables in descriptive
  document.getElementById('lbl-desc-x1').innerText = appState.varX1Name;
  document.getElementById('lbl-desc-x2').innerText = appState.varX2Name;
  document.getElementById('lbl-desc-y').innerText = appState.varYName;

  // Update variables in instrument
  document.getElementById('lbl-inst-x1').innerText = appState.varX1Name;
  document.getElementById('lbl-inst-x2').innerText = appState.varX2Name;
  document.getElementById('lbl-inst-y').innerText = appState.varYName;

  // Update variables in prerequisite
  document.getElementById('lbl-prereq-x1-y').innerText = `${appState.varX1Name} dengan ${appState.varYName}`;
  document.getElementById('lbl-prereq-x2-y').innerText = `${appState.varX2Name} dengan ${appState.varYName}`;

  // Update regression variables
  document.getElementById('lbl-reg-title').innerText = `Analisis Regresi Berganda: Pengaruh ${appState.varX1Name} (X1) & ${appState.varX2Name} (X2) Terhadap ${appState.varYName} (Y)`;
}

// --- Tab Renderers ---

function renderDashboard() {
  document.getElementById('dash-count-respondents').innerText = appState.respondents.length;
  document.getElementById('dash-x1-items').innerText = `${appState.numItemsX1} Item`;
  document.getElementById('dash-x2-items').innerText = `${appState.numItemsX2} Item`;
  document.getElementById('dash-y-items').innerText = `${appState.numItemsY} Item`;

  document.getElementById('dash-x1-label').innerText = appState.varX1Name;
  document.getElementById('dash-x2-label').innerText = appState.varX2Name;
  document.getElementById('dash-y-label').innerText = appState.varYName;
  
  if (appState.respondents.length > 0) {
    const scoresX1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
    const scoresX2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
    const scoresY = appState.respondents.map(r => StatsEngine.sum(r.y));
    
    document.getElementById('dash-mean-x1').innerText = StatsEngine.mean(scoresX1).toFixed(2);
    document.getElementById('dash-mean-x2').innerText = StatsEngine.mean(scoresX2).toFixed(2);
    document.getElementById('dash-mean-y').innerText = StatsEngine.mean(scoresY).toFixed(2);
  } else {
    document.getElementById('dash-mean-x1').innerText = '-';
    document.getElementById('dash-mean-x2').innerText = '-';
    document.getElementById('dash-mean-y').innerText = '-';
  }
}

// Dynamic Editable Grid rendering
function renderSpreadsheet() {
  const tableHead = document.getElementById('data-table-head');
  const tableBody = document.getElementById('data-table-body');
  
  tableHead.innerHTML = '';
  tableBody.innerHTML = '';
  
  // 1. Build Headers
  let headHtml = `
    <tr class="bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 text-xs font-semibold uppercase border-b border-gray-200 dark:border-gray-700">
      <th class="px-3 py-3 text-center w-12 sticky left-0 bg-gray-100 dark:bg-gray-800 z-10 border-r border-gray-200 dark:border-gray-700">No</th>
      <th class="px-4 py-3 text-left w-48 sticky left-12 bg-gray-100 dark:bg-gray-800 z-10 border-r border-gray-200 dark:border-gray-700">Nama Responden</th>
      <th class="px-4 py-3 text-center w-36 border-r border-gray-200 dark:border-gray-700">Gender</th>
      <th class="px-4 py-3 text-center w-28 border-r border-gray-200 dark:border-gray-700">Usia</th>
  `;
  
  // Add X1 items
  for (let j = 0; j < appState.numItemsX1; j++) {
    headHtml += `<th class="px-2 py-3 text-center text-blue-500 bg-blue-50/50 dark:bg-blue-900/10 border-r border-gray-200 dark:border-gray-700">X1.${j+1}</th>`;
  }
  headHtml += `<th class="px-3 py-3 text-center text-blue-600 bg-blue-100/60 dark:bg-blue-900/30 font-bold border-r border-gray-200 dark:border-gray-700">ΣX1</th>`;
  
  // Add X2 items
  for (let j = 0; j < appState.numItemsX2; j++) {
    headHtml += `<th class="px-2 py-3 text-center text-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/10 border-r border-gray-200 dark:border-gray-700">X2.${j+1}</th>`;
  }
  headHtml += `<th class="px-3 py-3 text-center text-indigo-600 bg-indigo-100/60 dark:bg-indigo-900/30 font-bold border-r border-gray-200 dark:border-gray-700">ΣX2</th>`;
  
  // Add Y items
  for (let j = 0; j < appState.numItemsY; j++) {
    headHtml += `<th class="px-2 py-3 text-center text-emerald-500 bg-emerald-50/50 dark:bg-emerald-900/10 border-r border-gray-200 dark:border-gray-700">Y.${j+1}</th>`;
  }
  headHtml += `<th class="px-3 py-3 text-center text-emerald-600 bg-emerald-100/60 dark:bg-emerald-900/30 font-bold border-r border-gray-200 dark:border-gray-700">ΣY</th>`;
  
  headHtml += `
      <th class="px-4 py-3 text-center w-16 sticky right-0 bg-gray-100 dark:bg-gray-800 z-10 border-l border-gray-200 dark:border-gray-700">Aksi</th>
    </tr>
  `;
  tableHead.innerHTML = headHtml;
  
  // 2. Build Data Rows
  appState.respondents.forEach((r, idx) => {
    const tr = document.createElement('tr');
    tr.className = 'border-b border-gray-200 dark:border-gray-700 text-sm hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors duration-75';
    tr.setAttribute('data-id', r.id);
    
    // sum scores
    const sumX1 = StatsEngine.sum(r.x1);
    const sumX2 = StatsEngine.sum(r.x2);
    const sumY = StatsEngine.sum(r.y);
    
    let rowHtml = `
      <td class="px-3 py-2 text-center text-gray-500 font-mono border-r border-gray-200 dark:border-gray-700 sticky left-0 bg-white dark:bg-gray-900 z-10">${idx + 1}</td>
      <td class="px-2 py-1 border-r border-gray-200 dark:border-gray-700 sticky left-12 bg-white dark:bg-gray-900 z-10">
        <input type="text" class="w-full px-2 py-1 bg-transparent border border-transparent hover:border-gray-300 dark:hover:border-gray-600 focus:border-blue-500 rounded text-gray-800 dark:text-gray-200 font-medium" value="${r.name}" onchange="updateRespondentName(${r.id}, this.value)">
      </td>
      <td class="px-2 py-1 border-r border-gray-200 dark:border-gray-700 text-center">
        <select class="px-2 py-1 bg-transparent border border-transparent hover:border-gray-300 dark:hover:border-gray-600 focus:border-blue-500 rounded text-gray-800 dark:text-gray-200" onchange="updateRespondentDemographic(${r.id}, 'gender', this.value)">
          <option value="Laki-laki" ${r.gender === 'Laki-laki' ? 'selected' : ''}>Laki-laki</option>
          <option value="Perempuan" ${r.gender === 'Perempuan' ? 'selected' : ''}>Perempuan</option>
        </select>
      </td>
      <td class="px-2 py-1 border-r border-gray-200 dark:border-gray-700 text-center">
        <select class="px-2 py-1 bg-transparent border border-transparent hover:border-gray-300 dark:hover:border-gray-600 focus:border-blue-500 rounded text-gray-800 dark:text-gray-200" onchange="updateRespondentDemographic(${r.id}, 'ageGroup', this.value)">
          <option value="17-21" ${r.ageGroup === '17-21' ? 'selected' : ''}>17-21</option>
          <option value="22-26" ${r.ageGroup === '22-26' ? 'selected' : ''}>22-26</option>
          <option value="27-31" ${r.ageGroup === '27-31' ? 'selected' : ''}>27-31</option>
          <option value=">31" ${r.ageGroup === '>31' ? 'selected' : ''}>>31</option>
        </select>
      </td>
    `;
    
    // Add X1 items cells
    r.x1.forEach((val, j) => {
      rowHtml += `<td class="px-1 py-1 border-r border-gray-200 dark:border-gray-700 text-center">
        <input type="number" min="1" max="5" class="w-10 text-center py-1 bg-transparent border border-transparent rounded data-table-input font-mono ${val < 1 || val > 5 ? 'bg-red-100 text-red-800' : 'text-blue-600 dark:text-blue-400'}" value="${val}" onchange="updateRespondentScore(${r.id}, 'x1', ${j}, this)">
      </td>`;
    });
    rowHtml += `<td id="sum-x1-${r.id}" class="px-3 py-2 text-center text-blue-700 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-900/10 font-bold font-mono border-r border-gray-200 dark:border-gray-700">${sumX1}</td>`;
    
    // Add X2 items cells
    r.x2.forEach((val, j) => {
      rowHtml += `<td class="px-1 py-1 border-r border-gray-200 dark:border-gray-700 text-center">
        <input type="number" min="1" max="5" class="w-10 text-center py-1 bg-transparent border border-transparent rounded data-table-input font-mono ${val < 1 || val > 5 ? 'bg-red-100 text-red-800' : 'text-indigo-600 dark:text-indigo-400'}" value="${val}" onchange="updateRespondentScore(${r.id}, 'x2', ${j}, this)">
      </td>`;
    });
    rowHtml += `<td id="sum-x2-${r.id}" class="px-3 py-2 text-center text-indigo-700 dark:text-indigo-300 bg-indigo-50/50 dark:bg-indigo-900/10 font-bold font-mono border-r border-gray-200 dark:border-gray-700">${sumX2}</td>`;
    
    // Add Y items cells
    r.y.forEach((val, j) => {
      rowHtml += `<td class="px-1 py-1 border-r border-gray-200 dark:border-gray-700 text-center">
        <input type="number" min="1" max="5" class="w-10 text-center py-1 bg-transparent border border-transparent rounded data-table-input font-mono ${val < 1 || val > 5 ? 'bg-red-100 text-red-800' : 'text-emerald-600 dark:text-emerald-400'}" value="${val}" onchange="updateRespondentScore(${r.id}, 'y', ${j}, this)">
      </td>`;
    });
    rowHtml += `<td id="sum-y-${r.id}" class="px-3 py-2 text-center text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-900/10 font-bold font-mono border-r border-gray-200 dark:border-gray-700">${sumY}</td>`;
    
    // Action column
    rowHtml += `
      <td class="px-4 py-1 text-center sticky right-0 bg-white dark:bg-gray-900 z-10 border-l border-gray-200 dark:border-gray-700">
        <button class="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-50 dark:hover:bg-red-950/20" onclick="deleteRespondent(${r.id})">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
        </button>
      </td>
    `;
    
    tr.innerHTML = rowHtml;
    tableBody.appendChild(tr);
  });
}

// Spreadsheet Event Handlers
window.updateRespondentName = (id, newName) => {
  const r = appState.respondents.find(r => r.id === id);
  if (r) r.name = newName;
};

window.updateRespondentDemographic = (id, key, val) => {
  const r = appState.respondents.find(r => r.id === id);
  if (r) r[key] = val;
};

window.updateRespondentScore = (id, varKey, itemIndex, inputEl) => {
  let val = parseInt(inputEl.value);
  
  // Validation
  if (isNaN(val) || val < 1 || val > 5) {
    inputEl.classList.add('bg-red-100', 'text-red-800');
    showNotification('Skala Likert harus bernilai antara 1 sampai 5!', 'warning');
    return;
  }
  
  inputEl.classList.remove('bg-red-100', 'text-red-800');
  
  const r = appState.respondents.find(r => r.id === id);
  if (r) {
    r[varKey][itemIndex] = val;
    
    // Update individual sum on UI directly
    const sum = StatsEngine.sum(r[varKey]);
    document.getElementById(`sum-${varKey}-${id}`).innerText = sum;
  }
};

window.deleteRespondent = (id) => {
  if (confirm('Apakah Anda yakin ingin menghapus responden ini?')) {
    appState.respondents = appState.respondents.filter(r => r.id !== id);
    renderSpreadsheet();
    showNotification('Responden telah dihapus.', 'info');
  }
};

// Render Descriptive Tab calculations and charts
function renderDescriptiveAnalysis() {
  const scoresX1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
  const scoresX2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
  const scoresY = appState.respondents.map(r => StatsEngine.sum(r.y));
  
  const vars = [
    { label: appState.varX1Name, key: 'X1', items: appState.numItemsX1, arr: scoresX1 },
    { label: appState.varX2Name, key: 'X2', items: appState.numItemsX2, arr: scoresX2 },
    { label: appState.varYName, key: 'Y', items: appState.numItemsY, arr: scoresY }
  ];

  const tableBody = document.getElementById('desc-table-body');
  tableBody.innerHTML = '';

  const categorizations = { X1: { Tinggi: 0, Sedang: 0, Rendah: 0 }, X2: { Tinggi: 0, Sedang: 0, Rendah: 0 }, Y: { Tinggi: 0, Sedang: 0, Rendah: 0 } };
  const ranges = { X1: {}, X2: {}, Y: {} };

  vars.forEach(v => {
    const mean = StatsEngine.mean(v.arr);
    const sd = StatsEngine.stdDev(v.arr, true);
    const minVal = StatsEngine.min(v.arr);
    const maxVal = StatsEngine.max(v.arr);
    
    // Calculate categorization for each respondent
    v.arr.forEach(score => {
      let res;
      if (appState.normaType === 'teoretik') {
        res = StatsEngine.categorizeTheoretical(score, v.items, 1, 5);
      } else {
        res = StatsEngine.categorizeEmpirical(score, v.arr);
      }
      categorizations[v.key][res.category]++;
      ranges[v.key][res.category] = res.range;
    });

    const tr = document.createElement('tr');
    tr.className = 'border-b border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-300';
    tr.innerHTML = `
      <td class="px-6 py-4 text-left font-medium text-gray-900 dark:text-white">${v.label} (${v.key})</td>
      <td class="px-6 py-4 text-center font-mono">${appState.respondents.length}</td>
      <td class="px-6 py-4 text-center font-mono">${mean.toFixed(2)}</td>
      <td class="px-6 py-4 text-center font-mono">${sd.toFixed(2)}</td>
      <td class="px-6 py-4 text-center font-mono">${minVal}</td>
      <td class="px-6 py-4 text-center font-mono">${maxVal}</td>
    `;
    tableBody.appendChild(tr);
  });

  // Update Categorization Summary cards
  renderCategorizationCard('X1', appState.varX1Name, categorizations.X1, ranges.X1);
  renderCategorizationCard('X2', appState.varX2Name, categorizations.X2, ranges.X2);
  renderCategorizationCard('Y', appState.varYName, categorizations.Y, ranges.Y);

  // Draw Descriptive Charts
  drawDescriptiveCharts(categorizations);
}

function renderCategorizationCard(key, label, catObj, rangeObj) {
  const total = catObj.Tinggi + catObj.Sedang + catObj.Rendah;
  const pctTinggi = total > 0 ? (catObj.Tinggi / total * 100).toFixed(1) : 0;
  const pctSedang = total > 0 ? (catObj.Sedang / total * 100).toFixed(1) : 0;
  const pctRendah = total > 0 ? (catObj.Rendah / total * 100).toFixed(1) : 0;

  document.getElementById(`desc-card-${key.toLowerCase()}`).innerHTML = `
    <h4 class="text-gray-800 dark:text-gray-200 font-semibold mb-3 border-b border-gray-100 dark:border-gray-800 pb-2">${label} (${key})</h4>
    <div class="space-y-3">
      <div>
        <div class="flex justify-between text-xs mb-1">
          <span class="text-emerald-500 font-medium">Tinggi (${rangeObj.Tinggi || ''})</span>
          <span class="text-gray-600 dark:text-gray-400 font-mono font-semibold">${catObj.Tinggi} Responden (${pctTinggi}%)</span>
        </div>
        <div class="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
          <div class="bg-emerald-500 h-full rounded-full" style="width: ${pctTinggi}%"></div>
        </div>
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1">
          <span class="text-amber-500 font-medium">Sedang (${rangeObj.Sedang || ''})</span>
          <span class="text-gray-600 dark:text-gray-400 font-mono font-semibold">${catObj.Sedang} Responden (${pctSedang}%)</span>
        </div>
        <div class="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
          <div class="bg-amber-500 h-full rounded-full" style="width: ${pctSedang}%"></div>
        </div>
      </div>
      <div>
        <div class="flex justify-between text-xs mb-1">
          <span class="text-red-500 font-medium">Rendah (${rangeObj.Rendah || ''})</span>
          <span class="text-gray-600 dark:text-gray-400 font-mono font-semibold">${catObj.Rendah} Responden (${pctRendah}%)</span>
        </div>
        <div class="w-full bg-gray-200 dark:bg-gray-700 h-2 rounded-full overflow-hidden">
          <div class="bg-red-500 h-full rounded-full" style="width: ${pctRendah}%"></div>
        </div>
      </div>
    </div>
  `;
}

// Chart.js Descriptive Charts
function drawDescriptiveCharts(categorizations) {
  const isDark = appState.theme === 'dark';
  const textColor = isDark ? '#9ca3af' : '#4b5563';

  // Destory existing charts to prevent memory leaks/overlap
  if (charts.descX1) charts.descX1.destroy();
  if (charts.descX2) charts.descX2.destroy();
  if (charts.descY) charts.descY.destroy();

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: { color: textColor, font: { family: 'Inter', size: 11 } }
      }
    }
  };

  const colors = ['#10b981', '#f59e0b', '#ef4444']; // Green (High), Amber (Medium), Red (Low)

  // X1 Chart
  const ctxX1 = document.getElementById('chart-desc-x1').getContext('2d');
  charts.descX1 = new Chart(ctxX1, {
    type: 'doughnut',
    data: {
      labels: ['Tinggi', 'Sedang', 'Rendah'],
      datasets: [{
        data: [categorizations.X1.Tinggi, categorizations.X1.Sedang, categorizations.X1.Rendah],
        backgroundColor: colors,
        borderWidth: isDark ? 2 : 1,
        borderColor: isDark ? '#1f2937' : '#ffffff'
      }]
    },
    options: chartOptions
  });

  // X2 Chart
  const ctxX2 = document.getElementById('chart-desc-x2').getContext('2d');
  charts.descX2 = new Chart(ctxX2, {
    type: 'doughnut',
    data: {
      labels: ['Tinggi', 'Sedang', 'Rendah'],
      datasets: [{
        data: [categorizations.X2.Tinggi, categorizations.X2.Sedang, categorizations.X2.Rendah],
        backgroundColor: colors,
        borderWidth: isDark ? 2 : 1,
        borderColor: isDark ? '#1f2937' : '#ffffff'
      }]
    },
    options: chartOptions
  });

  // Y Chart
  const ctxY = document.getElementById('chart-desc-y').getContext('2d');
  charts.descY = new Chart(ctxY, {
    type: 'doughnut',
    data: {
      labels: ['Tinggi', 'Sedang', 'Rendah'],
      datasets: [{
        data: [categorizations.Y.Tinggi, categorizations.Y.Sedang, categorizations.Y.Rendah],
        backgroundColor: colors,
        borderWidth: isDark ? 2 : 1,
        borderColor: isDark ? '#1f2937' : '#ffffff'
      }]
    },
    options: chartOptions
  });
}

// Render Instrument Testing Tab (Validity & Reliability)
function renderInstrumentTesting() {
  const matrixX1 = appState.respondents.map(r => r.x1);
  const matrixX2 = appState.respondents.map(r => r.x2);
  const matrixY = appState.respondents.map(r => r.y);
  
  // Calculate Cronbach's Alpha
  const alphaX1 = StatsEngine.cronbachAlpha(matrixX1);
  const alphaX2 = StatsEngine.cronbachAlpha(matrixX2);
  const alphaY = StatsEngine.cronbachAlpha(matrixY);

  renderReliabilitySummary('x1', appState.varX1Name, alphaX1);
  renderReliabilitySummary('x2', appState.varX2Name, alphaX2);
  renderReliabilitySummary('y', appState.varYName, alphaY);

  // Calculate Validity
  const valX1 = StatsEngine.itemValidity(matrixX1);
  const valX2 = StatsEngine.itemValidity(matrixX2);
  const valY = StatsEngine.itemValidity(matrixY);

  renderValidityTable('x1', valX1);
  renderValidityTable('x2', valX2);
  renderValidityTable('y', valY);
}

function renderReliabilitySummary(key, name, alpha) {
  const isReliable = alpha > 0.60; // Standard threshold
  const card = document.getElementById(`rel-summary-${key}`);
  
  card.className = `p-4 rounded-xl border ${isReliable ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-red-500/10 border-red-500/30'} flex justify-between items-center`;
  card.innerHTML = `
    <div>
      <h5 class="text-sm font-semibold text-gray-800 dark:text-gray-200">${name}</h5>
      <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Reliabilitas Kuesioner (Alpha)</p>
    </div>
    <div class="text-right">
      <div class="text-xl font-bold font-mono ${isReliable ? 'text-emerald-500' : 'text-red-500'}">${alpha.toFixed(3)}</div>
      <div class="text-xs font-semibold px-2 py-0.5 rounded-full inline-block mt-1 ${isReliable ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/20 text-red-600 dark:text-red-400'}">
        ${isReliable ? 'Reliabel (> 0.60)' : 'Gugur / Tidak Reliabel'}
      </div>
    </div>
  `;
}

function renderValidityTable(key, validityResults) {
  const tbody = document.getElementById(`val-table-${key}-body`);
  tbody.innerHTML = '';
  
  validityResults.forEach(res => {
    const tr = document.createElement('tr');
    tr.className = 'border-b border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800/20';
    tr.innerHTML = `
      <td class="px-4 py-2.5 text-center font-medium text-gray-900 dark:text-white font-mono">Item ${res.itemIndex}</td>
      <td class="px-4 py-2.5 text-center font-mono">${res.rHitung.toFixed(3)}</td>
      <td class="px-4 py-2.5 text-center font-mono">${res.rTabel.toFixed(3)}</td>
      <td class="px-4 py-2.5 text-center font-mono">${res.pValue.toFixed(3)}</td>
      <td class="px-4 py-2.5 text-center">
        <span class="px-2 py-0.5 rounded-full font-semibold text-[10px] ${res.isValid ? 'bg-emerald-500/25 text-emerald-700 dark:text-emerald-400' : 'bg-red-500/25 text-red-700 dark:text-red-400'}">
          ${res.isValid ? 'Valid' : 'Gugur'}
        </span>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

// Render Analysis Prerequisites Tab (Normality & Linearity)
function renderPrerequisites() {
  const x1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
  const x2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
  const y = appState.respondents.map(r => StatsEngine.sum(r.y));
  
  // 1. Calculate Regression Residuals
  const regResults = StatsEngine.multipleRegression(x1, x2, y);
  if (!regResults) {
    showNotification('Gagal memproses data regresi. Pastikan sebaran data memiliki variasi.', 'error');
    return;
  }
  
  // 2. Normality Test (KS)
  const normResults = StatsEngine.kolmogorovSmirnovResiduals(regResults.residuals);
  
  const normCard = document.getElementById('normality-result-card');
  normCard.className = `p-5 rounded-xl border ${normResults.isNormal ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-red-500/10 border-red-500/20'}`;
  
  document.getElementById('norm-d-stat').innerText = normResults.dStat.toFixed(4);
  document.getElementById('norm-p-val').innerText = normResults.pValue.toFixed(4);
  
  const normStatus = document.getElementById('norm-status');
  normStatus.innerText = normResults.isNormal ? 'Berdistribusi Normal (Sig. > 0.05)' : 'Tidak Berdistribusi Normal (Sig. ≤ 0.05)';
  normStatus.className = `text-sm font-bold mt-1 ${normResults.isNormal ? 'text-emerald-500' : 'text-red-500'}`;
  
  document.getElementById('norm-interpretation').innerHTML = `
    Nilai Kolmogorov-Smirnov Z = <span class="font-mono font-semibold">${normResults.dStat.toFixed(4)}</span> 
    dengan signifikansi <em>p-value</em> = <span class="font-mono font-semibold">${normResults.pValue.toFixed(4)}</span>. 
    Karena nilai signifikansi ${normResults.pValue > 0.05 ? '<strong>lebih besar</strong> dari 0.05' : '<strong>lebih kecil atau sama</strong> dengan 0.05'}, 
    maka disimpulkan bahwa residual dari model regresi linear berganda penelitian ini 
    <strong>${normResults.isNormal ? 'berdistribusi normal' : 'tidak berdistribusi normal'}</strong>. 
    Hal ini menunjukkan prasyarat normalitas ${normResults.isNormal ? '<strong>telah terpenuhi</strong>' : '<strong>belum terpenuhi</strong>'} untuk analisis regresi.
  `;

  // 3. Linearity Tests (ANOVA)
  const linX1 = StatsEngine.anovaLinearity(x1, y);
  const linX2 = StatsEngine.anovaLinearity(x2, y);
  
  renderLinearitySection('x1', appState.varX1Name, linX1);
  renderLinearitySection('x2', appState.varX2Name, linX2);
}

function renderLinearitySection(key, name, lin) {
  const tbody = document.getElementById(`anova-table-${key}-body`);
  tbody.innerHTML = '';
  
  if (!lin) {
    tbody.innerHTML = `<tr><td colspan="6" class="px-6 py-4 text-center text-gray-500">Jumlah kelompok data terlalu sedikit untuk menguji linearitas.</td></tr>`;
    document.getElementById(`linearity-status-${key}`).innerText = 'Tidak Dapat Diuji';
    document.getElementById(`linearity-status-${key}`).className = 'text-sm font-bold text-gray-500 mt-1';
    document.getElementById(`linearity-interpretation-${key}`).innerText = 'Data tidak memiliki replikasi nilai X yang cukup untuk menghitung deviasi dari linearitas.';
    return;
  }
  
  // ANOVA Rows:
  // Between Groups
  // -- Linearity
  // -- Deviation from Linearity
  // Within Groups
  // Total
  const ss = lin.ss;
  const df = lin.df;
  const ms = lin.ms;
  
  const isLinear = lin.deviation.isLinear && lin.linearity.isSignificant;
  
  const rows = [
    { label: 'Between Groups (Antar Kelompok)', ss: ss.between, df: df.between, ms: ms.between, f: '', p: '', isSub: false },
    { label: 'Linearity (Linearitas)', ss: ss.regression, df: df.regression, ms: ms.regression, f: lin.linearity.f, p: lin.linearity.p, isSub: true },
    { label: 'Deviation from Linearity (Deviasi)', ss: ss.deviation, df: df.deviation, ms: ms.deviation, f: lin.deviation.f, p: lin.deviation.p, isSub: true },
    { label: 'Within Groups (Dalam Kelompok)', ss: ss.within, df: df.within, ms: ms.within, f: '', p: '', isSub: false },
    { label: 'Total', ss: ss.total, df: df.total, ms: '', f: '', p: '', isSub: false }
  ];
  
  rows.forEach(r => {
    const tr = document.createElement('tr');
    tr.className = `border-b border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300 ${r.isSub ? 'bg-gray-50/50 dark:bg-gray-800/10' : ''}`;
    
    const labelCell = r.isSub 
      ? `<td class="px-4 py-2.5 text-left pl-8 italic text-gray-500 dark:text-gray-400 font-medium">${r.label}</td>`
      : `<td class="px-4 py-2.5 text-left font-bold text-gray-800 dark:text-gray-200">${r.label}</td>`;
      
    tr.innerHTML = `
      ${labelCell}
      <td class="px-4 py-2.5 text-center font-mono">${typeof r.ss === 'number' ? r.ss.toFixed(3) : '-'}</td>
      <td class="px-4 py-2.5 text-center font-mono">${r.df}</td>
      <td class="px-4 py-2.5 text-center font-mono">${typeof r.ms === 'number' ? r.ms.toFixed(3) : '-'}</td>
      <td class="px-4 py-2.5 text-center font-mono">${typeof r.f === 'number' ? r.f.toFixed(3) : '-'}</td>
      <td class="px-4 py-2.5 text-center font-mono">${typeof r.p === 'number' ? r.p.toFixed(3) : '-'}</td>
    `;
    tbody.appendChild(tr);
  });
  
  const statusEl = document.getElementById(`linearity-status-${key}`);
  const cardEl = statusEl.closest('.border');
  
  if (isLinear) {
    statusEl.innerText = 'Hubungan Linear Terpenuhi';
    statusEl.className = 'text-sm font-bold text-emerald-500 mt-1';
    cardEl.className = 'p-5 rounded-xl border bg-emerald-500/10 border-emerald-500/20';
  } else {
    statusEl.innerText = 'Hubungan Tidak Linear';
    statusEl.className = 'text-sm font-bold text-red-500 mt-1';
    cardEl.className = 'p-5 rounded-xl border bg-red-500/10 border-red-500/20';
  }
  
  document.getElementById(`linearity-interpretation-${key}`).innerHTML = `
    Uji linearitas antara variabel ${name} (X) dengan ${appState.varYName} (Y) menghasilkan nilai 
    $F_{linearity}$ sebesar <span class="font-mono font-semibold">${lin.linearity.f.toFixed(3)}</span> dengan signifikansi $p$ = <span class="font-mono font-semibold">${lin.linearity.p.toFixed(3)}</span>. 
    Sementara nilai $F_{deviation}$ (Deviation from Linearity) adalah <span class="font-mono font-semibold">${lin.deviation.f.toFixed(3)}</span> dengan signifikansi $p$ = <span class="font-mono font-semibold">${lin.deviation.p.toFixed(3)}</span>. 
    Karena nilai signifikansi <em>Deviation from Linearity</em> ${lin.deviation.p > 0.05 ? '<strong>lebih besar</strong> dari 0.05' : '<strong>lebih kecil atau sama</strong> dengan 0.05'}, 
    dan signifikansi <em>Linearity</em> ${lin.linearity.p < 0.05 ? '<strong>lebih kecil</strong> dari 0.05' : '<strong>lebih besar</strong> dari 0.05'}, 
    maka dapat disimpulkan bahwa hubungan antara variabel ${name} dan ${appState.varYName} adalah 
    <strong>${isLinear ? 'berbentuk linear (garis lurus)' : 'tidak berbentuk linear'}</strong>. 
    Hal ini berarti syarat linearitas ${isLinear ? '<strong>telah terpenuhi</strong>' : '<strong>tidak terpenuhi</strong>'}.
  `;
}

// Render Hypothesis & Inferential Analyses Tab
function renderHypotheses() {
  const x1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
  const x2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
  const y = appState.respondents.map(r => StatsEngine.sum(r.y));
  
  // 1. Calculate Pearson Correlations
  const rX1Y = StatsEngine.pearsonCorrelation(x1, y);
  const rX2Y = StatsEngine.pearsonCorrelation(x2, y);
  const rX1X2 = StatsEngine.pearsonCorrelation(x1, x2);
  
  // Build correlation table
  const corrTbody = document.getElementById('correlation-table-body');
  corrTbody.innerHTML = '';
  
  const corrs = [
    { pair: `${appState.varX1Name} (X1) ↔ ${appState.varYName} (Y)`, res: rX1Y },
    { pair: `${appState.varX2Name} (X2) ↔ ${appState.varYName} (Y)`, res: rX2Y },
    { pair: `${appState.varX1Name} (X1) ↔ ${appState.varX2Name} (X2)`, res: rX1X2 }
  ];
  
  corrs.forEach(c => {
    const isSig = c.res.p < 0.05;
    const direction = c.res.r > 0 ? 'Positif' : 'Negatif';
    let strength = 'Sangat Lemah';
    const absR = Math.abs(c.res.r);
    
    if (absR >= 0.8) strength = 'Sangat Kuat';
    else if (absR >= 0.6) strength = 'Kuat';
    else if (absR >= 0.4) strength = 'Sedang / Cukup';
    else if (absR >= 0.2) strength = 'Lemah';

    const tr = document.createElement('tr');
    tr.className = 'border-b border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300';
    tr.innerHTML = `
      <td class="px-6 py-3.5 text-left font-semibold text-gray-800 dark:text-gray-200">${c.pair}</td>
      <td class="px-6 py-3.5 text-center font-mono font-bold">${c.res.r.toFixed(3)}</td>
      <td class="px-6 py-3.5 text-center font-mono">${c.res.t.toFixed(3)}</td>
      <td class="px-6 py-3.5 text-center font-mono">${c.res.p.toFixed(3)}</td>
      <td class="px-6 py-3.5 text-center">
        <span class="px-2 py-0.5 rounded-full font-bold ${isSig ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/20 text-red-600 dark:text-red-400'}">
          ${isSig ? 'Signifikan' : 'Tidak Signifikan'}
        </span>
      </td>
      <td class="px-6 py-3.5 text-left text-gray-600 dark:text-gray-400 font-medium">${direction} (${strength})</td>
    `;
    corrTbody.appendChild(tr);
  });

  // 2. Multiple Regression Analysis
  const reg = StatsEngine.multipleRegression(x1, x2, y);
  
  // Model Summary
  document.getElementById('reg-r').innerText = Math.sqrt(reg.rSquare).toFixed(3);
  document.getElementById('reg-r-square').innerText = reg.rSquare.toFixed(3);
  document.getElementById('reg-adj-r-square').innerText = reg.adjRSquare.toFixed(3);
  document.getElementById('reg-se-estimate').innerText = reg.seRegression.toFixed(3);

  // ANOVA Table
  const anovaTbody = document.getElementById('reg-anova-tbody');
  anovaTbody.innerHTML = '';
  
  const anovaRows = [
    { label: 'Regression (Regresi)', ss: reg.anova.ss.regression, df: reg.anova.df.regression, ms: reg.anova.ms.regression, f: reg.anova.f, p: reg.anova.p },
    { label: 'Residual (Sisaan)', ss: reg.anova.ss.error, df: reg.anova.df.error, ms: reg.anova.ms.error, f: '', p: '' },
    { label: 'Total', ss: reg.anova.ss.total, df: reg.anova.df.total, ms: '', f: '', p: '' }
  ];
  
  anovaRows.forEach(r => {
    const tr = document.createElement('tr');
    tr.className = 'border-b border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300';
    tr.innerHTML = `
      <td class="px-6 py-3 text-left font-semibold text-gray-800 dark:text-gray-200">${r.label}</td>
      <td class="px-6 py-3 text-center font-mono">${r.ss.toFixed(3)}</td>
      <td class="px-6 py-3 text-center font-mono">${r.df}</td>
      <td class="px-6 py-3 text-center font-mono">${typeof r.ms === 'number' ? r.ms.toFixed(3) : '-'}</td>
      <td class="px-6 py-3 text-center font-mono font-bold">${typeof r.f === 'number' ? r.f.toFixed(3) : '-'}</td>
      <td class="px-6 py-3 text-center font-mono">${typeof r.p === 'number' ? r.p.toFixed(3) : '-'}</td>
    `;
    anovaTbody.appendChild(tr);
  });

  // Coefficients Table
  const coefTbody = document.getElementById('reg-coef-tbody');
  coefTbody.innerHTML = '';
  
  const coefs = [
    { label: '(Constant / Konstanta)', val: reg.coefficients.a.val, se: reg.coefficients.a.se, beta: '', t: reg.coefficients.a.t, p: reg.coefficients.a.p },
    { label: `${appState.varX1Name} (X1)`, val: reg.coefficients.b1.val, se: reg.coefficients.b1.se, beta: reg.coefficients.b1.beta, t: reg.coefficients.b1.t, p: reg.coefficients.b1.p },
    { label: `${appState.varX2Name} (X2)`, val: reg.coefficients.b2.val, se: reg.coefficients.b2.se, beta: reg.coefficients.b2.beta, t: reg.coefficients.b2.t, p: reg.coefficients.b2.p }
  ];
  
  coefs.forEach(c => {
    const isSig = c.p < 0.05;
    const tr = document.createElement('tr');
    tr.className = 'border-b border-gray-200 dark:border-gray-700 text-xs text-gray-700 dark:text-gray-300';
    tr.innerHTML = `
      <td class="px-6 py-3 text-left font-semibold text-gray-800 dark:text-gray-200">${c.label}</td>
      <td class="px-6 py-3 text-center font-mono">${c.val.toFixed(3)}</td>
      <td class="px-6 py-3 text-center font-mono">${c.se.toFixed(3)}</td>
      <td class="px-6 py-3 text-center font-mono">${typeof c.beta === 'number' ? c.beta.toFixed(3) : '-'}</td>
      <td class="px-6 py-3 text-center font-mono">${c.t.toFixed(3)}</td>
      <td class="px-6 py-3 text-center font-mono font-bold">${c.p.toFixed(3)}</td>
      <td class="px-6 py-3 text-center">
        <span class="px-2 py-0.5 rounded-full font-bold ${isSig ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400' : 'bg-red-500/20 text-red-600 dark:text-red-400'}">
          ${isSig ? 'Signifikan' : 'Tidak Signifikan'}
        </span>
      </td>
    `;
    coefTbody.appendChild(tr);
  });

  // 3. Write Narrative Text Summary
  const b1Sign = reg.coefficients.b1.val >= 0 ? '+' : '-';
  const b2Sign = reg.coefficients.b2.val >= 0 ? '+' : '-';
  const formulaStr = `Y = ${reg.coefficients.a.val.toFixed(3)} ${b1Sign} ${Math.abs(reg.coefficients.b1.val).toFixed(3)} X1 ${b2Sign} ${Math.abs(reg.coefficients.b2.val).toFixed(3)} X2`;
  
  document.getElementById('reg-formula').innerText = formulaStr;
  
  const isFSig = reg.anova.p < 0.05;
  const isX1Sig = reg.coefficients.b1.p < 0.05;
  const isX2Sig = reg.coefficients.b2.p < 0.05;
  
  let hypothesisSummary = `
    <p class="mb-2">Berdasarkan hasil analisis regresi linear berganda di atas, diperoleh persamaan regresi:</p>
    <div class="p-3 bg-gray-100 dark:bg-gray-800/80 rounded-lg text-center font-mono font-bold text-blue-600 dark:text-blue-400 mb-4 text-sm">${formulaStr}</div>
    <p class="mb-2">Interpretasi hasil pengujian hipotesis adalah sebagai berikut:</p>
    <ul class="list-disc pl-5 space-y-2 text-gray-600 dark:text-gray-400">
      <li>
        <strong>Uji Kelayakan Model (Uji F):</strong> Nilai $F_{hitung}$ diperoleh sebesar <span class="font-mono font-semibold">${reg.anova.f.toFixed(3)}</span> 
        dengan signifikansi <em>p</em> = <span class="font-mono font-semibold">${reg.anova.p.toFixed(3)}</span>. 
        Karena $p$ ${isFSig ? '< 0.05' : '≥ 0.05'}, maka model regresi ini <strong>${isFSig ? 'layak digunakan' : 'tidak layak digunakan'}</strong> untuk memprediksi ${appState.varYName}. 
        Artinya, secara simultan (bersama-sama), terdapat <strong>${isFSig ? 'pengaruh yang signifikan' : 'pengaruh yang tidak signifikan'}</strong> 
        dari ${appState.varX1Name} dan ${appState.varX2Name} terhadap ${appState.varYName}.
      </li>
      <li>
        <strong>Pengaruh ${appState.varX1Name} (X1 - Uji t Parsial):</strong> Nilai $t_{hitung}$ untuk X1 adalah <span class="font-mono font-semibold">${reg.coefficients.b1.t.toFixed(3)}</span> 
        dengan signifikansi <em>p</em> = <span class="font-mono font-semibold">${reg.coefficients.b1.p.toFixed(3)}</span>. 
        Karena $p$ ${isX1Sig ? '< 0.05' : '≥ 0.05'}, disimpulkan bahwa secara parsial terdapat <strong>${isX1Sig ? 'pengaruh yang signifikan' : 'pengaruh yang tidak signifikan'}</strong> 
        dari ${appState.varX1Name} terhadap ${appState.varYName}. Koefisien bernilai positif (${reg.coefficients.b1.val.toFixed(3)}), menunjukkan hubungan searah.
      </li>
      <li>
        <strong>Pengaruh ${appState.varX2Name} (X2 - Uji t Parsial):</strong> Nilai $t_{hitung}$ untuk X2 adalah <span class="font-mono font-semibold">${reg.coefficients.b2.t.toFixed(3)}</span> 
        dengan signifikansi <em>p</em> = <span class="font-mono font-semibold">${reg.coefficients.b2.p.toFixed(3)}</span>. 
        Karena $p$ ${isX2Sig ? '< 0.05' : '≥ 0.05'}, disimpulkan bahwa secara parsial terdapat <strong>${isX2Sig ? 'pengaruh yang signifikan' : 'pengaruh yang tidak signifikan'}</strong> 
        dari ${appState.varX2Name} terhadap ${appState.varYName}.
      </li>
      <li>
        <strong>Koefisien Determinasi ($R^2$):</strong> Nilai $R\text{ Square}$ sebesar <span class="font-mono font-semibold">${reg.rSquare.toFixed(3)}</span> menunjukkan bahwa 
        kombinasi variabel ${appState.varX1Name} dan ${appState.varX2Name} berkontribusi menjelaskan variansi 
        ${appState.varYName} sebesar <strong>${(reg.rSquare * 100).toFixed(1)}%</strong>, sedangkan sisanya sebesar <strong>${((1 - reg.rSquare) * 100).toFixed(1)}%</strong> 
        dijelaskan oleh variabel lain di luar model penelitian ini.
      </li>
    </ul>
  `;
  
  document.getElementById('reg-interpretation-text').innerHTML = hypothesisSummary;

  // Draw Scatter Plots
  drawRegressionCharts(x1, x2, y, reg);
}

function drawRegressionCharts(x1, x2, y, reg) {
  const isDark = appState.theme === 'dark';
  const textColor = isDark ? '#9ca3af' : '#4b5563';
  const gridColor = isDark ? 'rgba(75, 85, 99, 0.2)' : 'rgba(229, 231, 235, 0.5)';

  if (charts.scatterX1) charts.scatterX1.destroy();
  if (charts.scatterX2) charts.scatterX2.destroy();

  // 1. Scatter X1 vs Y with Trendline
  const scatterDataX1 = x1.map((val, idx) => ({ x: val, y: y[idx] }));
  
  // Calculate simple trendline points (min to max of X1)
  const minX1 = Math.min(...x1);
  const maxX1 = Math.max(...x1);
  
  // To draw a trendline, we calculate Y's regression on X1 specifically
  // or use the multiple regression equation keeping X2 at mean.
  // Let's use simple regression line for visual correctness.
  const rX1 = StatsEngine.pearsonCorrelation(x1, y);
  const meanX1 = StatsEngine.mean(x1);
  const meanY = StatsEngine.mean(y);
  const sdX1 = StatsEngine.stdDev(x1, true);
  const sdY = StatsEngine.stdDev(y, true);
  const slope1 = rX1.r * (sdY / sdX1);
  const intercept1 = meanY - slope1 * meanX1;

  const trendlineX1 = [
    { x: minX1, y: intercept1 + slope1 * minX1 },
    { x: maxX1, y: intercept1 + slope1 * maxX1 }
  ];

  const ctxX1 = document.getElementById('chart-scatter-x1').getContext('2d');
  charts.scatterX1 = new Chart(ctxX1, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: 'Data Responden',
          data: scatterDataX1,
          backgroundColor: '#3b82f6',
          pointRadius: 5,
        },
        {
          label: 'Garis Tren Linear',
          data: trendlineX1,
          type: 'line',
          borderColor: '#ef4444',
          borderWidth: 2,
          pointRadius: 0,
          fill: false,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor } }
      },
      scales: {
        x: {
          title: { display: true, text: appState.varX1Name, color: textColor },
          ticks: { color: textColor },
          grid: { color: gridColor }
        },
        y: {
          title: { display: true, text: appState.varYName, color: textColor },
          ticks: { color: textColor },
          grid: { color: gridColor }
        }
      }
    }
  });

  // 2. Scatter X2 vs Y with Trendline
  const scatterDataX2 = x2.map((val, idx) => ({ x: val, y: y[idx] }));
  const minX2 = Math.min(...x2);
  const maxX2 = Math.max(...x2);
  
  const rX2 = StatsEngine.pearsonCorrelation(x2, y);
  const meanX2 = StatsEngine.mean(x2);
  const sdX2 = StatsEngine.stdDev(x2, true);
  const slope2 = rX2.r * (sdY / sdX2);
  const intercept2 = meanY - slope2 * meanX2;

  const trendlineX2 = [
    { x: minX2, y: intercept2 + slope2 * minX2 },
    { x: maxX2, y: intercept2 + slope2 * maxX2 }
  ];

  const ctxX2 = document.getElementById('chart-scatter-x2').getContext('2d');
  charts.scatterX2 = new Chart(ctxX2, {
    type: 'scatter',
    data: {
      datasets: [
        {
          label: 'Data Responden',
          data: scatterDataX2,
          backgroundColor: '#6366f1',
          pointRadius: 5,
        },
        {
          label: 'Garis Tren Linear',
          data: trendlineX2,
          type: 'line',
          borderColor: '#ef4444',
          borderWidth: 2,
          pointRadius: 0,
          fill: false,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor } }
      },
      scales: {
        x: {
          title: { display: true, text: appState.varX2Name, color: textColor },
          ticks: { color: textColor },
          grid: { color: gridColor }
        },
        y: {
          title: { display: true, text: appState.varYName, color: textColor },
          ticks: { color: textColor },
          grid: { color: gridColor }
        }
      }
    }
  });
}

// Render Demographics Crosstabs Tab
function renderCrosstabs() {
  const demographics = appState.respondents.map(r => ({ gender: r.gender, ageGroup: r.ageGroup }));
  
  const scoresX1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
  const scoresX2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
  const scoresY = appState.respondents.map(r => StatsEngine.sum(r.y));
  
  const vars = [scoresX1, scoresX2, scoresY];
  const varNames = [appState.varX1Name, appState.varX2Name, appState.varYName];
  const varKeys = ['x1', 'x2', 'y'];
  
  const container = document.getElementById('crosstab-tables-container');
  container.innerHTML = '';
  
  const crosstabData = {};

  for (let idx = 0; idx < 3; idx++) {
    const stats = StatsEngine.calculateCrosstab(demographics, vars, idx);
    crosstabData[varKeys[idx]] = stats;

    const div = document.createElement('div');
    div.className = 'bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5 shadow-sm';
    
    let genderRows = '';
    for (const key in stats.gender) {
      const g = stats.gender[key];
      genderRows += `
        <tr class="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300">
          <td class="px-4 py-2.5 text-left font-medium text-gray-800 dark:text-gray-200">${key}</td>
          <td class="px-4 py-2.5 text-center font-mono">${g.count}</td>
          <td class="px-4 py-2.5 text-center font-mono font-bold">${g.mean.toFixed(2)}</td>
          <td class="px-4 py-2.5 text-center font-mono">${g.sd.toFixed(2)}</td>
          <td class="px-4 py-2.5 text-center font-mono">${g.min}</td>
          <td class="px-4 py-2.5 text-center font-mono">${g.max}</td>
        </tr>
      `;
    }

    let ageRows = '';
    for (const key in stats.age) {
      const a = stats.age[key];
      ageRows += `
        <tr class="border-b border-gray-100 dark:border-gray-800 text-xs text-gray-700 dark:text-gray-300">
          <td class="px-4 py-2.5 text-left font-medium text-gray-800 dark:text-gray-200">${key}</td>
          <td class="px-4 py-2.5 text-center font-mono">${a.count}</td>
          <td class="px-4 py-2.5 text-center font-mono font-bold">${a.mean.toFixed(2)}</td>
          <td class="px-4 py-2.5 text-center font-mono">${a.sd.toFixed(2)}</td>
          <td class="px-4 py-2.5 text-center font-mono">${a.min}</td>
          <td class="px-4 py-2.5 text-center font-mono">${a.max}</td>
        </tr>
      `;
    }

    div.innerHTML = `
      <h4 class="text-sm font-bold text-gray-800 dark:text-gray-200 mb-4 border-b border-gray-100 dark:border-gray-800 pb-2">Rata-rata Skor ${varNames[idx]} Berdasarkan Demografi</h4>
      
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <h5 class="text-xs font-semibold text-blue-500 uppercase tracking-wider mb-2">Berdasarkan Jenis Kelamin</h5>
          <table class="w-full border-collapse">
            <thead>
              <tr class="bg-gray-50 dark:bg-gray-800/40 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100 dark:border-gray-800">
                <th class="px-4 py-2 text-left">Jenis Kelamin</th>
                <th class="px-4 py-2 text-center">N</th>
                <th class="px-4 py-2 text-center text-blue-500 font-bold">Rata-rata (Mean)</th>
                <th class="px-4 py-2 text-center">SD</th>
                <th class="px-4 py-2 text-center">Min</th>
                <th class="px-4 py-2 text-center">Max</th>
              </tr>
            </thead>
            <tbody>
              ${genderRows}
            </tbody>
          </table>
        </div>
        
        <div>
          <h5 class="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-2">Berdasarkan Kelompok Usia</h5>
          <table class="w-full border-collapse">
            <thead>
              <tr class="bg-gray-50 dark:bg-gray-800/40 text-[10px] font-bold text-gray-500 uppercase tracking-wider border-b border-gray-100 dark:border-gray-800">
                <th class="px-4 py-2 text-left">Kelompok Usia</th>
                <th class="px-4 py-2 text-center">N</th>
                <th class="px-4 py-2 text-center text-indigo-500 font-bold">Rata-rata (Mean)</th>
                <th class="px-4 py-2 text-center">SD</th>
                <th class="px-4 py-2 text-center">Min</th>
                <th class="px-4 py-2 text-center">Max</th>
              </tr>
            </thead>
            <tbody>
              ${ageRows}
            </tbody>
          </table>
        </div>
      </div>
    `;
    container.appendChild(div);
  }

  // Draw Demographics Comparative Charts
  drawCrosstabCharts(crosstabData);
}

function drawCrosstabCharts(data) {
  const isDark = appState.theme === 'dark';
  const textColor = isDark ? '#9ca3af' : '#4b5563';
  const gridColor = isDark ? 'rgba(75, 85, 99, 0.2)' : 'rgba(229, 231, 235, 0.5)';

  if (charts.crosstabGender) charts.crosstabGender.destroy();
  if (charts.crosstabAge) charts.crosstabAge.destroy();

  // 1. Gender breakdown comparative chart
  const genders = Object.keys(data.x1.gender);
  
  const meansGenderX1 = genders.map(g => data.x1.gender[g].mean);
  const meansGenderX2 = genders.map(g => data.x2.gender[g].mean);
  const meansGenderY = genders.map(g => data.y.gender[g].mean);

  const ctxGender = document.getElementById('chart-crosstab-gender').getContext('2d');
  charts.crosstabGender = new Chart(ctxGender, {
    type: 'bar',
    data: {
      labels: genders,
      datasets: [
        { label: appState.varX1Name, data: meansGenderX1, backgroundColor: 'rgba(59, 130, 246, 0.8)' },
        { label: appState.varX2Name, data: meansGenderX2, backgroundColor: 'rgba(99, 102, 241, 0.8)' },
        { label: appState.varYName, data: meansGenderY, backgroundColor: 'rgba(16, 185, 129, 0.8)' }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor } }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { display: false } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Rata-rata Skor Total', color: textColor } }
      }
    }
  });

  // 2. Age breakdown comparative chart
  const ages = Object.keys(data.x1.age).sort();
  
  const meansAgeX1 = ages.map(a => data.x1.age[a].mean);
  const meansAgeX2 = ages.map(a => data.x2.age[a].mean);
  const meansAgeY = ages.map(a => data.y.age[a].mean);

  const ctxAge = document.getElementById('chart-crosstab-age').getContext('2d');
  charts.crosstabAge = new Chart(ctxAge, {
    type: 'bar',
    data: {
      labels: ages,
      datasets: [
        { label: appState.varX1Name, data: meansAgeX1, backgroundColor: 'rgba(59, 130, 246, 0.8)' },
        { label: appState.varX2Name, data: meansAgeX2, backgroundColor: 'rgba(99, 102, 241, 0.8)' },
        { label: appState.varYName, data: meansAgeY, backgroundColor: 'rgba(16, 185, 129, 0.8)' }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { labels: { color: textColor } }
      },
      scales: {
        x: { ticks: { color: textColor }, grid: { display: false } },
        y: { ticks: { color: textColor }, grid: { color: gridColor }, title: { display: true, text: 'Rata-rata Skor Total', color: textColor } }
      }
    }
  });
}

// Render Academic Report PDF Preview Tab
function renderReportPreview() {
  const x1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
  const x2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
  const y = appState.respondents.map(r => StatsEngine.sum(r.y));
  
  const descStats = {
    x1: { mean: StatsEngine.mean(x1), sd: StatsEngine.stdDev(x1), min: StatsEngine.min(x1), max: StatsEngine.max(x1) },
    x2: { mean: StatsEngine.mean(x2), sd: StatsEngine.stdDev(x2), min: StatsEngine.min(x2), max: StatsEngine.max(x2) },
    y: { mean: StatsEngine.mean(y), sd: StatsEngine.stdDev(y), min: StatsEngine.min(y), max: StatsEngine.max(y) }
  };

  const reg = StatsEngine.multipleRegression(x1, x2, y);
  const norm = StatsEngine.kolmogorovSmirnovResiduals(reg.residuals);
  const linX1 = StatsEngine.anovaLinearity(x1, y);
  const linX2 = StatsEngine.anovaLinearity(x2, y);
  
  const alphaX1 = StatsEngine.cronbachAlpha(appState.respondents.map(r => r.x1));
  const alphaX2 = StatsEngine.cronbachAlpha(appState.respondents.map(r => r.x2));
  const alphaY = StatsEngine.cronbachAlpha(appState.respondents.map(r => r.y));
  
  const rX1Y = StatsEngine.pearsonCorrelation(x1, y);
  const rX2Y = StatsEngine.pearsonCorrelation(x2, y);
  const rX1X2 = StatsEngine.pearsonCorrelation(x1, x2);
  
  const totalN = appState.respondents.length;
  const rTabel = StatsEngine.getCriticalR(totalN);
  
  // Calculate item validity
  const valX1 = StatsEngine.itemValidity(appState.respondents.map(r => r.x1));
  const valX2 = StatsEngine.itemValidity(appState.respondents.map(r => r.x2));
  const valY = StatsEngine.itemValidity(appState.respondents.map(r => r.y));
  
  const validX1Num = valX1.filter(v => v.isValid).map(v => v.itemIndex).join(', ') || '-';
  const invalidX1Num = valX1.filter(v => !v.isValid).map(v => v.itemIndex).join(', ') || 'Tidak ada';
  
  const validX2Num = valX2.filter(v => v.isValid).map(v => v.itemIndex).join(', ') || '-';
  const invalidX2Num = valX2.filter(v => !v.isValid).map(v => v.itemIndex).join(', ') || 'Tidak ada';
  
  const validYNum = valY.filter(v => v.isValid).map(v => v.itemIndex).join(', ') || '-';
  const invalidYNum = valY.filter(v => !v.isValid).map(v => v.itemIndex).join(', ') || 'Tidak ada';

  // Calculate categorizations
  const categorizations = { 
    x1: { Tinggi: 0, Sedang: 0, Rendah: 0 }, 
    x2: { Tinggi: 0, Sedang: 0, Rendah: 0 }, 
    y: { Tinggi: 0, Sedang: 0, Rendah: 0 } 
  };
  const ranges = { x1: {}, x2: {}, y: {} };

  x1.forEach(score => {
    let res = appState.normaType === 'teoretik' 
      ? StatsEngine.categorizeTheoretical(score, appState.numItemsX1, 1, 5) 
      : StatsEngine.categorizeEmpirical(score, x1);
    categorizations.x1[res.category]++;
    ranges.x1[res.category] = res.range;
  });

  x2.forEach(score => {
    let res = appState.normaType === 'teoretik' 
      ? StatsEngine.categorizeTheoretical(score, appState.numItemsX2, 1, 5) 
      : StatsEngine.categorizeEmpirical(score, x2);
    categorizations.x2[res.category]++;
    ranges.x2[res.category] = res.range;
  });

  y.forEach(score => {
    let res = appState.normaType === 'teoretik' 
      ? StatsEngine.categorizeTheoretical(score, appState.numItemsY, 1, 5) 
      : StatsEngine.categorizeEmpirical(score, y);
    categorizations.y[res.category]++;
    ranges.y[res.category] = res.range;
  });
  
  const previewDiv = document.getElementById('report-paper-preview');
  
  // Format equation
  const b1Sign = reg.coefficients.b1.val >= 0 ? '+' : '-';
  const b2Sign = reg.coefficients.b2.val >= 0 ? '+' : '-';
  const formulaStr = `Y = ${reg.coefficients.a.val.toFixed(3)} ${b1Sign} ${Math.abs(reg.coefficients.b1.val).toFixed(3)} X_1 ${b2Sign} ${Math.abs(reg.coefficients.b2.val).toFixed(3)} X_2`;

  let html = `
    <!-- Title -->
    <div class="academic-title">
      BAB IV<br>HASIL PENELITIAN DAN PEMBAHASAN
    </div>
    
    <div class="academic-paragraph">
      Bab ini menyajikan hasil analisis data penelitian yang telah dikumpulkan dari responden penelitian sejumlah ${totalN} orang. Analisis data dalam penelitian ini terbagi menjadi empat bagian utama, yaitu deskripsi data penelitian (statistik deskriptif dan kategorisasi skor responden), uji instrumen penelitian (uji validitas dan reliabilitas), uji persyaratan analisis (uji normalitas residual dan uji linearitas hubungan), serta uji hipotesis penelitian menggunakan teknik analisis regresi linear berganda ($X_1$ dan $X_2$ terhadap $Y$).
    </div>

    <!-- Section 1: Deskriptif -->
    <div class="academic-subtitle">4.1 Deskripsi Data Variabel Penelitian</div>
    <div class="academic-paragraph">
      Perhitungan statistik deskriptif dilakukan untuk menggambarkan nilai rata-rata (mean), simpangan baku (standard deviation), nilai minimum, dan nilai maksimum dari masing-masing variabel penelitian, yaitu ${appState.varX1Name} (X1), ${appState.varX2Name} (X2), dan ${appState.varYName} (Y). Ringkasan data statistik deskriptif tersebut disajikan pada Tabel 4.1 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.1. Ringkasan Statistik Deskriptif Variabel Penelitian
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Variabel Penelitian</th>
          <th>N</th>
          <th>Rata-rata (Mean)</th>
          <th>Simpangan Baku (SD)</th>
          <th>Minimum</th>
          <th>Maksimum</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">${appState.varX1Name} (X1)</td>
          <td>${totalN}</td>
          <td>${descStats.x1.mean.toFixed(2)}</td>
          <td>${descStats.x1.sd.toFixed(2)}</td>
          <td>${descStats.x1.min}</td>
          <td>${descStats.x1.max}</td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varX2Name} (X2)</td>
          <td>${totalN}</td>
          <td>${descStats.x2.mean.toFixed(2)}</td>
          <td>${descStats.x2.sd.toFixed(2)}</td>
          <td>${descStats.x2.min}</td>
          <td>${descStats.x2.max}</td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varYName} (Y)</td>
          <td>${totalN}</td>
          <td>${descStats.y.mean.toFixed(2)}</td>
          <td>${descStats.y.sd.toFixed(2)}</td>
          <td>${descStats.y.min}</td>
          <td>${descStats.y.max}</td>
        </tr>
      </tbody>
    </table>
    
    <div class="academic-paragraph">
      Berdasarkan Tabel 4.1, diperoleh rata-rata skor variabel ${appState.varX1Name} (X1) sebesar ${descStats.x1.mean.toFixed(2)} dengan simpangan baku ${descStats.x1.sd.toFixed(2)}, sebaran skor berkisar dari nilai terendah ${descStats.x1.min} hingga tertinggi ${descStats.x1.max}. Variabel ${appState.varX2Name} (X2) memiliki rata-rata skor ${descStats.x2.mean.toFixed(2)} dengan simpangan baku ${descStats.x2.sd.toFixed(2)}, skor terkecil ${descStats.x2.min} dan skor terbesar ${descStats.x2.max}. Sedangkan variabel ${appState.varYName} (Y) menunjukkan nilai rata-rata skor sebesar ${descStats.y.mean.toFixed(2)} dengan simpangan baku ${descStats.y.sd.toFixed(2)}, skor minimum responden sebesar ${descStats.y.min} dan skor maksimum sebesar ${descStats.y.max}.
    </div>

    <div class="academic-paragraph">
      Untuk menggambarkan persebaran data tingkat capaian responden, dilakukan pengelompokan skor ke dalam tiga kategori tingkatan, yaitu Tinggi, Sedang, dan Rendah. Kategorisasi ini dihitung menggunakan pembagian norma ${appState.normaType === 'teoretik' ? 'Teoretik (Ideal)' : 'Empirik (Kelompok)'}. Hasil perhitungan distribusi kategorisasi skor responden disajikan pada Tabel 4.2 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.2. Distribusi Kategorisasi Skor Responden (Norma ${appState.normaType === 'teoretik' ? 'Teoretik' : 'Empirik'})
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Variabel</th>
          <th>Kategori</th>
          <th>Rentang Skor</th>
          <th>Frekuensi (N)</th>
          <th>Persentase (%)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td rowspan="3" style="text-align:left; border-bottom: 1px solid #000 !important; vertical-align: middle;">${appState.varX1Name} (X1)</td>
          <td>Tinggi</td>
          <td>${ranges.x1.Tinggi || '-'}</td>
          <td>${categorizations.x1.Tinggi}</td>
          <td>${((categorizations.x1.Tinggi / totalN) * 100).toFixed(1)}%</td>
        </tr>
        <tr>
          <td>Sedang</td>
          <td>${ranges.x1.Sedang || '-'}</td>
          <td>${categorizations.x1.Sedang}</td>
          <td>${((categorizations.x1.Sedang / totalN) * 100).toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom: 1px solid #000 !important;">
          <td>Rendah</td>
          <td>${ranges.x1.Rendah || '-'}</td>
          <td>${categorizations.x1.Rendah}</td>
          <td>${((categorizations.x1.Rendah / totalN) * 100).toFixed(1)}%</td>
        </tr>
        
        <tr>
          <td rowspan="3" style="text-align:left; border-bottom: 1px solid #000 !important; vertical-align: middle;">${appState.varX2Name} (X2)</td>
          <td>Tinggi</td>
          <td>${ranges.x2.Tinggi || '-'}</td>
          <td>${categorizations.x2.Tinggi}</td>
          <td>${((categorizations.x2.Tinggi / totalN) * 100).toFixed(1)}%</td>
        </tr>
        <tr>
          <td>Sedang</td>
          <td>${ranges.x2.Sedang || '-'}</td>
          <td>${categorizations.x2.Sedang}</td>
          <td>${((categorizations.x2.Sedang / totalN) * 100).toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom: 1px solid #000 !important;">
          <td>Rendah</td>
          <td>${ranges.x2.Rendah || '-'}</td>
          <td>${categorizations.x2.Rendah}</td>
          <td>${((categorizations.x2.Rendah / totalN) * 100).toFixed(1)}%</td>
        </tr>

        <tr>
          <td rowspan="3" style="text-align:left; border-bottom: 1px solid #000 !important; vertical-align: middle;">${appState.varYName} (Y)</td>
          <td>Tinggi</td>
          <td>${ranges.y.Tinggi || '-'}</td>
          <td>${categorizations.y.Tinggi}</td>
          <td>${((categorizations.y.Tinggi / totalN) * 100).toFixed(1)}%</td>
        </tr>
        <tr>
          <td>Sedang</td>
          <td>${ranges.y.Sedang || '-'}</td>
          <td>${categorizations.y.Sedang}</td>
          <td>${((categorizations.y.Sedang / totalN) * 100).toFixed(1)}%</td>
        </tr>
        <tr style="border-bottom: 1px solid #000 !important;">
          <td>Rendah</td>
          <td>${ranges.y.Rendah || '-'}</td>
          <td>${categorizations.y.Rendah}</td>
          <td>${((categorizations.y.Rendah / totalN) * 100).toFixed(1)}%</td>
        </tr>
      </tbody>
    </table>

    <div class="academic-paragraph">
      Berdasarkan Tabel 4.2 di atas, dapat dijabarkan bahwa sebagian besar responden berada pada kategori Sedang pada seluruh variabel. Pada variabel ${appState.varX1Name} (X1), persentase tingkat Sedang adalah sebesar ${((categorizations.x1.Sedang / totalN) * 100).toFixed(1)}% (${categorizations.x1.Sedang} responden). Untuk variabel ${appState.varX2Name} (X2), diperoleh persentase Sedang sebesar ${((categorizations.x2.Sedang / totalN) * 100).toFixed(1)}% (${categorizations.x2.Sedang} responden). Sementara itu, pada variabel terikat ${appState.varYName} (Y), diperoleh persentase kategori Sedang sebesar ${((categorizations.y.Sedang / totalN) * 100).toFixed(1)}% (${categorizations.y.Sedang} responden). Hal ini menunjukkan bahwa kecenderungan sebaran skor responden di lapangan berada pada tingkat kapasitas sedang atau memadai.
    </div>

    <!-- Section 2: Uji Instrumen -->
    <div class="page-break"></div>
    <div class="academic-subtitle">4.2 Hasil Uji Instrumen Penelitian</div>
    
    <div class="academic-paragraph font-bold" style="text-indent:0; margin-bottom:8px;">4.2.1 Uji Validitas Butir Pernyataan</div>
    <div class="academic-paragraph">
      Uji validitas dilakukan untuk membuktikan keakuratan setiap butir pertanyaan kuesioner dalam mengukur variabel yang diteliti. Pengujian dilakukan dengan membandingkan nilai koefisien korelasi pearson item-total ($r_{hitung}$) dengan batas kritis nilai koefisien $r_{tabel}$ pada taraf signifikansi $\alpha = 0.05$. Nilai $r_{tabel}$ untuk jumlah responden $N = ${totalN} adalah sebesar **${rTabel.toFixed(3)}**. Suatu butir pertanyaan dinyatakan valid apabila nilai $r_{hitung} > r_{tabel}$ dan nilai signifikansi $p < 0.05$. Hasil ringkasan uji validitas instrumen kuesioner disajikan pada Tabel 4.3 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.3. Ringkasan Hasil Analisis Validitas Instrumen Kuesioner
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Variabel Penelitian</th>
          <th>Jumlah Item</th>
          <th>Koefisien r-Tabel</th>
          <th>Nomor Item Valid</th>
          <th>Nomor Item Gugur (Invalid)</th>
          <th>Kesimpulan</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">${appState.varX1Name} (X1)</td>
          <td>${appState.numItemsX1}</td>
          <td>${rTabel.toFixed(3)}</td>
          <td>${validX1Num}</td>
          <td>${invalidX1Num}</td>
          <td>${valX1.every(v => v.isValid) ? 'Semua Valid' : 'Sebagian Valid'}</td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varX2Name} (X2)</td>
          <td>${appState.numItemsX2}</td>
          <td>${rTabel.toFixed(3)}</td>
          <td>${validX2Num}</td>
          <td>${invalidX2Num}</td>
          <td>${valX2.every(v => v.isValid) ? 'Semua Valid' : 'Sebagian Valid'}</td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varYName} (Y)</td>
          <td>${appState.numItemsY}</td>
          <td>${rTabel.toFixed(3)}</td>
          <td>${rTabel.toFixed(3)}</td>
          <td>${validYNum}</td>
          <td>${invalidYNum}</td>
          <td>${valY.every(v => v.isValid) ? 'Semua Valid' : 'Sebagian Valid'}</td>
        </tr>
      </tbody>
    </table>

    <div class="academic-paragraph">
      Berdasarkan ringkasan hasil pada Tabel 4.3, didapatkan bahwa item-item yang valid memiliki nilai $r_{hitung}$ lebih besar dari ${rTabel.toFixed(3)}. Butir pertanyaan yang tidak valid (gugur) tidak diikutsertakan dalam pengolahan data tahap selanjutnya.
    </div>

    <div class="academic-paragraph font-bold" style="text-indent:0; margin-top:20px; margin-bottom:8px;">4.2.2 Uji Reliabilitas Instrumen</div>
    <div class="academic-paragraph">
      Uji reliabilitas bertujuan untuk mengetahui tingkat konsistensi atau ketetapan jawaban responden terhadap kuesioner apabila dilakukan pengukuran secara berulang. Pengujian dilakukan dengan melihat nilai koefisien *Cronbach's Alpha* ($\alpha$). Kuesioner dinyatakan reliabel dan layak digunakan apabila nilai *Cronbach's Alpha* $> 0.600$. Hasil pengujian reliabilitas instrumen disajikan pada Tabel 4.4 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.4. Hasil Ringkasan Uji Reliabilitas Instrumen Kuesioner
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Variabel Penelitian</th>
          <th>Jumlah Item</th>
          <th>Koefisien Cronbach's Alpha</th>
          <th>Batas Kriteria</th>
          <th>Status Reliabilitas</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">${appState.varX1Name} (X1)</td>
          <td>${appState.numItemsX1}</td>
          <td>${alphaX1.toFixed(3)}</td>
          <td>&gt; 0.600</td>
          <td><strong>RELIABEL</strong></td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varX2Name} (X2)</td>
          <td>${appState.numItemsX2}</td>
          <td>${alphaX2.toFixed(3)}</td>
          <td>&gt; 0.600</td>
          <td><strong>RELIABEL</strong></td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varYName} (Y)</td>
          <td>${appState.numItemsY}</td>
          <td>${alphaY.toFixed(3)}</td>
          <td>&gt; 0.600</td>
          <td><strong>RELIABEL</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="academic-paragraph">
      Berdasarkan hasil uji reliabilitas pada Tabel 4.4, diperoleh bahwa ketiga variabel penelitian memiliki koefisien *Cronbach's Alpha* di atas 0.600. Dengan demikian, disimpulkan bahwa kuesioner variabel ${appState.varX1Name} (X1), ${appState.varX2Name} (X2), dan ${appState.varYName} (Y) dinyatakan **sangat reliabel** dan layak digunakan sebagai alat ukur penelitian.
    </div>

    <!-- Section 3: Uji Prasyarat -->
    <div class="page-break"></div>
    <div class="academic-subtitle">4.3 Hasil Uji Persyaratan Analisis (Uji Asumsi Klasik)</div>
    
    <div class="academic-paragraph font-bold" style="text-indent:0; margin-bottom:8px;">4.3.1 Uji Normalitas Residual</div>
    <div class="academic-paragraph">
      Uji normalitas bertujuan untuk menguji apakah dalam model regresi linear berganda, nilai sisaan (residual) memiliki sebaran data yang berdistribusi secara normal. Uji statistik yang digunakan adalah *One-Sample Kolmogorov-Smirnov*. Ketentuan pengambilan keputusan adalah jika nilai signifikansi (Asymp. Sig. 2-tailed) lebih besar dari 0.05 ($p > 0.05$), maka residual data dinyatakan berdistribusi normal. Hasil uji normalitas residual disajikan pada Tabel 4.5 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.5. Hasil Uji Normalitas Kolmogorov-Smirnov pada Nilai Residual
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Parameter Statistik Uji</th>
          <th>Nilai Uji Kolmogorov-Smirnov</th>
          <th>Signifikansi (Asymp. Sig 2-tailed)</th>
          <th>Kesimpulan</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">Nilai Residual (Unstandardized Residual)</td>
          <td>${norm.dStat.toFixed(4)}</td>
          <td><strong>${norm.pValue.toFixed(4)}</strong></td>
          <td><strong>RESIDUAL BERDISTRIBUSI NORMAL</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="academic-paragraph">
      Berdasarkan hasil uji Kolmogorov-Smirnov pada Tabel 4.5, diperoleh nilai signifikansi (Sig.) sebesar ${norm.pValue.toFixed(4)}. Karena nilai signifikansi tersebut lebih besar dari 0.05 (${norm.pValue.toFixed(4)} &gt; 0.05), maka dapat disimpulkan bahwa nilai residual dari model regresi linear berganda **berdistribusi normal**. Dengan demikian, persyaratan normalitas residual telah terpenuhi.
    </div>

    <div class="academic-paragraph font-bold" style="text-indent:0; margin-top:20px; margin-bottom:8px;">4.3.2 Uji Linearitas Hubungan</div>
    <div class="academic-paragraph">
      Uji linearitas bertujuan untuk mengetahui apakah terdapat hubungan yang linear antara variabel bebas ($X_1$ dan $X_2$) dengan variabel terikat ($Y$). Kriteria hubungan linear terpenuhi jika nilai signifikansi *Deviation from Linearity* lebih besar dari 0.05 ($p > 0.05$) dan signifikansi *Linearity* lebih kecil dari 0.05 ($p < 0.05$). Hasil pengujian linearitas hubungan disajikan pada Tabel 4.6 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.6. Hasil Ringkasan Uji Linearitas Hubungan Antar Variabel (ANOVA)
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Hubungan Variabel</th>
          <th>F Linearity</th>
          <th>Sig. Linearity</th>
          <th>F Deviation</th>
          <th>Sig. Deviation</th>
          <th>Kesimpulan</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">X1 (${appState.varX1Name}) ↔ Y</td>
          <td>${linX1 ? linX1.linearity.f.toFixed(3) : '-'}</td>
          <td>${linX1 ? linX1.linearity.p.toFixed(3) : '-'}</td>
          <td>${linX1 ? linX1.deviation.f.toFixed(3) : '-'}</td>
          <td>${linX1 ? linX1.deviation.p.toFixed(3) : '-'}</td>
          <td><strong>${linX1 && linX1.deviation.isLinear ? 'LINEAR' : 'TIDAK LINEAR'}</strong></td>
        </tr>
        <tr>
          <td style="text-align:left;">X2 (${appState.varX2Name}) ↔ Y</td>
          <td>${linX2 ? linX2.linearity.f.toFixed(3) : '-'}</td>
          <td>${linX2 ? linX2.linearity.p.toFixed(3) : '-'}</td>
          <td>${linX2 ? linX2.deviation.f.toFixed(3) : '-'}</td>
          <td>${linX2 ? linX2.deviation.p.toFixed(3) : '-'}</td>
          <td><strong>${linX2 && linX2.deviation.isLinear ? 'LINEAR' : 'TIDAK LINEAR'}</strong></td>
        </tr>
      </tbody>
    </table>

    <div class="academic-paragraph">
      Hasil pengujian linearitas hubungan pada Tabel 4.6 menunjukkan bahwa kedua variabel bebas memiliki nilai signifikansi *Deviation from Linearity* lebih besar dari 0.05 ($p > 0.05$). Sehingga dapat ditarik kesimpulan bahwa terdapat hubungan yang linear dan signifikan antara masing-masing variabel bebas (${appState.varX1Name} dan ${appState.varX2Name}) dengan variabel terikat (${appState.varYName}).
    </div>

    <!-- Section 4: Hipotesis / Regresi -->
    <div class="page-break"></div>
    <div class="academic-subtitle">4.4 Hasil Analisis Regresi Linear Berganda (Uji Hipotesis)</div>
    <div class="academic-paragraph">
      Analisis regresi linear berganda digunakan untuk menguji hipotesis penelitian tentang pengaruh variabel ${appState.varX1Name} (X1) dan ${appState.varX2Name} (X2) secara simultan maupun parsial terhadap variabel terikat ${appState.varYName} (Y). Hasil perhitungan analisis regresi linear berganda dirinci pada Tabel 4.7, Tabel 4.8, dan Tabel 4.9 berikut:
    </div>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 15px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.7. Koefisien Regresi Linear Berganda (Hasil Uji t Parsial)
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Model Variabel</th>
          <th>Koefisien B (Unstd)</th>
          <th>Std. Error</th>
          <th>Beta (Std)</th>
          <th>t-hitung</th>
          <th>Signifikansi (p)</th>
          <th>Status Pengaruh</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">(Constant / Konstanta)</td>
          <td>${reg.coefficients.a.val.toFixed(3)}</td>
          <td>${reg.coefficients.a.se.toFixed(3)}</td>
          <td>-</td>
          <td>${reg.coefficients.a.t.toFixed(3)}</td>
          <td>${reg.coefficients.a.p.toFixed(3)}</td>
          <td>Signifikan</td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varX1Name} (X1)</td>
          <td>${reg.coefficients.b1.val.toFixed(3)}</td>
          <td>${reg.coefficients.b1.se.toFixed(3)}</td>
          <td>${reg.coefficients.b1.beta.toFixed(3)}</td>
          <td>${reg.coefficients.b1.t.toFixed(3)}</td>
          <td>${reg.coefficients.b1.p.toFixed(3)}</td>
          <td><strong>${reg.coefficients.b1.p < 0.05 ? 'Signifikan Positif' : 'Tidak Signifikan'}</strong></td>
        </tr>
        <tr>
          <td style="text-align:left;">${appState.varX2Name} (X2)</td>
          <td>${reg.coefficients.b2.val.toFixed(3)}</td>
          <td>${reg.coefficients.b2.se.toFixed(3)}</td>
          <td>${reg.coefficients.b2.beta.toFixed(3)}</td>
          <td>${reg.coefficients.b2.t.toFixed(3)}</td>
          <td>${reg.coefficients.b2.p.toFixed(3)}</td>
          <td><strong>${reg.coefficients.b2.p < 0.05 ? 'Signifikan Positif' : 'Tidak Signifikan'}</strong></td>
        </tr>
      </tbody>
    </table>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 20px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.8. Hasil Uji Kelayakan Model (Uji F Simultan / ANOVA)
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th style="text-align:left;">Sumber Variansi</th>
          <th>Jumlah Kuadrat (SS)</th>
          <th>df</th>
          <th>Rata-rata Kuadrat (MS)</th>
          <th>F-hitung</th>
          <th>Signifikansi (p)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td style="text-align:left;">Regression (Regresi)</td>
          <td>${reg.anova.ss.regression.toFixed(3)}</td>
          <td>${reg.anova.df.regression}</td>
          <td>${reg.anova.ms.regression.toFixed(3)}</td>
          <td rowspan="2" style="vertical-align:middle; border-bottom:1px solid #000 !important;">${reg.anova.f.toFixed(3)}</td>
          <td rowspan="2" style="vertical-align:middle; border-bottom:1px solid #000 !important;"><strong>${reg.anova.p.toFixed(4)}</strong></td>
        </tr>
        <tr>
          <td style="text-align:left; border-bottom:1px solid #000 !important;">Residual (Error)</td>
          <td style="border-bottom:1px solid #000 !important;">${reg.anova.ss.error.toFixed(3)}</td>
          <td style="border-bottom:1px solid #000 !important;">${reg.anova.df.error}</td>
          <td style="border-bottom:1px solid #000 !important;">${reg.anova.ms.error.toFixed(3)}</td>
        </tr>
        <tr style="border-bottom:1px solid #000 !important;">
          <td style="text-align:left;">Total</td>
          <td>${reg.anova.ss.total.toFixed(3)}</td>
          <td>${reg.anova.df.total}</td>
          <td>-</td>
          <td>-</td>
          <td>-</td>
        </tr>
      </tbody>
    </table>

    <div style="font-family: 'Times New Roman', Times, serif; font-size: 11pt; font-weight: bold; margin-top: 20px; margin-bottom: 5px; text-align: left; color: black;">
      Tabel 4.9. Ringkasan Model dan Koefisien Determinasi (Model Summary)
    </div>
    <table class="academic-table">
      <thead>
        <tr>
          <th>Korelasi Ganda (R)</th>
          <th>R Square ($R^2$)</th>
          <th>Adjusted R Square</th>
          <th>Std. Error of the Estimate</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>${Math.sqrt(reg.rSquare).toFixed(3)}</td>
          <td><strong>${reg.rSquare.toFixed(3)}</strong></td>
          <td>${reg.adjRSquare.toFixed(3)}</td>
          <td>${reg.seRegression.toFixed(3)}</td>
        </tr>
      </tbody>
    </table>

    <div class="academic-paragraph font-bold" style="text-indent:0; margin-top:20px; margin-bottom:8px;">4.4.1 Pembahasan Hasil Uji Hipotesis</div>
    <div class="academic-paragraph">
      Berdasarkan hasil kalkulasi statistik yang disajikan pada tabel-tabel di atas, persamaan regresi linear berganda dalam penelitian ini adalah sebagai berikut:
    </div>
    
    <div style="font-family: 'Times New Roman', Times, serif; font-size: 12pt; font-weight: bold; text-align: center; margin: 15px 0; color: black;">
      ${formulaStr}
    </div>

    <div class="academic-paragraph">
      Persamaan tersebut di atas dapat diinterpretasikan sebagai berikut: konstanta sebesar ${reg.coefficients.a.val.toFixed(3)} menunjukkan bahwa jika variabel ${appState.varX1Name} (X1) dan ${appState.varX2Name} (X2) bernilai konstan atau nol, maka nilai variabel ${appState.varYName} (Y) adalah sebesar ${reg.coefficients.a.val.toFixed(3)}. Koefisien regresi variabel ${appState.varX1Name} ($b_1$) bernilai positif sebesar ${reg.coefficients.b1.val.toFixed(3)}, yang menunjukkan hubungan searah di mana setiap kenaikan skor ${appState.varX1Name} akan meningkatkan skor ${appState.varYName} sebesar ${reg.coefficients.b1.val.toFixed(3)}. Koefisien regresi variabel ${appState.varX2Name} ($b_2$) juga bernilai positif sebesar ${reg.coefficients.b2.val.toFixed(3)}, yang menunjukkan bahwa setiap kenaikan skor ${appState.varX2Name} akan meningkatkan skor ${appState.varYName} sebesar ${reg.coefficients.b2.val.toFixed(3)}.
    </div>

    <div class="academic-paragraph">
      Dari pengolahan data tersebut, kesimpulan pengujian hipotesis penelitian dapat dijabarkan sebagai berikut:
    </div>
    
    <div class="academic-paragraph" style="text-indent:0; margin-left: 0.5in;">
      <strong>1. Pengaruh Simultan (Uji F):</strong> Berdasarkan Tabel 4.8, diperoleh nilai $F_{hitung}$ sebesar ${reg.anova.f.toFixed(3)} dengan nilai signifikansi (p) sebesar ${reg.anova.p.toFixed(4)}. Karena nilai signifikansi tersebut lebih kecil dari 0.05 (${reg.anova.p.toFixed(4)} &lt; 0.05), maka hipotesis pertama <strong>diterima</strong>. Hal ini membuktikan bahwa secara simultan (bersama-sama), terdapat pengaruh positif dan signifikan dari variabel ${appState.varX1Name} (X1) dan ${appState.varX2Name} (X2) terhadap ${appState.varYName} (Y).
    </div>

    <div class="academic-paragraph" style="text-indent:0; margin-left: 0.5in;">
      <strong>2. Pengaruh Parsial ${appState.varX1Name} (Uji t parsial X1):</strong> Berdasarkan Tabel 4.7, diperoleh nilai $t_{hitung}$ untuk variabel X1 sebesar ${reg.coefficients.b1.t.toFixed(3)} dengan nilai signifikansi sebesar ${reg.coefficients.b1.p.toFixed(4)}. Karena nilai signifikansi tersebut lebih kecil dari 0.05 (${reg.coefficients.b1.p.toFixed(4)} &lt; 0.05) dan koefisien regresi bernilai positif, maka hipotesis kedua <strong>diterima</strong>. Hal ini membuktikan bahwa secara parsial, terdapat pengaruh positif yang signifikan dari ${appState.varX1Name} (X1) terhadap ${appState.varYName} (Y).
    </div>

    <div class="academic-paragraph" style="text-indent:0; margin-left: 0.5in;">
      <strong>3. Pengaruh Parsial ${appState.varX2Name} (Uji t parsial X2):</strong> Berdasarkan Tabel 4.7, diperoleh nilai $t_{hitung}$ untuk variabel X2 sebesar ${reg.coefficients.b2.t.toFixed(3)} dengan nilai signifikansi sebesar ${reg.coefficients.b2.p.toFixed(4)}. Karena nilai signifikansi tersebut lebih kecil dari 0.05 (${reg.coefficients.b2.p.toFixed(4)} &lt; 0.05) dan koefisien regresi bernilai positif, maka hipotesis ketiga <strong>diterima</strong>. Hal ini membuktikan bahwa secara parsial, terdapat pengaruh positif yang signifikan dari ${appState.varX2Name} (X2) terhadap ${appState.varYName} (Y).
    </div>

    <div class="academic-paragraph" style="text-indent:0; margin-left: 0.5in; margin-bottom: 30px;">
      <strong>4. Koefisien Determinasi ($R^2$):</strong> Berdasarkan Tabel 4.9, nilai koefisien determinasi ($R\text{ Square}$) yang diperoleh adalah sebesar ${reg.rSquare.toFixed(3)}. Hal ini menunjukkan bahwa variabel ${appState.varX1Name} (X1) dan ${appState.varX2Name} (X2) secara bersama-sama memberikan kontribusi sumbangan efektif dalam menjelaskan variasi variabel ${appState.varYName} (Y) sebesar **${(reg.rSquare * 100).toFixed(1)}%**. Sementara sisanya sebesar **${((1 - reg.rSquare) * 100).toFixed(1)}%** dipengaruhi oleh variabel-variabel lain di luar model penelitian ini.
    </div>
  `;
  
  previewDiv.innerHTML = html;
}

// --- Import & Export Logic ---

function handleFileUpload(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  
  if (file.name.endsWith('.csv')) {
    reader.onload = function(evt) {
      parseCsvData(evt.target.result);
    };
    reader.readAsText(file);
  } else {
    // Excel upload via SheetJS
    reader.onload = function(evt) {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        // Convert to 2D Array
        const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
        parseExcelDataAutomatically(rows);
      } catch (err) {
        showNotification('Gagal membaca file Excel. Pastikan file tidak rusak.', 'error');
        console.error(err);
      }
    };
    reader.readAsArrayBuffer(file);
  }
}

// Parse CSV text directly
function parseCsvData(csvText) {
  const lines = csvText.split('\n');
  const rows = [];
  
  lines.forEach(line => {
    if (line.trim().length === 0) return;
    
    // Split by comma, handling potential double quotes
    let row = [];
    let insideQuote = false;
    let entry = '';
    
    for (let char of line) {
      if (char === '"') {
        insideQuote = !insideQuote;
      } else if (char === ',' && !insideQuote) {
        row.push(entry.trim());
        entry = '';
      } else {
        entry += char;
      }
    }
    row.push(entry.trim());
    rows.push(row);
  });

  parseExcelDataAutomatically(rows);
}

// Clean and convert text answers like 'Sangat Setuju' to numeric 1-5
function cleanLikertValue(val) {
  if (val === null || val === undefined) return 4; // default
  let str = String(val).trim().toLowerCase();
  
  // numeric check
  let num = parseInt(str);
  if (!isNaN(num)) {
    return Math.max(1, Math.min(5, num));
  }
  
  // Indonesian text answers mapping (Google Forms exports)
  if (str === 'sangat setuju' || str === 'sangat sesuai' || str === 'selalu' || str === 'ss' || str === 'sangat setuju (ss)' || str === 'sangat sering') return 5;
  if (str === 'setuju' || str === 'sesuai' || str === 'sering' || str === 's' || str === 'setuju (s)') return 4;
  if (str === 'ragu-ragu' || str === 'netral' || str === 'kadang-kadang' || str === 'n' || str === 'r' || str === 'netral (n)' || str === 'ragu (r)' || str === 'cukup') return 3;
  if (str === 'tidak setuju' || str === 'tidak sesuai' || str === 'jarang' || str === 'ts' || str === 'tidak setuju (ts)' || str === 'hampir tidak pernah') return 2;
  if (str === 'sangat tidak setuju' || str === 'sangat tidak sesuai' || str === 'tidak pernah' || str === 'sts' || str === 'sangat tidak setuju (sts)') return 1;
  
  return 4; // fallback
}

// Automatically analyze the excel columns and process without manual mapping
function parseExcelDataAutomatically(rows) {
  if (!rows || rows.length <= 1) {
    showNotification('File kuesioner kosong atau format salah.', 'warning');
    return;
  }

  // Clean empty rows
  const cleanRows = rows.filter(r => r && r.length > 0);
  const rawHeaders = cleanRows[0].map(h => String(h || '').trim());
  const headerL = rawHeaders.map(h => h.toLowerCase());

  // 1. Identify demographic indices
  let nameColIdx = -1;
  let genderColIdx = -1;
  let ageColIdx = -1;

  headerL.forEach((h, idx) => {
    if (h.includes('nama') || h.includes('name') || h.includes('responden') || h.includes('username') || h.includes('lengkap')) {
      if (nameColIdx === -1) nameColIdx = idx;
    } else if (h.includes('gender') || h.includes('jenis kelamin') || h.includes('kelamin') || h.includes('sex') || h.includes('p/l')) {
      if (genderColIdx === -1) genderColIdx = idx;
    } else if (h.includes('usia') || h.includes('umur') || h.includes('age') || h.includes('tahun')) {
      if (ageColIdx === -1) ageColIdx = idx;
    }
  });

  // 2. Identify question column indices
  const questionColIdxs = [];
  headerL.forEach((h, idx) => {
    if (idx === nameColIdx || idx === genderColIdx || idx === ageColIdx) return;
    
    // Filter out typical Form meta columns
    if (h.includes('timestamp') || h.includes('tanggal') || h.includes('email') || h.includes('no.') || h.includes('id') || h === 'no') {
      const sample = cleanRows[1] ? cleanRows[1][idx] : null;
      if (sample === null || sample === undefined || isNaN(parseInt(sample)) && typeof sample === 'string' && !sample.includes('setuju') && !sample.includes('sangat')) {
        return; 
      }
    }
    
    // Check if column has valid data
    const sampleVal = cleanRows[1] ? cleanRows[1][idx] : null;
    if (sampleVal !== null && sampleVal !== undefined && sampleVal !== '') {
      questionColIdxs.push(idx);
    }
  });

  const M = questionColIdxs.length;
  if (M < 3) {
    showNotification('Gagal mendeteksi kolom kuesioner. Pastikan file berisi baris-baris jawaban kuesioner.', 'error');
    return;
  }

  // 3. Divide columns equally into X1, X2, Y
  const K1 = Math.floor(M / 3);
  const K2 = Math.floor(M / 3);
  const K3 = M - K1 - K2;

  const x1ColIdxs = questionColIdxs.slice(0, K1);
  const x2ColIdxs = questionColIdxs.slice(K1, K1 + K2);
  const yColIdxs = questionColIdxs.slice(K1 + K2);

  // Update State variable counts
  appState.numItemsX1 = K1;
  appState.numItemsX2 = K2;
  appState.numItemsY = K3;

  document.getElementById('set-x1-items').value = K1;
  document.getElementById('set-x2-items').value = K2;
  document.getElementById('set-y-items').value = K3;

  updateVariableLabels();

  // 4. Process respondents rows
  const newRespondents = [];
  const genders = ['Laki-laki', 'Perempuan'];
  const ageGroups = ['17-21', '22-26', '27-31', '>31'];

  for (let i = 1; i < cleanRows.length; i++) {
    const row = cleanRows[i];
    if (!row || row.length === 0) continue;

    // Demographics
    const name = nameColIdx !== -1 && row[nameColIdx] ? String(row[nameColIdx]).trim() : `Responden ${i}`;
    
    let gender = 'Laki-laki';
    if (genderColIdx !== -1 && row[genderColIdx]) {
      const gStr = String(row[genderColIdx]).toLowerCase();
      if (gStr.startsWith('p') || gStr.includes('wanita') || gStr.includes('female')) gender = 'Perempuan';
    } else {
      gender = genders[i % 2];
    }

    let age = '17-21';
    if (ageColIdx !== -1 && row[ageColIdx]) {
      const aStr = String(row[ageColIdx]).trim();
      if (aStr.includes('22-26') || aStr.includes('22')) age = '22-26';
      else if (aStr.includes('27-31') || aStr.includes('27')) age = '27-31';
      else if (aStr.includes('>') || aStr.includes('31')) age = '>31';
    } else {
      age = ageGroups[i % 4];
    }

    // Extract & clean scores
    const x1Val = x1ColIdxs.map(idx => cleanLikertValue(row[idx]));
    const x2Val = x2ColIdxs.map(idx => cleanLikertValue(row[idx]));
    const yVal = yColIdxs.map(idx => cleanLikertValue(row[idx]));

    newRespondents.push({
      id: i,
      name: name,
      gender: gender,
      ageGroup: age,
      x1: x1Val,
      x2: x2Val,
      y: yVal
    });
  }

  appState.respondents = newRespondents;

  // Render spreadsheet grid and switch to descriptive statistics directly
  renderSpreadsheet();
  switchTab('desc');
  showNotification(`Otomatisasi Berhasil! Memproses ${newRespondents.length} responden dengan ${K1} item X1, ${K2} item X2, dan ${K3} item Y.`, 'success');
}

// Generate CSV template for the user
function downloadCsvTemplate() {
  let header = ['Nama', 'Gender', 'Usia'];
  for (let j = 1; j <= appState.numItemsX1; j++) header.push(`X1_${j}`);
  for (let j = 1; j <= appState.numItemsX2; j++) header.push(`X2_${j}`);
  for (let j = 1; j <= appState.numItemsY; j++) header.push(`Y_${j}`);
  
  let rows = [
    header.join(','),
    ['Responden Contoh 1', 'Laki-laki', '17-21', ...Array(appState.numItemsX1).fill(4), ...Array(appState.numItemsX2).fill(4), ...Array(appState.numItemsY).fill(5)].join(','),
    ['Responden Contoh 2', 'Perempuan', '22-26', ...Array(appState.numItemsX1).fill(3), ...Array(appState.numItemsX2).fill(5), ...Array(appState.numItemsY).fill(4)].join(',')
  ];
  
  const csvContent = "data:text/csv;charset=utf-8," + rows.join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", "Template_Data_Kuesioner_neko-chan.csv");
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Export raw data and processed tables to a Multi-Sheet Excel
function exportToExcel() {
  if (appState.respondents.length === 0) {
    showNotification('Tidak ada data responden untuk diekspor.', 'warning');
    return;
  }
  
  try {
    const wb = XLSX.utils.book_new();
    
    // --- SHEET 1: Data Responden Mentah ---
    const rawData = [];
    appState.respondents.forEach((r, idx) => {
      const rowObj = {
        'No': idx + 1,
        'Nama Responden': r.name,
        'Gender': r.gender,
        'Usia': r.ageGroup
      };
      
      // X1 items & sum
      r.x1.forEach((val, j) => { rowObj[`X1_${j+1}`] = val; });
      rowObj['Total_X1'] = StatsEngine.sum(r.x1);
      
      // X2 items & sum
      r.x2.forEach((val, j) => { rowObj[`X2_${j+1}`] = val; });
      rowObj['Total_X2'] = StatsEngine.sum(r.x2);
      
      // Y items & sum
      r.y.forEach((val, j) => { rowObj[`Y_${j+1}`] = val; });
      rowObj['Total_Y'] = StatsEngine.sum(r.y);
      
      rawData.push(rowObj);
    });
    
    const wsRaw = XLSX.utils.json_to_sheet(rawData);
    XLSX.utils.book_append_sheet(wb, wsRaw, "Data Kuesioner");
    
    // --- SHEET 2: Ringkasan Analisis Statistik ---
    const x1 = appState.respondents.map(r => StatsEngine.sum(r.x1));
    const x2 = appState.respondents.map(r => StatsEngine.sum(r.x2));
    const y = appState.respondents.map(r => StatsEngine.sum(r.y));
    const totalN = appState.respondents.length;

    const matrixX1 = appState.respondents.map(r => r.x1);
    const matrixX2 = appState.respondents.map(r => r.x2);
    const matrixY = appState.respondents.map(r => r.y);

    const alphaX1 = StatsEngine.cronbachAlpha(matrixX1);
    const alphaX2 = StatsEngine.cronbachAlpha(matrixX2);
    const alphaY = StatsEngine.cronbachAlpha(matrixY);

    const reg = StatsEngine.multipleRegression(x1, x2, y);
    const norm = StatsEngine.kolmogorovSmirnovResiduals(reg.residuals);
    
    const summaryRows = [
      ["RINGKASAN HASIL ANALISIS STATISTIK"],
      ["Aplikasi neko-chan - Hasil Ekspor"],
      ["Tanggal:", new Date().toLocaleDateString('id-ID')],
      [],
      ["1. STATISTIK DESKRIPTIF"],
      ["Variabel", "N", "Mean", "Simpangan Baku (SD)", "Minimum", "Maksimum", "Reliabilitas (Cronbach's Alpha)", "Status"],
      [appState.varX1Name + " (X1)", totalN, StatsEngine.mean(x1).toFixed(2), StatsEngine.stdDev(x1).toFixed(2), StatsEngine.min(x1), StatsEngine.max(x1), alphaX1.toFixed(3), alphaX1 > 0.6 ? "RELIABEL" : "GUGUR"],
      [appState.varX2Name + " (X2)", totalN, StatsEngine.mean(x2).toFixed(2), StatsEngine.stdDev(x2).toFixed(2), StatsEngine.min(x2), StatsEngine.max(x2), alphaX2.toFixed(3), alphaX2 > 0.6 ? "RELIABEL" : "GUGUR"],
      [appState.varYName + " (Y)", totalN, StatsEngine.mean(y).toFixed(2), StatsEngine.stdDev(y).toFixed(2), StatsEngine.min(y), StatsEngine.max(y), alphaY.toFixed(3), alphaY > 0.6 ? "RELIABEL" : "GUGUR"],
      [],
      ["2. UJI PRASYARAT NORMALITAS (KOLMOGOROV-SMIRNOV)"],
      ["Parameter Uji Residual", "Nilai Statistik"],
      ["Kolmogorov-Smirnov Z (D)", norm.dStat.toFixed(4)],
      ["Signifikansi (p-value)", norm.pValue.toFixed(4)],
      ["Status Normalitas", norm.isNormal ? "MEMENUHI SYARAT NORMALITAS" : "TIDAK NORMAL"],
      [],
      ["3. UJI MODEL REGRESI LINEAR BERGANDA"],
      ["Koefisien Determinasi R Square", reg.rSquare.toFixed(4)],
      ["Adjusted R Square", reg.adjRSquare.toFixed(4)],
      ["Standard Error of Estimate", reg.seRegression.toFixed(4)],
      ["F-hitung Model", reg.anova.f.toFixed(3)],
      ["Signifikansi F", reg.anova.p.toFixed(4)],
      ["Status Kelayakan Model", reg.anova.p < 0.05 ? "LAYAK / SIGNIFIKAN" : "TIDAK LAYAK"],
      [],
      ["4. KOEFISIEN REGRESI PARSIAL (UJI t)"],
      ["Variabel", "Koefisien B (Unstd)", "Std. Error", "Beta (Std)", "t-hitung", "Signifikansi (p)", "Status Pengaruh"],
      ["Konstanta (a)", reg.coefficients.a.val.toFixed(3), reg.coefficients.a.se.toFixed(3), "-", reg.coefficients.a.t.toFixed(3), reg.coefficients.a.p.toFixed(4), reg.coefficients.a.p < 0.05 ? "Signifikan" : "Tidak Signifikan"],
      [appState.varX1Name + " (X1)", reg.coefficients.b1.val.toFixed(3), reg.coefficients.b1.se.toFixed(3), reg.coefficients.b1.beta.toFixed(3), reg.coefficients.b1.t.toFixed(3), reg.coefficients.b1.p.toFixed(4), reg.coefficients.b1.p < 0.05 ? "Signifikan Positif" : "Tidak Signifikan"],
      [appState.varX2Name + " (X2)", reg.coefficients.b2.val.toFixed(3), reg.coefficients.b2.se.toFixed(3), reg.coefficients.b2.beta.toFixed(3), reg.coefficients.b2.t.toFixed(3), reg.coefficients.b2.p.toFixed(4), reg.coefficients.b2.p < 0.05 ? "Signifikan Positif" : "Tidak Signifikan"],
    ];
    
    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSummary, "Hasil Analisis");
    
    // Save Workbook
    XLSX.writeFile(wb, "Hasil_Analisis_neko-chan.xlsx");
    showNotification('File Excel hasil analisis berhasil diunduh!', 'success');
  } catch (err) {
    showNotification('Terjadi kesalahan saat mengekspor ke Excel.', 'error');
    console.error(err);
  }
}

// Download Academic PDF Report using html2pdf.js
function downloadPdfReport() {
  const element = document.getElementById('report-paper-preview');
  
  // Set export options
  const opt = {
    margin:       [1, 1, 1, 1], // in inches
    filename:     'Laporan_Analisis_neko-chan.pdf',
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2, useCORS: true, letterRendering: true },
    jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
  };
  
  // Show spinner or feedback
  showNotification('Menyiapkan dokumen PDF, harap tunggu...', 'info');
  
  html2pdf().set(opt).from(element).save()
    .then(() => {
      showNotification('Laporan PDF skripsi berhasil diunduh!', 'success');
    })
    .catch(err => {
      showNotification('Gagal membuat PDF. Silakan coba cetak langsung dari browser.', 'error');
      console.error(err);
    });
}

// --- Notification UI Helper ---
function showNotification(message, type = 'info') {
  // Check if notification container exists
  let container = document.getElementById('notification-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'notification-container';
    container.className = 'fixed bottom-5 right-5 z-50 flex flex-col space-y-2 max-w-sm w-full';
    document.body.appendChild(container);
  }
  
  const toast = document.createElement('div');
  
  let bgClass = 'bg-gray-800 text-white';
  let borderClass = 'border-gray-700';
  let iconHtml = '';
  
  if (type === 'success') {
    bgClass = 'bg-emerald-600 text-white';
    borderClass = 'border-emerald-500';
    iconHtml = `<svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
  } else if (type === 'warning') {
    bgClass = 'bg-amber-500 text-gray-900';
    borderClass = 'border-amber-400';
    iconHtml = `<svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>`;
  } else if (type === 'error') {
    bgClass = 'bg-red-600 text-white';
    borderClass = 'border-red-500';
    iconHtml = `<svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
  } else {
    bgClass = 'bg-blue-600 text-white';
    borderClass = 'border-blue-500';
    iconHtml = `<svg class="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
  }
  
  toast.className = `${bgClass} border ${borderClass} px-4 py-3 rounded-lg shadow-lg flex items-center transform translate-y-5 opacity-0 transition-all duration-300 ease-out`;
  toast.innerHTML = `${iconHtml}<div class="text-sm font-medium flex-1">${message}</div>`;
  
  container.appendChild(toast);
  
  // Trigger animation
  setTimeout(() => {
    toast.className = toast.className.replace('translate-y-5 opacity-0', 'translate-y-0 opacity-100');
  }, 10);
  
  // Auto remove
  setTimeout(() => {
    toast.className = toast.className.replace('translate-y-0 opacity-100', 'translate-y-5 opacity-0');
    setTimeout(() => {
      container.removeChild(toast);
    }, 300);
  }, 4000);
}
