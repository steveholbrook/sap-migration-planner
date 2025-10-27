/**
 * SNP SAP Migration Planner - Main Application
 * Version 2.0.0 - Enhanced for GitHub Pages
 */

// ==================== GLOBAL APPLICATION STATE ====================
const AppState = {
  currentStep: 1,
  budgetCalculated: false,
  totalBudgetHours: 0,
  phases: [],
  resources: [],
  customRisks: [],
  supportTechnologies: [],
  testSubphases: [],
  projectMetadata: {
    name: '',
    createdAt: null,
    updatedAt: null
  }
};

let autoSaveInterval = null;

// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', function() {
  console.log(`SNP Migration Planner v${APP_VERSION} - Initializing...`);
  initializeApp();
});

function initializeApp() {
  setupEventListeners();
  initializePhases();
  loadAutoSaveState();
  updateUI();
  console.log('Application initialized successfully');
}

// ==================== EVENT LISTENERS ====================
function setupEventListeners() {
  // Step Navigation
  document.getElementById('stepChip1').addEventListener('click', () => switchToStep(1));
  document.getElementById('stepChip2').addEventListener('click', () => switchToStep(2));
  document.getElementById('stepChip3').addEventListener('click', () => switchToStep(3));

  // Step 1 - Budget Calculation
  document.getElementById('calcBtn').addEventListener('click', calculateBudget);
  document.getElementById('goStep2Btn').addEventListener('click', () => switchToStep(2));
  document.getElementById('downloadBtn').addEventListener('click', downloadParameters);
  document.getElementById('uploadBtn').addEventListener('click', () => document.getElementById('uploadFile').click());
  document.getElementById('uploadFile').addEventListener('change', uploadParameters);
  document.getElementById('saveProjectBtn').addEventListener('click', saveProject);
  document.getElementById('loadProjectBtn').addEventListener('click', showLoadProjectModal);

  // Support Technology Multi-Select
  setupSupportTechMultiSelect();

  // Special Instructions Remove Buttons
  document.querySelectorAll('.instruction-remove').forEach(btn => {
    btn.addEventListener('click', removeInstruction);
  });

  // Add Risk Button
  document.getElementById('addRiskBtn').addEventListener('click', addCustomRisk);

  // Step 2 - Phases
  document.getElementById('addPhaseBtn').addEventListener('click', addPhase);
  document.getElementById('genPlanBtn').addEventListener('click', generatePlan);
  document.getElementById('exportTimelineBtn').addEventListener('click', exportTimeline);
  document.getElementById('toStep3Btn').addEventListener('click', () => switchToStep(3));

  // Step 3 - Resources
  document.getElementById('addResourceBtn').addEventListener('click', addResource);
  document.getElementById('exportResourceBtn').addEventListener('click', exportResources);
  document.getElementById('displayHoursToggle').addEventListener('change', regenerateResourceTimeline);

  // Model coefficient change listeners with auto-recalculation
  ['coefBasePerMonth', 'coefPerModule', 'coefPerTb', 'coefRisk', 'coefOverheadPct', 'coefMaturity'].forEach(id => {
    document.getElementById(id).addEventListener('change', () => {
      if (AppState.budgetCalculated) {
        calculateBudget();
      }
    });
  });

  // Form change listeners for auto-save
  document.querySelectorAll('input, select, textarea').forEach(element => {
    element.addEventListener('change', triggerAutoSave);
  });
}

// ==================== SUPPORT TECHNOLOGY MULTI-SELECT ====================
function setupSupportTechMultiSelect() {
  const display = document.getElementById('supportTechDisplay');
  const dropdown = document.getElementById('supportTechDropdown');
  const container = document.getElementById('supportTechContainer');
  
  display.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdown.classList.toggle('hidden');
  });

  document.addEventListener('click', (e) => {
    if (!container.contains(e.target)) {
      dropdown.classList.add('hidden');
    }
  });

  dropdown.querySelectorAll('input[type="checkbox"]').forEach(checkbox => {
    checkbox.addEventListener('change', updateSupportTechDisplay);
  });

  dropdown.addEventListener('click', (e) => {
    e.stopPropagation();
  });
}

function updateSupportTechDisplay() {
  const display = document.getElementById('supportTechDisplay');
  const checkboxes = document.querySelectorAll('#supportTechDropdown input[type="checkbox"]:checked');
  
  AppState.supportTechnologies = Array.from(checkboxes).map(cb => cb.value);
  
  display.innerHTML = '';
  
  if (AppState.supportTechnologies.length === 0) {
    display.innerHTML = '<span class="small">Click to select technologies...</span>';
  } else {
    AppState.supportTechnologies.forEach(tech => {
      const tag = document.createElement('span');
      tag.className = 'multi-select-tag';
      tag.innerHTML = `${tech} <span class="remove" onclick="removeSupportTech('${tech}')">×</span>`;
      display.appendChild(tag);
    });
  }
}

function removeSupportTech(tech) {
  const checkbox = document.querySelector(`#supportTechDropdown input[value="${tech}"]`);
  if (checkbox) {
    checkbox.checked = false;
    updateSupportTechDisplay();
  }
}

// ==================== STEP NAVIGATION ====================
function switchToStep(step) {
  if (step === 2 && !AppState.budgetCalculated) {
    alert('Please calculate the budget first before proceeding to Phase allocation.');
    return;
  }
  
  if (step === 3 && AppState.phases.length === 0) {
    alert('Please generate the phase plan first before proceeding to Resource allocation.');
    return;
  }

  AppState.currentStep = step;
  
  const titles = {
    1: 'Step 1 · Create Budget Hours',
    2: 'Step 2 · Allocate Across Phases', 
    3: 'Step 3 · Allocate Resources'
  };
  document.getElementById('headerTitle').textContent = titles[step];
  
  document.querySelectorAll('.chip').forEach(chip => chip.classList.remove('active'));
  document.getElementById(`stepChip${step}`).classList.add('active');
  
  document.getElementById('panelStep1').classList.toggle('hidden', step !== 1);
  document.getElementById('panelStep2').classList.toggle('hidden', step !== 2);
  document.getElementById('panelStep3').classList.toggle('hidden', step !== 3);
  document.getElementById('modelPanel').classList.toggle('hidden', step !== 1);
  
  document.getElementById('budgetBar').classList.toggle('hidden', step === 1);
  
  if (step === 3) {
    updateAdjustedBudget();
  }
  
  updateUI();
}

// ==================== BUDGET CALCULATION ====================
function calculateBudget() {
  try {
    if (!validateStep1Inputs()) {
      return;
    }

    const startDate = new Date(document.getElementById('startDate').value);
    const endDate = new Date(document.getElementById('endDate').value);
    const moduleCount = parseInt(document.getElementById('moduleCount').value) || 0;
    const dbSizeTb = parseFloat(document.getElementById('dbSizeTb').value) || 0;
    const customObjects = document.querySelector('input[name="customObjects"]:checked')?.value === 'Yes';

    const basePerMonth = parseFloat(document.getElementById('coefBasePerMonth').value) || 200;
    const perModule = parseFloat(document.getElementById('coefPerModule').value) || 20;
    const perTb = parseFloat(document.getElementById('coefPerTb').value) || 10;
    const riskMultiplier = parseFloat(document.getElementById('coefRisk').value) || 1.0;
    const overheadPct = parseFloat(document.getElementById('coefOverheadPct').value) || 15;
    const maturityMultiplier = parseFloat(document.getElementById('coefMaturity').value) || 1.0;

    const timeDiff = endDate.getTime() - startDate.getTime();
    const daysDiff = Math.ceil(timeDiff / (1000 * 3600 * 24));
    const monthsDiff = Math.ceil(daysDiff / 30.44);

    const baseHours = (monthsDiff * basePerMonth) + (moduleCount * perModule) + (dbSizeTb * perTb);
    const techHours = AppState.supportTechnologies.length * 100;
    const adjustedHours = (baseHours + techHours) * riskMultiplier * (1 + overheadPct/100) * maturityMultiplier;
    
    let contingencyHours = 0;
    document.querySelectorAll('.instruction-item:not(.removed)').forEach(item => {
      const days = parseInt(item.dataset.days) || 0;
      contingencyHours += days * 8;
    });
    
    AppState.customRisks.forEach(risk => {
      contingencyHours += risk.days * 8;
    });
    
    const customObjectsBuffer = customObjects ? 80 : 0;
    const totalHours = Math.round(adjustedHours + contingencyHours + customObjectsBuffer);
    
    AppState.totalBudgetHours = totalHours;
    AppState.budgetCalculated = true;
    
    document.getElementById('budgetHours').textContent = totalHours.toLocaleString();
    document.getElementById('budgetHoursTop').textContent = totalHours.toLocaleString();
    document.getElementById('durationInfo').textContent = `(${monthsDiff} months, ${daysDiff} days)`;
    document.getElementById('durationInfoTop').textContent = `${monthsDiff} months project`;
    
    document.getElementById('goStep2Btn').disabled = false;
    
    triggerAutoSave();
    
  } catch (error) {
    console.error('Budget calculation error:', error);
    alert('Error calculating budget. Please check your inputs.');
  }
}

function validateStep1Inputs() {
  const required = [
    'customerName', 'startDate', 'endDate', 'srcApp', 'srcDb', 
    'moduleCount', 'dbSizeTb', 'migrationType', 'coreTech', 'downtimeTech'
  ];
  
  for (const field of required) {
    const element = document.getElementById(field);
    if (!element.value.trim()) {
      alert(`Please fill in the required field: ${field}`);
      element.focus();
      return false;
    }
  }
  
  const startDate = new Date(document.getElementById('startDate').value);
  const endDate = new Date(document.getElementById('endDate').value);
  
  if (endDate <= startDate) {
    alert('End date must be after start date');
    return false;
  }
  
  return true;
}

// ==================== SPECIAL INSTRUCTIONS & RISKS ====================
function removeInstruction(event) {
  const row = event.target.closest('.instruction-item');
  row.classList.add('removed');
  
  if (AppState.budgetCalculated) {
    calculateBudget();
  }
}

function addCustomRisk() {
  const description = prompt('Enter risk/issue description:');
  if (!description) return;
  
  const days = parseInt(prompt('Enter contingency days (1-30):') || '0');
  if (days < 1 || days > 30) {
    alert('Please enter a valid number of days between 1 and 30');
    return;
  }
  
  const risk = { id: Date.now(), description, days };
  AppState.customRisks.push(risk);
  
  const tbody = document.querySelector('#riskTable tbody');
  const row = document.createElement('tr');
  row.innerHTML = `
    <td class="center">${AppState.customRisks.length}</td>
    <td>${description}</td>
    <td class="center"><span class="pill">${days} days</span></td>
    <td class="center"><button class="btn small danger" onclick="removeCustomRisk(${risk.id})">Remove</button></td>
  `;
  tbody.appendChild(row);
  
  if (AppState.budgetCalculated) {
    calculateBudget();
  }
}

function removeCustomRisk(id) {
  AppState.customRisks = AppState.customRisks.filter(risk => risk.id !== id);
  
  const tbody = document.querySelector('#riskTable tbody');
  tbody.innerHTML = '';
  AppState.customRisks.forEach((risk, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="center">${index + 1}</td>
      <td>${risk.description}</td>
      <td class="center"><span class="pill">${risk.days} days</span></td>
      <td class="center"><button class="btn small danger" onclick="removeCustomRisk(${risk.id})">Remove</button></td>
    `;
    tbody.appendChild(row);
  });
  
  if (AppState.budgetCalculated) {
    calculateBudget();
  }
}

// ==================== PHASE MANAGEMENT ====================
function initializePhases() {
  AppState.phases = JSON.parse(JSON.stringify(DEFAULT_PHASES));
  renderPhaseTable();
}

function renderPhaseTable() {
  const tbody = document.querySelector('#phaseTable tbody');
  tbody.innerHTML = '';
  
  AppState.phases.forEach((phase, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="center">${index + 1}</td>
      <td class="center">
        <input type="checkbox" ${phase.included !== false ? 'checked' : ''} 
               onchange="togglePhase(${index})">
      </td>
      <td>
        <input type="text" value="${phase.name}" onchange="updatePhaseName(${index}, this.value)">
      </td>
      <td class="center">
        <input type="number" min="0" max="100" step="1" value="${phase.percentage}" 
               onchange="updatePhasePercentage(${index}, this.value)" style="width:80px;text-align:center;">
      </td>
      <td class="center">
        <button class="btn small danger" onclick="removePhase(${index})">Remove</button>
      </td>
    `;
    tbody.appendChild(row);
  });
  
  updatePhaseSum();
}

function togglePhase(index) {
  AppState.phases[index].included = event.target.checked;
  updatePhaseSum();
}

function updatePhaseName(index, name) {
  AppState.phases[index].name = name;
}

function updatePhasePercentage(index, percentage) {
  AppState.phases[index].percentage = parseInt(percentage) || 0;
  updatePhaseSum();
}

function updatePhaseSum() {
  const sum = AppState.phases
    .filter(phase => phase.included !== false)
    .reduce((total, phase) => total + phase.percentage, 0);
  
  document.getElementById('phasePctSum').textContent = sum;
  
  const statusElement = document.getElementById('phaseSumStatus');
  const genPlanBtn = document.getElementById('genPlanBtn');
  const toStep3Btn = document.getElementById('toStep3Btn');
  
  if (sum === 100) {
    statusElement.innerHTML = '<span class="success">✓ Perfect</span>';
    genPlanBtn.disabled = false;
  } else if (sum < 100) {
    statusElement.innerHTML = '<span class="warning">⚠ Under 100%</span>';
    genPlanBtn.disabled = true;
    toStep3Btn.disabled = true;
  } else {
    statusElement.innerHTML = '<span class="error">✗ Over 100%</span>';
    genPlanBtn.disabled = true;
    toStep3Btn.disabled = true;
  }
}

function addPhase() {
  const phase = {
    name: 'New Phase',
    percentage: 0,
    included: true
  };
  AppState.phases.push(phase);
  renderPhaseTable();
}

function removePhase(index) {
  if (confirm('Are you sure you want to remove this phase?')) {
    AppState.phases.splice(index, 1);
    renderPhaseTable();
  }
}

function generatePlan() {
  if (!AppState.budgetCalculated) {
    alert('Please calculate budget first');
    return;
  }
  
  const activePhases = AppState.phases.filter(phase => phase.included !== false);
  const totalHours = AppState.totalBudgetHours;
  
  const phaseData = activePhases.map(phase => {
    const hours = Math.round((phase.percentage / 100) * totalHours);
    const weeks = Math.max(1, Math.ceil(hours / 40));
    return { ...phase, hours, weeks };
  });
  
  generateEnhancedPhasePreview(phaseData);
  generateTimeline(phaseData);
  
  document.getElementById('toStep3Btn').disabled = false;
}

function generateEnhancedPhasePreview(phaseData) {
  const preview = document.getElementById('phasePreview');
  
  let html = `
    <table class="table">
      <thead>
        <tr>
          <th>Phase / Sub-phase</th>
          <th style="text-align:center;">Percentage</th>
          <th style="text-align:center;">Hours</th>
          <th style="text-align:center;">Weeks</th>
          <th style="text-align:center;">Actions</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  phaseData.forEach((phase, index) => {
    const isTestPhase = phase.name.toLowerCase().includes('test');
    
    html += `
      <tr>
        <td><strong>${phase.name}</strong></td>
        <td style="text-align:center;">${phase.percentage}%</td>
        <td style="text-align:center;">${phase.hours.toLocaleString()}</td>
        <td style="text-align:center;">${phase.weeks}</td>
        <td style="text-align:center;">
          ${isTestPhase ? `
            <div class="subphase-controls">
              <button class="btn small" onclick="addTestMigration()">+ Test Migration</button>
              <button class="btn small" onclick="addGoLiveSimulation()">+ Go Live Sim</button>
            </div>
          ` : '—'}
        </td>
      </tr>
    `;
    
    if (isTestPhase && AppState.testSubphases.length > 0) {
      const totalSubphases = AppState.testSubphases.length;
      const subphaseHours = Math.floor(phase.hours / (totalSubphases + 1));
      
      AppState.testSubphases.forEach((subphase, subIndex) => {
        html += `
          <tr class="subphase-row">
            <td>├ ${subphase.name}</td>
            <td style="text-align:center;">—</td>
            <td style="text-align:center;">${subphaseHours.toLocaleString()}</td>
            <td style="text-align:center;">${Math.max(1, Math.ceil(subphaseHours / 40))}</td>
            <td style="text-align:center;">
              <button class="btn small danger" onclick="removeSubphase(${subIndex})">Remove</button>
            </td>
          </tr>
        `;
      });
    }
  });
  
  html += '</tbody></table>';
  preview.innerHTML = html;
}

function addTestMigration() {
  const tmCount = AppState.testSubphases.filter(s => s.type === 'TM').length + 1;
  const subphase = {
    id: Date.now(),
    name: `Test Migration ${tmCount}`,
    type: 'TM',
    sequence: tmCount
  };
  AppState.testSubphases.push(subphase);
  regeneratePhasePreview();
}

function addGoLiveSimulation() {
  const glsCount = AppState.testSubphases.filter(s => s.type === 'GLS').length + 1;
  const subphase = {
    id: Date.now(),
    name: `Go Live Simulation ${glsCount}`,
    type: 'GLS',
    sequence: glsCount
  };
  AppState.testSubphases.push(subphase);
  regeneratePhasePreview();
}

function removeSubphase(subIndex) {
  AppState.testSubphases.splice(subIndex, 1);
  
  let tmCount = 1, glsCount = 1;
  AppState.testSubphases.forEach(subphase => {
    if (subphase.type === 'TM') {
      subphase.name = `Test Migration ${tmCount}`;
      subphase.sequence = tmCount++;
    } else if (subphase.type === 'GLS') {
      subphase.name = `Go Live Simulation ${glsCount}`;
      subphase.sequence = glsCount++;
    }
  });
  
  regeneratePhasePreview();
}

function regeneratePhasePreview() {
  const activePhases = AppState.phases.filter(phase => phase.included !== false);
  const phaseData = activePhases.map(phase => {
    const hours = Math.round((phase.percentage / 100) * AppState.totalBudgetHours);
    const weeks = Math.max(1, Math.ceil(hours / 40));
    return { ...phase, hours, weeks };
  });
  
  generateEnhancedPhasePreview(phaseData);
  generateTimeline(phaseData);
}

// ==================== TIMELINE GENERATION ====================
function generateTimeline(phaseData) {
  const container = document.getElementById('timelineContainer');
  const startDate = new Date(document.getElementById('startDate').value);
  
  const totalWeeks = phaseData.reduce((sum, phase) => sum + phase.weeks, 0);
  
  const months = [];
  let currentDate = new Date(startDate);
  let weekCounter = 1;
  
  for (let w = 0; w < totalWeeks; w++) {
    const monthKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}`;
    const monthName = currentDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    
    if (!months.find(m => m.key === monthKey)) {
      months.push({ key: monthKey, name: monthName, weeks: [] });
    }
    
    const month = months.find(m => m.key === monthKey);
    month.weeks.push({ number: weekCounter, date: new Date(currentDate) });
    
    currentDate.setDate(currentDate.getDate() + 7);
    weekCounter++;
  }
  
  let html = `<table class="timeline-table"><thead><tr><th class="phase-label">Phase/Sub-phase</th>`;
  
  months.forEach((month, monthIndex) => {
    html += `<th colspan="${month.weeks.length}" class="month-header">M${monthIndex + 1} - ${month.name}</th>`;
  });
  
  html += '</tr><tr><th class="phase-label">Week</th>';
  
  months.forEach(month => {
    month.weeks.forEach(week => {
      html += `<th>W${week.number}</th>`;
    });
  });
  
  html += '</tr></thead><tbody>';
  
  let currentWeek = 1;
  phaseData.forEach((phase, phaseIndex) => {
    const isTestPhase = phase.name.toLowerCase().includes('test');
    
    html += '<tr>';
    html += `<td class="phase-label">${phase.name}</td>`;
    
    for (let w = 1; w <= totalWeeks; w++) {
      if (w >= currentWeek && w < currentWeek + phase.weeks) {
        html += `<td><div class="timeline-block phase-color-${phaseIndex % 8}" title="${phase.name}: ${phase.hours} hours"></div></td>`;
      } else {
        html += '<td></td>';
      }
    }
    html += '</tr>';
    
    if (isTestPhase && AppState.testSubphases.length > 0) {
      const weeksPerSubphase = Math.max(1, Math.ceil(phase.weeks / (AppState.testSubphases.length + 1)));
      let subWeekStart = currentWeek;
      
      AppState.testSubphases.forEach(subphase => {
        html += '<tr>';
        html += `<td class="subphase-label">├ ${subphase.name}</td>`;
        
        for (let w = 1; w <= totalWeeks; w++) {
          if (w >= subWeekStart && w < subWeekStart + weeksPerSubphase) {
            const hoursPerSubphase = Math.round(phase.hours / (AppState.testSubphases.length + 1));
            html += `<td><div class="timeline-block phase-color-${phaseIndex % 8}" title="${subphase.name}: ${hoursPerSubphase} hours" style="opacity: 0.7;"></div></td>`;
          } else {
            html += '<td></td>';
          }
        }
        html += '</tr>';
        subWeekStart += weeksPerSubphase;
      });
    }
    
    currentWeek += phase.weeks;
  });
  
  html += '</tbody></table>';
  container.innerHTML = html;
  container.classList.remove('hidden');
}

// ==================== RESOURCE MANAGEMENT ====================
function addResource() {
  const resource = {
    id: Date.now(),
    type: 'Project Manager',
    weighting: 'Full-Time',
    startMonth: 'M1',
    distribution: 'Even'
  };
  
  AppState.resources.push(resource);
  renderResourceTable();
}

function renderResourceTable() {
  const tbody = document.querySelector('#resTable tbody');
  tbody.innerHTML = '';
  
  AppState.resources.forEach((resource, index) => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td class="center">${index + 1}</td>
      <td>
        <select onchange="updateResourceType(${resource.id}, this.value)">
          ${RESOURCE_TYPES.map(type => 
            `<option value="${type}" ${resource.type === type ? 'selected' : ''}>${type}</option>`
          ).join('')}
        </select>
      </td>
      <td>
        <select onchange="updateResourceWeighting(${resource.id}, this.value)">
          ${Object.keys(RESOURCE_WEIGHTINGS).map(weighting =>
            `<option value="${weighting}" ${resource.weighting === weighting ? 'selected' : ''}>${weighting} (${RESOURCE_WEIGHTINGS[weighting]}h/m)</option>`
          ).join('')}
        </select>
      </td>
      <td>
        <select onchange="updateResourceStartMonth(${resource.id}, this.value)">
          ${generateMonthOptions(resource.startMonth)}
        </select>
      </td>
      <td>
        <select onchange="updateResourceDistribution(${resource.id}, this.value)">
          ${DISTRIBUTION_PATTERNS.map(pattern =>
            `<option value="${pattern}" ${resource.distribution === pattern ? 'selected' : ''}>${pattern}</option>`
          ).join('')}
        </select>
      </td>
      <td class="center">
        <button class="btn small danger" onclick="removeResource(${resource.id})">Remove</button>
      </td>
    `;
    tbody.appendChild(row);
  });
  
  generateResourcePreview();
}

function generateMonthOptions(selectedMonth) {
  let options = '';
  for (let i = 1; i <= 12; i++) {
    const monthValue = `M${i}`;
    options += `<option value="${monthValue}" ${selectedMonth === monthValue ? 'selected' : ''}>${monthValue}</option>`;
  }
  return options;
}

function updateResourceType(id, type) {
  const resource = AppState.resources.find(r => r.id === id);
  if (resource) resource.type = type;
  generateResourcePreview();
}

function updateResourceWeighting(id, weighting) {
  const resource = AppState.resources.find(r => r.id === id);
  if (resource) resource.weighting = weighting;
  generateResourcePreview();
}

function updateResourceStartMonth(id, startMonth) {
  const resource = AppState.resources.find(r => r.id === id);
  if (resource) resource.startMonth = startMonth;
  generateResourcePreview();
}

function updateResourceDistribution(id, distribution) {
  const resource = AppState.resources.find(r => r.id === id);
  if (resource) resource.distribution = distribution;
  generateResourcePreview();
}

function removeResource(id) {
  if (confirm('Are you sure you want to remove this resource?')) {
    AppState.resources = AppState.resources.filter(r => r.id !== id);
    renderResourceTable();
  }
}

function generateResourcePreview() {
  const preview = document.getElementById('resourcePreview');
  const timeline = document.getElementById('resourceTimeline');
  
  if (AppState.resources.length === 0) {
    preview.innerHTML = 'No resources added yet. Add resources above to see allocation details.';
    timeline.classList.add('hidden');
    updateAdjustedBudget();
    return;
  }
  
  const startDate = new Date(document.getElementById('startDate').value);
  const endDate = new Date(document.getElementById('endDate').value);
  const monthsDiff = Math.ceil((endDate - startDate) / (1000 * 3600 * 24 * 30.44));
  
  let totalResourceHours = 0;
  const resourceData = AppState.resources.map(resource => {
    const monthlyHours = RESOURCE_WEIGHTINGS[resource.weighting] || 160;
    const totalHours = monthlyHours * monthsDiff;
    totalResourceHours += totalHours;
    return { ...resource, monthlyHours, totalHours };
  });
  
  let html = `
    <table class="table">
      <thead>
        <tr>
          <th>Resource Type</th>
          <th>Weighting</th>
          <th>Monthly Hours</th>
          <th>Total Hours</th>
          <th>Distribution</th>
        </tr>
      </thead>
      <tbody>
  `;
  
  resourceData.forEach(resource => {
    html += `
      <tr>
        <td>${resource.type}</td>
        <td>${resource.weighting}</td>
        <td>${resource.monthlyHours}</td>
        <td>${resource.totalHours.toLocaleString()}</td>
        <td>${resource.distribution}</td>
      </tr>
    `;
  });
  
  html += `
      </tbody>
    </table>
    <div style="margin-top:10px; font-weight:bold;">
      Total Resource Hours: ${totalResourceHours.toLocaleString()} hours
    </div>
  `;
  
  preview.innerHTML = html;
  generateResourceTimeline(resourceData);
  updateAdjustedBudget();
}

function generateResourceTimeline(resourceData) {
  const container = document.getElementById('resourceTimeline');
  const startDate = new Date(document.getElementById('startDate').value);
  const endDate = new Date(document.getElementById('endDate').value);
  const displayHours = document.getElementById('displayHoursToggle').checked;
  
  const totalWeeks = Math.ceil((endDate - startDate) / (1000 * 3600 * 24 * 7));
  
  const months = [];
  let currentDate = new Date(startDate);
  let weekCounter = 1;
  
  for (let w = 0; w < totalWeeks; w++) {
    const monthKey = `${currentDate.getFullYear()}-${currentDate.getMonth()}`;
    const monthName = currentDate.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    
    if (!months.find(m => m.key === monthKey)) {
      months.push({ key: monthKey, name: monthName, weeks: [] });
    }
    
    const month = months.find(m => m.key === monthKey);
    month.weeks.push({ number: weekCounter, date: new Date(currentDate) });
    
    currentDate.setDate(currentDate.getDate() + 7);
    weekCounter++;
  }
  
  let html = `<table class="timeline-table"><thead><tr><th class="phase-label">Resource</th>`;
  
  months.forEach((month, monthIndex) => {
    html += `<th colspan="${month.weeks.length}" class="month-header">M${monthIndex + 1} - ${month.name}</th>`;
  });
  
  html += '</tr><tr><th class="phase-label">Week</th>';
  
  months.forEach(month => {
    month.weeks.forEach(week => {
      html += `<th>W${week.number}</th>`;
    });
  });
  
  html += '</tr></thead><tbody>';
  
  resourceData.forEach((resource, index) => {
    html += '<tr>';
    html += `<td class="phase-label">${resource.type}<br><small>${resource.weighting} - ${resource.startMonth}</small></td>`;
    
    const startMonthNum = parseInt(resource.startMonth.replace('M', ''));
    const weeksPerMonth = 4.33;
    const startWeek = Math.ceil((startMonthNum - 1) * weeksPerMonth) + 1;
    
    for (let w = 1; w <= totalWeeks; w++) {
      if (w >= startWeek) {
        const weeksActive = w - startWeek + 1;
        const totalActiveWeeks = totalWeeks - startWeek + 1;
        const intensity = getResourceIntensity(resource.distribution, weeksActive, totalActiveWeeks);
        
        if (intensity > 0) {
          const opacity = 0.3 + (intensity * 0.7);
          let weeklyHours = '';
          if (displayHours) {
            const baseWeeklyHours = resource.monthlyHours / 4.33;
            const actualHours = Math.round(baseWeeklyHours * intensity);
            weeklyHours = actualHours;
          }
          
          html += `<td><div class="timeline-block phase-color-${index % 8}" 
                   style="opacity: ${opacity};${displayHours ? 'font-size:10px;color:#fff;font-weight:bold;display:flex;align-items:center;justify-content:center;' : ''}" 
                   title="${resource.type}: ${resource.weighting} - ${resource.distribution}">${weeklyHours}</div></td>`;
        } else {
          html += '<td></td>';
        }
      } else {
        html += '<td></td>';
      }
    }
    html += '</tr>';
  });
  
  html += '</tbody></table>';
  container.innerHTML = html;
  container.classList.remove('hidden');
}

function regenerateResourceTimeline() {
  generateResourcePreview();
}

function getResourceIntensity(distribution, week, totalWeeks) {
  const progress = week / totalWeeks;
  
  switch (distribution) {
    case 'Even': return 1.0;
    case 'Front Load': return Math.max(0, 1.5 - progress * 1.5);
    case 'Back Load': return Math.min(1.0, progress * 1.5);
    case 'Decline': return Math.max(0.2, 1.0 - progress * 0.8);
    case 'Increase': return Math.min(1.0, 0.2 + progress * 0.8);
    default: return 1.0;
  }
}

function updateAdjustedBudget() {
  const startDate = new Date(document.getElementById('startDate').value);
  const endDate = new Date(document.getElementById('endDate').value);
  const monthsDiff = Math.ceil((endDate - startDate) / (1000 * 3600 * 24 * 30.44));
  
  let totalResourceHours = 0;
  AppState.resources.forEach(resource => {
    const monthlyHours = RESOURCE_WEIGHTINGS[resource.weighting] || 160;
    totalResourceHours += monthlyHours * monthsDiff;
  });
  
  const adjustedBudget = Math.max(0, AppState.totalBudgetHours - totalResourceHours);
  
  document.getElementById('adjustedBudget').textContent = adjustedBudget.toLocaleString();
  document.getElementById('allocationInfo').textContent = 
    `(${AppState.totalBudgetHours.toLocaleString()} - ${totalResourceHours.toLocaleString()} allocated)`;
}

// ==================== FILE OPERATIONS ====================
function downloadParameters() {
  const customerName = document.getElementById('customerName').value.replace(/[^a-zA-Z0-9]/g, '_');
  const params = {
    customer: document.getElementById('customerName').value,
    startDate: document.getElementById('startDate').value,
    endDate: document.getElementById('endDate').value,
    srcApp: document.getElementById('srcApp').value,
    srcDb: document.getElementById('srcDb').value,
    modules: document.getElementById('moduleCount').value,
    database: document.getElementById('dbSizeTb').value,
    migrationType: document.getElementById('migrationType').value,
    coreTech: document.getElementById('coreTech').value,
    supportTechnologies: AppState.supportTechnologies,
    customRisks: AppState.customRisks,
    testSubphases: AppState.testSubphases,
    totalHours: AppState.totalBudgetHours,
    coefficients: {
      basePerMonth: document.getElementById('coefBasePerMonth').value,
      perModule: document.getElementById('coefPerModule').value,
      perTb: document.getElementById('coefPerTb').value,
      risk: document.getElementById('coefRisk').value,
      overhead: document.getElementById('coefOverheadPct').value,
      maturity: document.getElementById('coefMaturity').value
    }
  };
  
  const json = JSON.stringify(params, null, 2);
  const filename = `${customerName}_parameters.json`;
  downloadFile(json, filename, 'application/json');
}

function uploadParameters(event) {
  const file = event.target.files[0];
  if (!file) return;
  
  const reader = new FileReader();
  reader.onload = function(e) {
    try {
      const data = JSON.parse(e.target.result);
      
      if (data.customer) document.getElementById('customerName').value = data.customer;
      if (data.startDate) document.getElementById('startDate').value = data.startDate;
      if (data.endDate) document.getElementById('endDate').value = data.endDate;
      if (data.srcApp) document.getElementById('srcApp').value = data.srcApp;
      if (data.srcDb) document.getElementById('srcDb').value = data.srcDb;
      if (data.modules) document.getElementById('moduleCount').value = data.modules;
      if (data.database) document.getElementById('dbSizeTb').value = data.database;
      if (data.migrationType) document.getElementById('migrationType').value = data.migrationType;
      if (data.coreTech) document.getElementById('coreTech').value = data.coreTech;
      
      if (data.supportTechnologies) {
        AppState.supportTechnologies = data.supportTechnologies;
        data.supportTechnologies.forEach(tech => {
          const checkbox = document.querySelector(`#supportTechDropdown input[value="${tech}"]`);
          if (checkbox) checkbox.checked = true;
        });
        updateSupportTechDisplay();
      }
      
      if (data.customRisks) {
        AppState.customRisks = data.customRisks;
        const tbody = document.querySelector('#riskTable tbody');
        tbody.innerHTML = '';
        data.customRisks.forEach((risk, index) => {
          const row = document.createElement('tr');
          row.innerHTML = `
            <td class="center">${index + 1}</td>
            <td>${risk.description}</td>
            <td class="center"><span class="pill">${risk.days} days</span></td>
            <td class="center"><button class="btn small danger" onclick="removeCustomRisk(${risk.id})">Remove</button></td>
          `;
          tbody.appendChild(row);
        });
      }
      
      if (data.coefficients) {
        if (data.coefficients.basePerMonth) document.getElementById('coefBasePerMonth').value = data.coefficients.basePerMonth;
        if (data.coefficients.perModule) document.getElementById('coefPerModule').value = data.coefficients.perModule;
        if (data.coefficients.perTb) document.getElementById('coefPerTb').value = data.coefficients.perTb;
        if (data.coefficients.risk) document.getElementById('coefRisk').value = data.coefficients.risk;
        if (data.coefficients.overhead) document.getElementById('coefOverheadPct').value = data.coefficients.overhead;
        if (data.coefficients.maturity) document.getElementById('coefMaturity').value = data.coefficients.maturity;
      }
      
      alert('Parameters uploaded successfully!');
      calculateBudget();
    } catch (error) {
      console.error('Upload error:', error);
      alert('Error uploading parameters. Please check the file format.');
    }
  };
  reader.readAsText(file);
  event.target.value = '';
}

function exportTimeline() {
  const customerName = document.getElementById('customerName').value.replace(/[^a-zA-Z0-9]/g, '_');
  const activePhases = AppState.phases.filter(phase => phase.included !== false);
  const startDate = new Date(document.getElementById('startDate').value);
  
  const phaseData = activePhases.map(phase => {
    const hours = Math.round((phase.percentage / 100) * AppState.totalBudgetHours);
    const weeks = Math.max(1, Math.ceil(hours / 40));
    return { ...phase, hours, weeks };
  });
  
  const totalWeeks = phaseData.reduce((sum, phase) => sum + phase.weeks, 0);
  
  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head>
      <meta charset="utf-8">
      <style>
        table { border-collapse: collapse; }
        th, td { border: 1px solid #000; padding: 8px; text-align: center; }
        th { background-color: #e6f2ff; font-weight: bold; }
        .phase-0 { background-color: #4CAF50 !important; }
        .phase-1 { background-color: #2196F3 !important; }
        .phase-2 { background-color: #FF9800 !important; }
        .phase-3 { background-color: #9C27B0 !important; }
        .phase-4 { background-color: #F44336 !important; }
        .phase-5 { background-color: #00BCD4 !important; }
        .phase-6 { background-color: #FFC107 !important; }
        .phase-7 { background-color: #795548 !important; }
      </style>
    </head>
    <body>
      <h2>${document.getElementById('customerName').value} - High Level Plan</h2>
      <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
      <h3>Phase Hours Breakdown</h3>
      <table>
        <tr>
          <th>Phase</th>
          <th>Percentage</th>
          <th>Hours</th>
          <th>Weeks</th>
        </tr>
  `;
  
  phaseData.forEach(phase => {
    html += `
      <tr>
        <td style="text-align:left;">${phase.name}</td>
        <td>${phase.percentage}%</td>
        <td>${phase.hours.toLocaleString()}</td>
        <td>${phase.weeks}</td>
      </tr>
    `;
  });
  
  html += `
      </table>
      <br/><br/>
      <h3>Project Timeline</h3>
      <table>
        <tr>
          <th>Phase</th>
  `;
  
  for (let w = 1; w <= totalWeeks; w++) {
    html += `<th>W${w}</th>`;
  }
  html += '</tr>';
  
  let currentWeek = 1;
  phaseData.forEach((phase, index) => {
    html += `<tr><td style="text-align:left;font-weight:bold;">${phase.name}</td>`;
    
    for (let w = 1; w <= totalWeeks; w++) {
      if (w >= currentWeek && w < currentWeek + phase.weeks) {
        html += `<td class="phase-${index % 8}" style="background-color:${PHASE_COLORS[index % 8]};">&nbsp;</td>`;
      } else {
        html += '<td>&nbsp;</td>';
      }
    }
    html += '</tr>';
    currentWeek += phase.weeks;
  });
  
  html += '</table></body></html>';
  
  const filename = `${customerName}_high_level_plan.xls`;
  downloadFile(html, filename, 'application/vnd.ms-excel');
}

function exportResources() {
  const customerName = document.getElementById('customerName').value.replace(/[^a-zA-Z0-9]/g, '_');
  const startDate = new Date(document.getElementById('startDate').value);
  const endDate = new Date(document.getElementById('endDate').value);
  const monthsDiff = Math.ceil((endDate - startDate) / (1000 * 3600 * 24 * 30.44));
  const totalWeeks = Math.ceil((endDate - startDate) / (1000 * 3600 * 24 * 7));
  
  let totalResourceHours = 0;
  const resourceData = AppState.resources.map(resource => {
    const monthlyHours = RESOURCE_WEIGHTINGS[resource.weighting] || 160;
    const startMonthNum = parseInt((resource.startMonth || 'M1').replace('M', ''));
    const activeMonths = Math.max(0, monthsDiff - (startMonthNum - 1));
    const totalHours = monthlyHours * activeMonths;
    totalResourceHours += totalHours;
    return { ...resource, monthlyHours, totalHours, activeMonths };
  });
  
  let html = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
    <head>
      <meta charset="utf-8">
      <style>
        table { border-collapse: collapse; }
        th, td { border: 1px solid #000; padding: 8px; text-align: center; }
        th { background-color: #e6f2ff; font-weight: bold; }
      </style>
    </head>
    <body>
      <h2>${document.getElementById('customerName').value} - Resource Allocation Plan</h2>
      <p><strong>Generated:</strong> ${new Date().toLocaleString()}</p>
      <p><strong>Total Budget Hours:</strong> ${AppState.totalBudgetHours.toLocaleString()}</p>
      <p><strong>Total Resource Hours:</strong> ${totalResourceHours.toLocaleString()}</p>
      <p><strong>Adjusted Budget Hours:</strong> ${Math.max(0, AppState.totalBudgetHours - totalResourceHours).toLocaleString()}</p>
      
      <h3>Resource Allocation Summary</h3>
      <table>
        <tr>
          <th>Resource Type</th>
          <th>Weighting</th>
          <th>Start Month</th>
          <th>Active Months</th>
          <th>Monthly Hours</th>
          <th>Total Hours</th>
          <th>Distribution</th>
        </tr>
  `;
  
  resourceData.forEach(resource => {
    html += `
      <tr>
        <td style="text-align:left;">${resource.type}</td>
        <td>${resource.weighting}</td>
        <td>${resource.startMonth || 'M1'}</td>
        <td>${resource.activeMonths}</td>
        <td>${resource.monthlyHours}</td>
        <td>${resource.totalHours.toLocaleString()}</td>
        <td>${resource.distribution}</td>
      </tr>
    `;
  });
  
  html += `</table></body></html>`;
  
  const filename = `${customerName}_resource_allocation.xls`;
  downloadFile(html, filename, 'application/vnd.ms-excel');
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ==================== PROJECT SAVE/LOAD ====================
function saveProject() {
  const projectName = prompt('Enter a name for this project:', document.getElementById('customerName').value);
  if (!projectName) return;
  
  const projectData = {
    name: projectName,
    version: APP_VERSION,
    createdAt: new Date().toISOString(),
    state: {
      ...AppState,
      formData: getFormData()
    }
  };
  
  const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
  const existingIndex = projects.findIndex(p => p.name === projectName);
  
  if (existingIndex >= 0) {
    if (!confirm(`Project "${projectName}" already exists. Overwrite?`)) return;
    projects[existingIndex] = projectData;
  } else {
    projects.push(projectData);
  }
  
  localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  alert(`Project "${projectName}" saved successfully!`);
}

function showLoadProjectModal() {
  const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
  
  if (projects.length === 0) {
    alert('No saved projects found.');
    return;
  }
  
  const modal = document.getElementById('loadProjectModal');
  const list = document.getElementById('savedProjectsList');
  
  list.innerHTML = '';
  projects.forEach((project, index) => {
    const div = document.createElement('div');
    div.style.cssText = 'padding:12px; border:1px solid #ddd; margin:8px 0; border-radius:6px; cursor:pointer;';
    div.innerHTML = `
      <strong>${project.name}</strong><br>
      <small>Created: ${new Date(project.createdAt).toLocaleString()}</small><br>
      <button class="btn small" onclick="loadProject(${index}); closeLoadProjectModal();" style="margin-top:8px;">Load</button>
      <button class="btn small danger" onclick="deleteProject(${index});" style="margin-top:8px;">Delete</button>
    `;
    list.appendChild(div);
  });
  
  modal.classList.remove('hidden');
}

function closeLoadProjectModal() {
  document.getElementById('loadProjectModal').classList.add('hidden');
}

function loadProject(index) {
  const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
  const project = projects[index];
  
  if (!project) {
    alert('Project not found.');
    return;
  }
  
  Object.assign(AppState, project.state);
  
  if (project.state.formData) {
    setFormData(project.state.formData);
  }
  
  if (AppState.phases.length > 0) {
    renderPhaseTable();
  }
  
  if (AppState.resources.length > 0) {
    renderResourceTable();
  }
  
  if (AppState.budgetCalculated) {
    document.getElementById('budgetHours').textContent = AppState.totalBudgetHours.toLocaleString();
    document.getElementById('goStep2Btn').disabled = false;
  }
  
  alert(`Project "${project.name}" loaded successfully!`);
}

function deleteProject(index) {
  const projects = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROJECTS) || '[]');
  const project = projects[index];
  
  if (!confirm(`Delete project "${project.name}"?`)) return;
  
  projects.splice(index, 1);
  localStorage.setItem(STORAGE_KEYS.PROJECTS, JSON.stringify(projects));
  showLoadProjectModal();
}

function getFormData() {
  return {
    customerName: document.getElementById('customerName').value,
    customObjects: document.querySelector('input[name="customObjects"]:checked')?.value,
    startDate: document.getElementById('startDate').value,
    endDate: document.getElementById('endDate').value,
    srcApp: document.getElementById('srcApp').value,
    srcDb: document.getElementById('srcDb').value,
    moduleCount: document.getElementById('moduleCount').value,
    dbSizeTb: document.getElementById('dbSizeTb').value,
    migrationType: document.getElementById('migrationType').value,
    coreTech: document.getElementById('coreTech').value,
    downtimeTech: document.getElementById('downtimeTech').value,
    tdRequired: document.getElementById('tdRequired').checked,
    coefficients: {
      basePerMonth: document.getElementById('coefBasePerMonth').value,
      perModule: document.getElementById('coefPerModule').value,
      perTb: document.getElementById('coefPerTb').value,
      risk: document.getElementById('coefRisk').value,
      overhead: document.getElementById('coefOverheadPct').value,
      maturity: document.getElementById('coefMaturity').value
    }
  };
}

function setFormData(data) {
  if (data.customerName) document.getElementById('customerName').value = data.customerName;
  if (data.startDate) document.getElementById('startDate').value = data.startDate;
  if (data.endDate) document.getElementById('endDate').value = data.endDate;
  if (data.srcApp) document.getElementById('srcApp').value = data.srcApp;
  if (data.srcDb) document.getElementById('srcDb').value = data.srcDb;
  if (data.moduleCount) document.getElementById('moduleCount').value = data.moduleCount;
  if (data.dbSizeTb) document.getElementById('dbSizeTb').value = data.dbSizeTb;
  if (data.migrationType) document.getElementById('migrationType').value = data.migrationType;
  if (data.coreTech) document.getElementById('coreTech').value = data.coreTech;
  if (data.downtimeTech) document.getElementById('downtimeTech').value = data.downtimeTech;
  if (data.tdRequired !== undefined) document.getElementById('tdRequired').checked = data.tdRequired;
  
  if (data.customObjects) {
    document.querySelector(`input[name="customObjects"][value="${data.customObjects}"]`).checked = true;
  }
  
  if (data.coefficients) {
    if (data.coefficients.basePerMonth) document.getElementById('coefBasePerMonth').value = data.coefficients.basePerMonth;
    if (data.coefficients.perModule) document.getElementById('coefPerModule').value = data.coefficients.perModule;
    if (data.coefficients.perTb) document.getElementById('coefPerTb').value = data.coefficients.perTb;
    if (data.coefficients.risk) document.getElementById('coefRisk').value = data.coefficients.risk;
    if (data.coefficients.overhead) document.getElementById('coefOverheadPct').value = data.coefficients.overhead;
    if (data.coefficients.maturity) document.getElementById('coefMaturity').value = data.coefficients.maturity;
  }
}

// ==================== AUTO-SAVE FUNCTIONALITY ====================
function loadAutoSaveState() {
  if (!AUTO_SAVE_CONFIG.enabled) return;
  
  const savedState = localStorage.getItem(STORAGE_KEYS.CURRENT_PROJECT);
  if (savedState) {
    try {
      const data = JSON.parse(savedState);
      if (confirm('Found auto-saved work. Would you like to restore it?')) {
        Object.assign(AppState, data.state);
        if (data.formData) setFormData(data.formData);
        if (AppState.phases.length > 0) renderPhaseTable();
        if (AppState.resources.length > 0) renderResourceTable();
      }
    } catch (error) {
      console.error('Error loading auto-save:', error);
    }
  }
  
  startAutoSave();
}

function startAutoSave() {
  if (autoSaveInterval) clearInterval(autoSaveInterval);
  
  autoSaveInterval = setInterval(() => {
    autoSaveProject();
  }, AUTO_SAVE_CONFIG.intervalMs);
}

function triggerAutoSave() {
  if (AUTO_SAVE_CONFIG.enabled) {
    setTimeout(autoSaveProject, 1000);
  }
}

function autoSaveProject() {
  try {
    const projectData = {
      version: APP_VERSION,
      savedAt: new Date().toISOString(),
      state: { ...AppState },
      formData: getFormData()
    };
    
    localStorage.setItem(STORAGE_KEYS.CURRENT_PROJECT, JSON.stringify(projectData));
    localStorage.setItem(STORAGE_KEYS.LAST_SAVE, new Date().toISOString());
    
    if (AUTO_SAVE_CONFIG.showIndicator) {
      showAutoSaveIndicator();
    }
  } catch (error) {
    console.error('Auto-save error:', error);
  }
}

function showAutoSaveIndicator() {
  const indicator = document.getElementById('autoSaveIndicator');
  indicator.classList.remove('hidden');
  
  setTimeout(() => {
    indicator.classList.add('hidden');
  }, AUTO_SAVE_CONFIG.indicatorDurationMs);
}

// ==================== UTILITY FUNCTIONS ====================
function updateUI() {
  // Additional UI updates can be added here
  console.log('UI updated');
}

// Make functions globally accessible for inline event handlers
window.togglePhase = togglePhase;
window.updatePhaseName = updatePhaseName;
window.updatePhasePercentage = updatePhasePercentage;
window.removePhase = removePhase;
window.removeSupportTech = removeSupportTech;
window.removeCustomRisk = removeCustomRisk;
window.addTestMigration = addTestMigration;
window.addGoLiveSimulation = addGoLiveSimulation;
window.removeSubphase = removeSubphase;
window.updateResourceType = updateResourceType;
window.updateResourceWeighting = updateResourceWeighting;
window.updateResourceStartMonth = updateResourceStartMonth;
window.updateResourceDistribution = updateResourceDistribution;
window.removeResource = removeResource;
window.regenerateResourceTimeline = regenerateResourceTimeline;
window.closeLoadProjectModal = closeLoadProjectModal;
window.loadProject = loadProject;
window.deleteProject = deleteProject;

console.log('SNP Migration Planner loaded successfully!');