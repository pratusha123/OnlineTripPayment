// ==========================================================================
// TripVault Application Script
// Features: State Management, LocalStorage Sync, Dynamic Rendering,
//           Gamified Trip Planner, and Data Backup/Restore
// ==========================================================================

// Helper to get latest destinations list
function getLatestDestinations() {
  return [
    { id: 'weekend', name: 'Lonavala / Mahabaleshwar Weekend', costPerPerson: 2000, desc: 'Cozy weekend retreat with scenic views' },
    { id: 'ayodhya', name: 'Ayodhya Ram Mandir Pilgrimage', costPerPerson: 5000, desc: 'Visit the grand Ram Janmabhoomi Temple & Saryu river ghats' },
    { id: 'somanath', name: 'Somanath Temple Pilgrimage', costPerPerson: 6000, desc: 'Visit the majestic Shore Temple & sound-light show' },
    { id: 'dwaraka', name: 'Dwaraka Sacred Dham', costPerPerson: 8000, desc: 'Explore Dwarakadhish Temple & boat ride to Beyt Dwaraka' },
    { id: 'rajasthan', name: 'Rajasthan Royal Heritage', costPerPerson: 9000, desc: 'Explore forts, palaces & camel desert safari' },
    { id: 'kerala', name: 'Kerala Backwaters & Hills', costPerPerson: 10000, desc: 'Houseboats, tea gardens & spice plantations' },
    { id: 'ladakh', name: 'Ladakh Himalayan Adventure', costPerPerson: 14000, desc: 'Monasteries, high mountain passes & blue lakes' }
  ];
}

// Global state
let state = {
  targetMonths: 6,
  monthlyRate: 1000,
  members: [],
  isAdminMode: true,
  destinations: getLatestDestinations()
};

// Seed Data (Used on first load)
const DEFAULT_MEMBERS = [
  {
    id: 'm1',
    name: 'Rajani',
    avatar: 'pink',
    contributions: {}
  },
  {
    id: 'm2',
    name: 'Bhavani',
    avatar: 'gold',
    contributions: {}
  },
  {
    id: 'm3',
    name: 'Sridevi',
    avatar: 'purple',
    contributions: {}
  },
  {
    id: 'm4',
    name: 'Pratusha',
    avatar: 'cyan',
    contributions: {}
  },
  {
    id: 'm5',
    name: 'Prasant',
    avatar: 'emerald',
    contributions: {}
  }
];

// Reference date for generating calendar month names (June 2026)
const START_YEAR = 2026;
const START_MONTH_IDX = 5; // June (0-indexed)

const MONTH_NAMES_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// Helper: Calculate month labels based on timeline
function getTimelineMonths(count) {
  let list = [];
  for (let i = 0; i < count; i++) {
    let mIdx = (START_MONTH_IDX + i) % 12;
    let yOffset = Math.floor((START_MONTH_IDX + i) / 12);
    let year = START_YEAR + yOffset;
    list.push({
      index: i + 1,
      label: `${MONTH_NAMES_SHORT[mIdx]} '${String(year).substr(-2)}`,
      fullName: `${MONTH_NAMES_SHORT[mIdx]} ${year}`
    });
  }
  return list;
}

// LocalStorage Persistence
function loadState() {
  const saved = localStorage.getItem('tripvault_state_fresh');
  if (saved) {
    try {
      state = JSON.parse(saved);
      // Default access level to read-only Member mode on page load for safety
      state.isAdminMode = false;
      // Overwrite with the latest destination list
      state.destinations = getLatestDestinations();
    } catch (e) {
      console.error("Error parsing saved state. Restoring defaults.", e);
      resetToDefault();
    }
  } else {
    resetToDefault();
  }
}

function saveState() {
  localStorage.setItem('tripvault_state_fresh', JSON.stringify(state));
}

function resetToDefault() {
  state.targetMonths = 6;
  state.monthlyRate = 1000;
  state.isAdminMode = false;
  state.members = JSON.parse(JSON.stringify(DEFAULT_MEMBERS));
  state.members.forEach(m => m.contributions = {});
  saveState();
}

// Main Render Loop
function renderApp() {
  const monthsList = getTimelineMonths(state.targetMonths);
  
  calculateAndRenderMetrics(monthsList);
  renderLedger(monthsList);
  renderDestinations();
  populatePaymentModalDropdowns(monthsList);
  
  // Update Access Level buttons
  const adminToggleButtons = document.querySelectorAll('#admin-toggle .toggle-btn');
  adminToggleButtons.forEach(btn => {
    const isBtnAdmin = btn.getAttribute('data-admin') === 'true';
    if (isBtnAdmin === state.isAdminMode) {
      btn.classList.add('active');
    } else {
      btn.classList.remove('active');
    }
  });

  // Dynamically set payment modal submit button text
  const submitBtn = document.getElementById('payment-submit-btn');
  if (submitBtn) {
    submitBtn.textContent = state.isAdminMode ? "Confirm Payment & Send Receipt" : "Record Payment";
  }

  // Toggle Read-Only styling for ledger table
  const ledgerTable = document.querySelector('.ledger-table');
  if (ledgerTable) {
    if (state.isAdminMode) {
      ledgerTable.classList.remove('read-only');
    } else {
      ledgerTable.classList.add('read-only');
    }
  }

  // Disable inputs if not Admin
  const rateInput = document.getElementById('rate-input');
  if (rateInput) {
    rateInput.disabled = !state.isAdminMode;
  }

  const timelineButtons = document.querySelectorAll('#goal-selector .toggle-btn');
  timelineButtons.forEach(btn => {
    btn.disabled = !state.isAdminMode;
  });
  
  // Re-initialize Lucide SVGs
  lucide.createIcons();
}

// Calculate Pool, Targets, Progress
function calculateAndRenderMetrics(monthsList) {
  let totalPool = 0;
  state.members.forEach(member => {
    Object.values(member.contributions).forEach(amount => {
      totalPool += Number(amount);
    });
  });

  const memberCount = state.members.length;
  const targetPerPerson = state.targetMonths * state.monthlyRate;
  const totalTarget = memberCount * targetPerPerson;
  
  // Calculate completion percentage
  const completionPercentage = totalTarget > 0 ? Math.round((totalPool / totalTarget) * 100) : 0;
  
  // Update DOM elements
  document.getElementById('total-pool').textContent = totalPool.toLocaleString('en-IN');
  document.getElementById('target-fraction').textContent = `Target: ₹${totalTarget.toLocaleString('en-IN')}`;
  document.getElementById('goal-percentage').textContent = `${completionPercentage}%`;
  document.getElementById('active-members-count').textContent = `${memberCount} Member${memberCount !== 1 ? 's' : ''}`;
  
  const progressBar = document.getElementById('pool-progress-bar');
  progressBar.style.width = `${Math.min(completionPercentage, 100)}%`;

  // Paid this month metric (current month = index 0 / June 2026, or let's find the first month not fully paid by everyone, or simply the "current" month index, say Month 1)
  // Let's compute how many people have paid for the "latest" month that has payments, or just the first month.
  // For standard user clarity, let's display payment progress for the first month or current month index (let's say Month 1).
  // Better yet, let's calculate based on Month 1 payments, or dynamically show who paid the latest month. Let's show Month 1 stats.
  const currentMonthObj = monthsList[0];
  let paidThisMonthCount = 0;
  state.members.forEach(member => {
    if (member.contributions[1] && member.contributions[1] >= state.monthlyRate) {
      paidThisMonthCount++;
    }
  });

  document.getElementById('paid-this-month').textContent = paidThisMonthCount;
  document.getElementById('total-members-limit').textContent = memberCount;
  document.getElementById('current-month-name').textContent = currentMonthObj.fullName;
}

// Render the Main Ledger Table
function renderLedger(monthsList) {
  const tbody = document.getElementById('ledger-body');
  tbody.innerHTML = '';

  if (state.members.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="text-center" style="padding: 40px; color: var(--text-muted);">
          <i data-lucide="users-round" style="width: 40px; height: 40px; margin-bottom: 12px; color: var(--text-muted); opacity: 0.5;"></i>
          <p>No family members added yet. Click "Add Member" to get started!</p>
        </td>
      </tr>`;
    return;
  }

  state.members.forEach(member => {
    let memberTotal = 0;
    Object.values(member.contributions).forEach(val => memberTotal += Number(val));
    
    const targetPerPerson = state.targetMonths * state.monthlyRate;
    const remaining = Math.max(targetPerPerson - memberTotal, 0);
    const isFullyPaid = remaining === 0;

    const tr = document.createElement('tr');
    
    // Member column
    const memberCell = `
      <td>
        <div class="member-profile-cell">
          <div class="avatar-circle ${member.avatar}">
            ${member.name.charAt(0).toUpperCase()}
          </div>
          <div class="member-info">
            <span class="member-name">${member.name}</span>
            <span class="member-status-text">${isFullyPaid ? 'Fully Saved ✨' : 'Saving...'}</span>
          </div>
        </div>
      </td>
    `;
    
    // Monthly Track bubbles
    let bubblesHtml = '';
    monthsList.forEach(m => {
      const amt = member.contributions[m.index] || 0;
      let statusClass = '';
      let tooltip = `${m.fullName}: Unpaid`;
      
      if (amt >= state.monthlyRate) {
        statusClass = 'paid';
        tooltip = `${m.fullName}: Paid ₹${amt}`;
      } else if (amt > 0) {
        statusClass = 'pending';
        tooltip = `${m.fullName}: Partial ₹${amt}`;
      }
      
      bubblesHtml += `
        <div class="month-bubble ${statusClass}" 
             data-tooltip="${tooltip}" 
             onclick="quickToggleMonth('${member.id}', ${m.index})">
          ${m.index}
        </div>
      `;
    });

    const trackCell = `
      <td class="text-center">
        <div class="months-track">
          ${bubblesHtml}
        </div>
      </td>
    `;
    
    // Financial metrics columns
    const totalCell = `
      <td class="text-right contributed-amount">
        ₹${memberTotal.toLocaleString('en-IN')}
      </td>
    `;
    
    const dueCell = `
      <td class="text-right remaining-due ${isFullyPaid ? 'fully-paid' : ''}">
        ${isFullyPaid ? '₹0' : '₹' + remaining.toLocaleString('en-IN')}
      </td>
    `;
    
    // Actions column
    const actionsCell = `
      <td class="text-center">
        <div class="action-menu">
          <button class="action-btn-circle" title="Record payment for ${member.name}" onclick="openPaymentForMember('${member.id}')">
            <i data-lucide="plus"></i>
          </button>
          <button class="action-btn-circle" style="color: #25d366; border-color: rgba(37, 211, 102, 0.2);" title="Send WhatsApp confirmation to ${member.name}" onclick="shareWhatsApp('${member.id}')">
            <i data-lucide="message-circle"></i>
          </button>
          <button class="action-btn-circle trash-btn" title="Remove ${member.name}" onclick="deleteMember('${member.id}')">
            <i data-lucide="trash-2"></i>
          </button>
        </div>
      </td>
    `;

    tr.innerHTML = memberCell + trackCell + totalCell + dueCell + actionsCell;
    tbody.appendChild(tr);
  });
}

// Render the Indian Destinations Planner
function renderDestinations() {
  const container = document.getElementById('destinations-list');
  container.innerHTML = '';

  let totalPool = 0;
  state.members.forEach(m => {
    Object.values(m.contributions).forEach(val => totalPool += Number(val));
  });

  const memberCount = Math.max(state.members.length, 1);

  state.destinations.forEach(dest => {
    // Total cost for all family members
    const requiredTotalCost = dest.costPerPerson * memberCount;
    const isUnlocked = totalPool >= requiredTotalCost;
    
    // Calculate coverage percent
    const pctCovered = requiredTotalCost > 0 ? Math.round((totalPool / requiredTotalCost) * 100) : 0;
    const progressWidth = Math.min(pctCovered, 100);

    const card = document.createElement('div');
    card.className = `destination-card ${isUnlocked ? 'unlocked-glow' : ''}`;
    
    card.innerHTML = `
      <div class="dest-header">
        <div class="dest-title-group">
          <h3>${dest.name}</h3>
          <span>${dest.desc}</span>
        </div>
        <div class="dest-budget-badge ${isUnlocked ? 'unlocked' : 'locked'}">
          <i data-lucide="${isUnlocked ? 'plane' : 'lock'}"></i>
          ₹${requiredTotalCost.toLocaleString('en-IN')}
        </div>
      </div>
      
      <div class="dest-progress">
        <div class="dest-progress-text">
          <span>${isUnlocked ? 'Unlocked!' : 'Savings Coverage'}</span>
          <span>${pctCovered}%</span>
        </div>
        <div class="dest-progress-bar-container">
          <div class="dest-progress-bar ${isUnlocked ? 'funded' : ''}" style="width: ${progressWidth}%"></div>
        </div>
      </div>
    `;
    
    container.appendChild(card);
  });
}

// Populate Dropdowns for Payment Modal
function populatePaymentModalDropdowns(monthsList) {
  // Member Select
  const memberSelect = document.getElementById('payment-member');
  memberSelect.innerHTML = '<option value="" disabled selected>Choose a member...</option>';
  state.members.forEach(member => {
    const opt = document.createElement('option');
    opt.value = member.id;
    opt.textContent = member.name;
    memberSelect.appendChild(opt);
  });

  // Months radio grid
  const monthsGrid = document.getElementById('payment-months-grid');
  monthsGrid.innerHTML = '';
  monthsList.forEach(m => {
    monthsGrid.innerHTML += `
      <div class="month-selector-item">
        <input type="radio" id="pay-month-${m.index}" name="payment-month-select" value="${m.index}" required>
        <label for="pay-month-${m.index}" class="month-selector-label">
          <span>Month ${m.index}</span>
          <span class="sub">${m.label}</span>
        </label>
      </div>
    `;
  });
}

// Quick toggle payment when month bubble clicked directly in ledger
window.quickToggleMonth = function(memberId, monthIndex) {
  if (!state.isAdminMode) return; // Ignore clicks if in read-only member mode

  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  const currentAmt = member.contributions[monthIndex] || 0;
  if (currentAmt >= state.monthlyRate) {
    // Already paid, toggle back to unpaid
    delete member.contributions[monthIndex];
  } else {
    // Unpaid/partial, toggle to fully paid
    member.contributions[monthIndex] = state.monthlyRate;
  }
  
  saveState();
  renderApp();
};

// Open payment modal with a member already pre-selected
window.openPaymentForMember = function(memberId) {
  const modal = document.getElementById('payment-modal');
  modal.classList.add('active');
  
  const select = document.getElementById('payment-member');
  select.value = memberId;
  
  // Set default amount
  document.getElementById('payment-amount').value = state.monthlyRate;

  // Reset note text field to pre-filled auto-state
  const noteInput = document.getElementById('payment-note');
  if (noteInput) {
    noteInput.value = '';
    noteInput.dataset.autoFilled = 'true';
  }

  // Pre-select first unpaid month
  const member = state.members.find(m => m.id === memberId);
  if (member) {
    for (let i = 1; i <= state.targetMonths; i++) {
      const amt = member.contributions[i] || 0;
      if (amt < state.monthlyRate) {
        const radio = document.getElementById(`pay-month-${i}`);
        if (radio) {
          radio.checked = true;
          break;
        }
      }
    }
  }
  
  updatePaymentModalUpi();
};

// Delete Member
window.deleteMember = function(memberId) {
  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  const confirmed = confirm(`Are you sure you want to remove ${member.name} from the ledger? This will erase their savings history.`);
  if (confirmed) {
    state.members = state.members.filter(m => m.id !== memberId);
    saveState();
    renderApp();
  }
};

// Modal Control Helpers
function setupModalEvents() {
  // Opening modals
  document.getElementById('open-payment-modal-btn').addEventListener('click', () => {
    document.getElementById('payment-modal').classList.add('active');
    document.getElementById('payment-amount').value = state.monthlyRate;

    // Select first member if none selected
    const select = document.getElementById('payment-member');
    if (select.options.length > 1 && !select.value) {
      select.value = state.members[0].id;
    }
    
    // Select first month
    const firstRadio = document.querySelector('input[name="payment-month-select"]');
    if (firstRadio) {
      firstRadio.checked = true;
    }
    
    updatePaymentModalUpi();
  });

  document.getElementById('open-member-modal-btn').addEventListener('click', () => {
    document.getElementById('member-modal').classList.add('active');
  });

  // Listeners to update UPI URL dynamically
  document.getElementById('payment-member').addEventListener('change', updatePaymentModalUpi);
  document.getElementById('payment-amount').addEventListener('input', updatePaymentModalUpi);
  document.getElementById('payment-months-grid').addEventListener('change', updatePaymentModalUpi);

  // Mark GPay note as manually edited if user types in it
  const noteInput = document.getElementById('payment-note');
  if (noteInput) {
    noteInput.addEventListener('input', () => {
      noteInput.dataset.autoFilled = 'false';
    });
  }

  // Closing modals
  document.querySelectorAll('[data-close]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const modalId = btn.getAttribute('data-close');
      document.getElementById(modalId).classList.remove('active');
      
      // Clean up backup modal extra views if closed
      if (modalId === 'backup-modal') {
        document.getElementById('restore-form-container').classList.add('hidden');
      }
    });
  });

  // Close modal clicking outside the card
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        document.getElementById('restore-form-container').classList.add('hidden');
      }
    });
  });
}

// Forms Submission
function setupFormSubmissions() {
  // Member add form
  document.getElementById('member-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const nameInput = document.getElementById('member-name');
    const name = nameInput.value.trim();
    const avatarColor = document.querySelector('input[name="avatar-color"]:checked').value;
    
    if (name) {
      const newMember = {
        id: 'm_' + Date.now(),
        name: name,
        avatar: avatarColor,
        contributions: {}
      };
      
      state.members.push(newMember);
      saveState();
      renderApp();
      
      // Reset & close
      nameInput.value = '';
      document.getElementById('member-modal').classList.remove('active');
    }
  });

  // Payment record form
  document.getElementById('payment-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const memberId = document.getElementById('payment-member').value;
    const amount = Number(document.getElementById('payment-amount').value);
    
    // Find selected month
    const checkedRadio = document.querySelector('input[name="payment-month-select"]:checked');
    if (!checkedRadio) {
      alert("Please select a month!");
      return;
    }
    const monthIndex = Number(checkedRadio.value);

    if (memberId && monthIndex) {
      const member = state.members.find(m => m.id === memberId);
      if (member) {
        // Record payment
        member.contributions[monthIndex] = amount;
        saveState();
        renderApp();
        
        // Auto trigger WhatsApp share receipt ONLY if Admin
        if (state.isAdminMode) {
          shareWhatsApp(memberId);
        } else {
          alert("Payment recorded successfully in the ledger! Prasant (Admin) will be notified to verify and send your receipt.");
        }
      }
      
      // Reset form & close
      document.getElementById('payment-form').reset();
      document.getElementById('payment-modal').classList.remove('active');
    }
  });
}

// Backup & Sync Setup
function setupBackupAndSync() {
  const backupBtn = document.getElementById('backup-btn');
  const backupModal = document.getElementById('backup-modal');
  const textarea = document.getElementById('backup-code-textarea');
  const copyBtn = document.getElementById('copy-backup-btn');
  
  const restoreTrigger = document.getElementById('import-btn-trigger');
  const restoreContainer = document.getElementById('restore-form-container');
  const cancelRestore = document.getElementById('cancel-restore-btn');
  const confirmRestore = document.getElementById('confirm-restore-btn');
  const importTextarea = document.getElementById('import-code-textarea');

  backupBtn.addEventListener('click', () => {
    // Generate raw JSON string formatted nicely
    const jsonStr = JSON.stringify(state, null, 2);
    textarea.value = jsonStr;
    backupModal.classList.add('active');
  });

  copyBtn.addEventListener('click', () => {
    textarea.select();
    document.execCommand('copy');
    const originalText = copyBtn.innerHTML;
    copyBtn.innerHTML = '<i data-lucide="check"></i> Copied!';
    lucide.createIcons();
    setTimeout(() => {
      copyBtn.innerHTML = originalText;
      lucide.createIcons();
    }, 2000);
  });

  restoreTrigger.addEventListener('click', () => {
    restoreContainer.classList.remove('hidden');
    importTextarea.value = '';
    importTextarea.focus();
  });

  cancelRestore.addEventListener('click', () => {
    restoreContainer.classList.add('hidden');
  });

  confirmRestore.addEventListener('click', () => {
    const importCode = importTextarea.value.trim();
    if (!importCode) {
      alert("Please paste a backup code!");
      return;
    }

    try {
      const parsed = JSON.parse(importCode);
      if (parsed.members && Array.isArray(parsed.members)) {
        state = parsed;
        saveState();
        renderApp();
        
        // Reset view
        restoreContainer.classList.add('hidden');
        backupModal.classList.remove('active');
        alert("Ledger restored successfully!");
      } else {
        alert("Invalid backup code format! Could not find members array.");
      }
    } catch (e) {
      alert("Failed to parse backup code. Please check that you copied the complete JSON code.");
      console.error(e);
    }
  });

  // Reset Ledger to Fresh
  document.getElementById('reset-ledger-btn').addEventListener('click', () => {
    const confirmed = confirm("Are you sure you want to reset the ledger? This will erase ALL payment history and start fresh with empty records for Rajani, Bhavani, Sridevi, Pratusha, and Prasant.");
    if (confirmed) {
      resetToDefault();
      renderApp();
      alert("Ledger has been completely reset to fresh!");
      document.getElementById('backup-modal').classList.remove('active');
    }
  });
}

// Header Timeline and Monthly Rate change listeners
function setupConfigListeners() {
  // Timeline switches (6 vs 9 months)
  const buttons = document.querySelectorAll('#goal-selector .toggle-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      
      state.targetMonths = Number(btn.getAttribute('data-months'));
      saveState();
      renderApp();
    });
  });

  // Access Level switches (Admin vs Member view with password gate)
  const adminToggleButtons = document.querySelectorAll('#admin-toggle .toggle-btn');
  adminToggleButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const targetAdmin = btn.getAttribute('data-admin') === 'true';
      
      if (targetAdmin) {
        const password = prompt("Enter Admin Password to gain write access:");
        if (password === 'prasant123') {
          state.isAdminMode = true;
          saveState();
          renderApp();
          alert("Admin access granted!");
        } else {
          alert("Incorrect password! Access denied.");
          renderApp();
        }
      } else {
        state.isAdminMode = false;
        saveState();
        renderApp();
        alert("Switched to read-only Member view.");
      }
    });
  });

  // Set initial timeline switch active class based on loaded state
  const activeTimelineBtn = document.querySelector(`#goal-selector .toggle-btn[data-months="${state.targetMonths}"]`);
  if (activeTimelineBtn) {
    buttons.forEach(b => b.classList.remove('active'));
    activeTimelineBtn.classList.add('active');
  }

  // Monthly Share rate input
  const rateInput = document.getElementById('rate-input');
  rateInput.value = state.monthlyRate;
  
  rateInput.addEventListener('change', () => {
    const val = Number(rateInput.value);
    if (val >= 100) {
      state.monthlyRate = val;
      saveState();
      renderApp();
    } else {
      rateInput.value = state.monthlyRate; // revert
    }
  });
}

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  setupModalEvents();
  setupFormSubmissions();
  setupBackupAndSync();
  setupConfigListeners();
  // Unregister any existing service worker since we want to leave it like a website instead of an app
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.getRegistrations().then(function(registrations) {
      for (let registration of registrations) {
        registration.unregister();
      }
    }).catch(err => console.log('Error unregistering service workers:', err));
  }
  renderApp();
});

// Send WhatsApp Confirmation message
window.shareWhatsApp = function(memberId) {
  const member = state.members.find(m => m.id === memberId);
  if (!member) return;

  let totalSaved = 0;
  Object.values(member.contributions).forEach(val => totalSaved += Number(val));

  // Determine current timeline length
  const totalDue = state.targetMonths * state.monthlyRate;
  const remaining = Math.max(totalDue - totalSaved, 0);

  // Generate Message Text
  const message = `Hi ${member.name}! 👋 Just wanted to confirm that your ₹${state.monthlyRate} contribution for this month's savings has been received and added to our *TripVault* pool! 🏦💰\n\n📈 Your Total Contribution: *₹${totalSaved.toLocaleString('en-IN')}*\n🗓️ Remaining Due: *₹${remaining.toLocaleString('en-IN')}* (out of ₹${totalDue.toLocaleString('en-IN')} total)\n\nYou can view your savings progress anytime on our TripVault Ledger app! ✈️🎒`;

  const encodedMessage = encodeURIComponent(message);
  window.open(`https://api.whatsapp.com/send?text=${encodedMessage}`, '_blank');
};



// Generate UPI QR Code and URL dynamic updater
function updatePaymentModalUpi() {
  const memberId = document.getElementById('payment-member').value;
  const amount = Number(document.getElementById('payment-amount').value) || state.monthlyRate;
  
  // Find selected month
  const checkedRadio = document.querySelector('input[name="payment-month-select"]:checked');
  const monthIndex = checkedRadio ? Number(checkedRadio.value) : 1;
  
  // Find member details
  const member = state.members.find(m => m.id === memberId);
  const memberName = member ? member.name : 'FamilyMember';

  // Manage transaction note dynamically
  const noteInput = document.getElementById('payment-note');
  let noteVal = '';
  if (noteInput) {
    if (!noteInput.value || noteInput.dataset.autoFilled === 'true') {
      noteInput.value = `${memberName} Month ${monthIndex}`;
      noteInput.dataset.autoFilled = 'true';
    }
    noteVal = noteInput.value;
  } else {
    noteVal = `${memberName} Month ${monthIndex}`;
  }
  
  // Construct UPI URL for nprasant@okhdfcbank
  const upiId = 'nprasant@okhdfcbank';
  const upiUrl = `upi://pay?pa=${upiId}&pn=TripVault%20Pool&am=${amount}&cu=INR&tn=${encodeURIComponent(noteVal)}`;
  
  // Update QR Code Image Source via Free QR API
  const qrImage = document.getElementById('upi-qr-image');
  if (qrImage) {
    qrImage.src = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(upiUrl)}`;
  }
  
  // Update direct deep-link button for mobile
  const mobileLink = document.getElementById('upi-mobile-link');
  if (mobileLink) {
    mobileLink.href = upiUrl;
  }
}
