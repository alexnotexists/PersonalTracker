const STORAGE_KEY = 'personal-tracker-demo-v2';
const USERS_KEY = 'personal-tracker-users-v1';
const SESSION_KEY = 'personal-tracker-session-v1';
const LEGACY_MIGRATED_KEY = 'personal-tracker-legacy-data-assigned-v1';
const CATEGORIES = {
  income: ['Salary', 'Freelance', 'Business', 'Gift', 'Other'],
  expense: ['Food', 'Housing', 'Transport', 'Bills', 'Health', 'Shopping', 'Other'],
  saving: ['Goal contribution', 'Emergency fund', 'Travel', 'Other']
};
const TYPE_LABELS = { income: 'Income', expense: 'Spending', saving: 'Savings' };
const TYPE_ICONS = { income: '↗', expense: '↘', saving: '✳' };
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function getSignedInUser() {
  const sessionId = localStorage.getItem(SESSION_KEY);
  if (!sessionId) return null;
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    return Array.isArray(users) ? users.find(user => user.id === sessionId) || null : null;
  } catch {
    return null;
  }
}

const currentUser = getSignedInUser();
if (!currentUser) localStorage.removeItem(SESSION_KEY);

function localDateString(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function makeDemoData() {
  return { goals: [], transactions: [], budgets: [], savingsSprint: null };
}

function readData() {
  try {
    const userKey = `${STORAGE_KEY}:${currentUser.id}`;
    let stored = localStorage.getItem(userKey);
    if (stored === null && !localStorage.getItem(LEGACY_MIGRATED_KEY)) {
      const legacy = localStorage.getItem(STORAGE_KEY);
      if (legacy !== null) {
        stored = legacy;
        localStorage.setItem(userKey, legacy);
        localStorage.setItem(LEGACY_MIGRATED_KEY, currentUser.id);
      }
    }
    const saved = JSON.parse(stored || 'null');
    if (saved && Array.isArray(saved.goals) && Array.isArray(saved.transactions)) {
      if (!Array.isArray(saved.budgets)) saved.budgets = [];
      if (!saved.savingsSprint) saved.savingsSprint = null;
      return saved;
    }
  } catch (error) {
    console.warn('Could not read saved tracker data; starting with the demo.', error);
  }
  return makeDemoData();
}

let data = currentUser ? readData() : makeDemoData();
let toastTimer;

function persist() {
  if (!currentUser) return;
  localStorage.setItem(`${STORAGE_KEY}:${currentUser.id}`, JSON.stringify(data));
}

function money(amount) {
  return new Intl.NumberFormat('en-NP', {
    style: 'currency', currency: 'NPR', currencyDisplay: 'code',
    maximumFractionDigits: 0
  }).format(Number(amount) || 0);
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function prettyDate(value) {
  if (!value) return '—';
  const date = new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat('en-NP', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function goalSaved(goalId) {
  return data.transactions
    .filter(item => item.type === 'saving' && item.goalId === goalId)
    .reduce((total, item) => total + Number(item.amount), 0);
}

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function totalsFor(items) {
  return items.reduce((totals, item) => {
    totals[item.type] += Number(item.amount) || 0;
    return totals;
  }, { income: 0, expense: 0, saving: 0 });
}

function renderSummary() {
  const monthItems = data.transactions.filter(item => item.date.slice(0, 7) === monthKey());
  const monthTotals = totalsFor(monthItems);
  const allTotals = totalsFor(data.transactions);
  const balance = allTotals.income - allTotals.expense - allTotals.saving;
  $('#balanceValue').textContent = money(balance);
  $('#incomeValue').textContent = money(monthTotals.income);
  $('#expenseValue').textContent = money(monthTotals.expense);
  $('#savedValue').textContent = money(allTotals.saving);
  $('#greetingName').textContent = currentUser ? currentUser.name.trim().split(/\s+/)[0] || 'there' : 'there';
  $('#incomeFoot').textContent = `${monthItems.filter(item => item.type === 'income').length} income ${monthItems.filter(item => item.type === 'income').length === 1 ? 'entry' : 'entries'} this month`;
  $('#expenseFoot').textContent = `${monthItems.filter(item => item.type === 'expense').length} spending ${monthItems.filter(item => item.type === 'expense').length === 1 ? 'entry' : 'entries'} this month`;
}

function renderProfile() {
  if (!currentUser) return;
  const name = currentUser.name || 'Personal Tracker member';
  const initials = name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'PT';
  const created = currentUser.createdAt ? new Date(currentUser.createdAt) : new Date();
  const createdLabel = new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric' }).format(created);
  $('#profileAvatar').textContent = initials;
  $('#sidebarProfileName').textContent = name;
  $('#sidebarProfileEmail').textContent = currentUser.email;
  $('#profileLargeAvatar').textContent = initials;
  $('#profileDisplayName').textContent = name;
  $('#profileDisplayEmail').textContent = currentUser.email;
  $('#profileNameInput').value = name;
  $('#profileEmailInput').value = currentUser.email;
  $('#profileCreatedInput').value = createdLabel;
  $('#profileTransactionCount').textContent = data.transactions.length;
  $('#profileGoalCount').textContent = data.goals.length;
  $('#profileBudgetCount').textContent = data.budgets.length;
}

function renderMonthlyChart() {
  const chart = $('#monthlyChart');
  if (data.transactions.length === 0) {
    chart.innerHTML = '<p class="chart-empty-note">Add your first entry to see monthly activity.</p>';
    chart.setAttribute('aria-label', 'No monthly activity yet. Add an entry to see the chart.');
    return;
  }
  const months = Array.from({ length: 6 }, (_, index) => {
    const offset = index - 5;
    const date = new Date(new Date().getFullYear(), new Date().getMonth() + offset, 1);
    const key = monthKey(date);
    const monthItems = data.transactions.filter(item => item.date.slice(0, 7) === key);
    return {
      label: new Intl.DateTimeFormat('en', { month: 'short' }).format(date),
      ...totalsFor(monthItems)
    };
  });
  const maxValue = Math.max(1, ...months.flatMap(month => [month.income, month.expense, month.saving]));
  chart.innerHTML = months.map(month => {
    const bars = ['income', 'expense', 'saving'].map(type => {
      const value = month[type];
      const height = value > 0 ? Math.max(4, Math.round((value / maxValue) * 100)) : 0;
      return `<span class="bar ${type}" style="height:${height}%" title="${escapeHtml(TYPE_LABELS[type])}: ${escapeHtml(money(value))}"></span>`;
    }).join('');
    return `<div class="chart-month"><div class="bar-cluster">${bars}</div><span class="month-label">${month.label}</span></div>`;
  }).join('');
  chart.setAttribute('aria-label', `Monthly totals for the last six months. Highest activity: ${money(maxValue)}.`);
}

function renderGoalPreview() {
  const goals = [...data.goals].sort((a, b) => b.created - a.created).slice(0, 2);
  $('#goalCount').textContent = data.goals.length;
  $('#goalPreview').innerHTML = goals.length ? goals.map(goal => {
    const saved = goalSaved(goal.id);
    const percent = goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0;
    return `<div class="mini-goal"><div class="mini-goal-top"><strong>${escapeHtml(goal.title)}</strong><span>${percent}%</span></div><div class="progress-track" role="progressbar" aria-label="${escapeHtml(goal.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><div class="progress-fill" style="width:${percent}%"></div></div><div class="mini-goal-bottom"><span>${money(saved)} saved</span><span>${money(goal.target)} target</span></div></div>`;
  }).join('') : '<div class="empty-inline">Create a goal to give your savings a direction.</div>';
}

function transactionRow(item) {
  const goal = data.goals.find(candidate => candidate.id === item.goalId);
  const title = item.type === 'saving' && goal
    ? `${escapeHtml(item.description)}<small class="subline">Goal · ${escapeHtml(goal.title)}</small>`
    : escapeHtml(item.description);
  const sign = item.type === 'income' ? '+' : '−';
  return `<tr><td><span class="entry-title"><span class="entry-icon" aria-hidden="true">${TYPE_ICONS[item.type]}</span><span>${title}</span></span></td><td><span class="entry-kind ${item.type}">${TYPE_LABELS[item.type]}</span></td><td>${prettyDate(item.date)}</td><td class="amount ${item.type}">${sign} ${money(item.amount)}</td><td><button class="delete-entry" type="button" data-delete-entry="${escapeHtml(item.id)}" aria-label="Delete ${escapeHtml(item.description)}">×</button></td></tr>`;
}

function renderRecent() {
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  $('#recentRows').innerHTML = recent.length
    ? recent.map(transactionRow).join('')
    : '<tr><td colspan="5"><div class="empty-inline">No entries yet. Add your first one to get started.</div></td></tr>';
}

function renderTransactions() {
  const type = $('#typeFilter').value;
  const search = $('#searchInput').value.trim().toLowerCase();
  const filtered = [...data.transactions]
    .filter(item => type === 'all' || item.type === type)
    .filter(item => !search || `${item.description} ${item.category} ${TYPE_LABELS[item.type]} ${item.date}`.toLowerCase().includes(search))
    .sort((a, b) => b.date.localeCompare(a.date));
  $('#transactionRows').innerHTML = filtered.length
    ? filtered.map(transactionRow).join('')
    : '<tr><td colspan="5"><div class="empty-inline">No matching entries. Try a different search or add a new entry.</div></td></tr>';
}

function renderGoalCards() {
  $('#goalsGrid').innerHTML = data.goals.length ? [...data.goals]
    .sort((a, b) => b.created - a.created)
    .map(goal => {
      const saved = goalSaved(goal.id);
      const percent = goal.target > 0 ? Math.min(100, Math.round((saved / goal.target) * 100)) : 0;
      const remaining = Math.max(0, goal.target - saved);
      const detail = goal.targetDate ? `Target · ${prettyDate(goal.targetDate)}` : 'A goal at your own pace';
      return `<article class="goal-card"><div class="goal-card-top"><span class="goal-card-icon" aria-hidden="true">◎</span><span class="goal-card-percent">${percent}% there</span></div><h3>${escapeHtml(goal.title)}</h3><div class="goal-date">${escapeHtml(detail)}</div><div class="goal-amounts"><strong>${money(saved)}</strong><span>of ${money(goal.target)}</span></div><div class="progress-track" role="progressbar" aria-label="${escapeHtml(goal.title)} progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><div class="progress-fill" style="width:${percent}%"></div></div><div class="goal-card-foot"><span>${money(remaining)} to go</span><span>${percent === 100 ? 'Goal reached!' : `${percent}% complete`}</span></div><div class="goal-actions"><button class="button button-secondary" type="button" data-contribute="${escapeHtml(goal.id)}"><span class="plus">＋</span> Add savings</button></div></article>`;
    }).join('')
    : '<div class="empty-card"><span class="empty-symbol" aria-hidden="true">◎</span><strong>Nothing on the horizon yet</strong><p>Give your next goal a name and a target. You can add a contribution now or later.</p><button class="button button-primary" type="button" data-add-goal>Create a goal <span>→</span></button></div>';
  updateGoalChoices();
}

function renderBudget() {
  const month = $('#budgetMonth').value || monthKey();
  const budgets = data.budgets.filter(item => item.month === month)
    .sort((a, b) => a.category.localeCompare(b.category));
  const monthExpenses = data.transactions.filter(item => item.type === 'expense' && item.date.slice(0, 7) === month);
  const planned = budgets.reduce((sum, item) => sum + Number(item.limit), 0);
  const spent = monthExpenses.reduce((sum, item) => sum + Number(item.amount), 0);
  const remaining = planned - spent;
  $('#budgetSummary').innerHTML = [
    ['Planned limits', money(planned)],
    ['Spending this month', money(spent)],
    [remaining < 0 ? 'Over planned limits' : 'Room in planned limits', money(Math.abs(remaining))]
  ].map(([label, amount]) => `<article class="budget-summary-card"><span>${label}</span><strong>${amount}</strong></article>`).join('');

  $('#budgetGrid').innerHTML = budgets.length ? budgets.map(budget => {
    const categorySpent = monthExpenses
      .filter(item => item.category === budget.category)
      .reduce((sum, item) => sum + Number(item.amount), 0);
    const percent = budget.limit > 0 ? Math.round(categorySpent / budget.limit * 100) : 0;
    const remainingForCategory = Number(budget.limit) - categorySpent;
    const fillWidth = Math.min(100, percent);
    const status = remainingForCategory < 0
      ? `${money(Math.abs(remainingForCategory))} over limit`
      : `${money(remainingForCategory)} left`;
    return `<article class="budget-card">
      <div class="budget-card-top"><strong>${escapeHtml(budget.category)}</strong><span>${percent}% used</span></div>
      <div class="budget-values"><strong>${money(categorySpent)}</strong><span>of ${money(budget.limit)}</span></div>
      <div class="progress-track" role="progressbar" aria-label="${escapeHtml(budget.category)} budget used" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.min(100, percent)}"><div class="progress-fill ${percent > 100 ? 'over-limit' : ''}" style="width:${fillWidth}%"></div></div>
      <div class="budget-card-foot"><span>${status}</span><span>${escapeHtml(month)}</span></div>
      <div class="budget-actions"><button type="button" data-edit-budget="${escapeHtml(budget.id)}">Edit limit</button><button class="budget-delete" type="button" data-delete-budget="${escapeHtml(budget.id)}">Remove</button></div>
    </article>`;
  }).join('') : `<div class="budget-empty"><strong>No limits for ${escapeHtml(month)} yet</strong><p>Add category limits to compare your spending with your plan.</p><button class="button button-secondary" type="button" data-add-budget>Set your first limit</button></div>`;
}

function renderReports() {
  const month = $('#reportMonth').value || monthKey();
  const items = data.transactions.filter(item => item.date.slice(0, 7) === month);
  const totals = totalsFor(items);
  const net = totals.income - totals.expense - totals.saving;
  const savingsRate = totals.income > 0 ? Math.round(totals.saving / totals.income * 100) : 0;
  $('#reportSummary').innerHTML = [
    ['Income received', money(totals.income)],
    ['Spending recorded', money(totals.expense)],
    ['Savings added', money(totals.saving)],
    ['Balance change', money(net)],
    ['Savings rate', `${savingsRate}%`]
  ].map(([label, value]) => `<article class="report-summary-card"><span>${label}</span><strong>${value}</strong></article>`).join('');

  const byCategory = items.filter(item => item.type === 'expense').reduce((totalsByCategory, item) => {
    totalsByCategory[item.category] = (totalsByCategory[item.category] || 0) + Number(item.amount);
    return totalsByCategory;
  }, {});
  const categories = Object.entries(byCategory).sort((a, b) => b[1] - a[1]);
  const largest = Math.max(1, ...categories.map(([, amount]) => amount));
  $('#categoryReport').innerHTML = categories.length ? categories.map(([category, amount]) => {
    const share = totals.expense > 0 ? Math.round(amount / totals.expense * 100) : 0;
    const width = Math.round(amount / largest * 100);
    return `<div class="category-report-row"><strong>${escapeHtml(category)}</strong><div class="progress-track" role="progressbar" aria-label="${escapeHtml(category)} share of spending" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share}"><div class="progress-fill" style="width:${width}%"></div></div><span>${money(amount)} · ${share}%</span></div>`;
  }).join('') : '<div class="report-empty">No spending entries for this month yet.</div>';

  const budgetLimit = data.budgets.filter(item => item.month === month).reduce((sum, item) => sum + Number(item.limit), 0);
  $('#reportNote').innerHTML = budgetLimit > 0
    ? `<strong>Monthly budget check:</strong> You planned ${money(budgetLimit)} across your categories and recorded ${money(totals.expense)} in spending this month.`
    : '<strong>Helpful next step:</strong> Set category limits in Budget Planner to compare your spending with a monthly plan.';
}

function renderWeeklyActivity() {
  const today = new Date();
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 6 + index);
    const key = localDateString(date);
    const expenses = data.transactions
      .filter(item => item.type === 'expense' && item.date === key)
      .reduce((sum, item) => sum + Number(item.amount), 0);
    return { date, key, expenses };
  });
  const total = days.reduce((sum, day) => sum + day.expenses, 0);
  const noSpendCount = days.filter(day => day.expenses === 0).length;
  const maximum = Math.max(1, ...days.map(day => day.expenses));
  $('#weeklySpendTotal').textContent = money(total);
  $('#noSpendDays').textContent = `${noSpendCount} of 7`;
  $('#weeklyActivityChart').innerHTML = days.map(day => {
    const height = day.expenses > 0 ? Math.max(7, Math.round(day.expenses / maximum * 100)) : 0;
    const dayName = new Intl.DateTimeFormat('en', { weekday: 'short' }).format(day.date);
    const dayNumber = day.date.getDate();
    return `<button type="button" class="week-day-button${day.key === localDateString(today) ? ' is-today' : ''}" data-activity-date="${day.key}" aria-label="View transactions for ${day.key}; spending ${money(day.expenses)}" title="${money(day.expenses)} spent">
      <span class="week-day-name">${dayName}</span>
      <span class="week-bar-track"><i style="height:${height}%"></i></span>
      <strong class="week-day-amount">${day.expenses ? money(day.expenses) : '—'}</strong>
      <span class="week-day-number">${dayNumber}</span>
    </button>`;
  }).join('');
}

function renderSavingsSprint() {
  const sprint = data.savingsSprint;
  const button = $('#savingsSprintButton');
  if (!sprint) {
    $('#savingsSprintDescription').textContent = 'Pick a target and build momentum with small contributions over the next week.';
    $('#savingsSprintProgress').innerHTML = '<div class="sprint-empty"><span>7</span><small>days</small><p>Your contributions will add up here.</p></div>';
    button.innerHTML = 'Start a sprint <span>→</span>';
    return;
  }

  const today = localDateString(new Date());
  const saved = data.transactions
    .filter(item => item.type === 'saving' && item.date >= sprint.startDate && item.date <= sprint.endDate)
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const percent = sprint.target > 0 ? Math.min(100, Math.round(saved / sprint.target * 100)) : 0;
  const daysLeft = Math.max(0, Math.round((Date.parse(`${sprint.endDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000));
  const finished = today > sprint.endDate || saved >= sprint.target;
  const remaining = Math.max(0, sprint.target - saved);
  const status = saved >= sprint.target ? 'Target reached — fantastic work!' : today > sprint.endDate ? 'Sprint finished — every contribution counts.' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left in your sprint`;
  $('#savingsSprintDescription').textContent = status;
  $('#savingsSprintProgress').innerHTML = `<div class="sprint-progress-copy"><div><span>Saved so far</span><strong>${money(saved)}</strong></div><div><span>Your target</span><strong>${money(sprint.target)}</strong></div></div>
    <div class="sprint-progress-track" role="progressbar" aria-label="7-day savings sprint progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${percent}"><span style="width:${percent}%"></span></div>
    <div class="sprint-progress-foot"><span>${remaining > 0 ? `${money(remaining)} to go` : 'Sprint complete'}</span><span>${percent}%</span></div>
    ${finished ? '' : '<button type="button" class="sprint-contribute" data-sprint-contribute>＋ Add savings to sprint</button>'}`;
  button.innerHTML = finished ? 'Start another sprint <span>→</span>' : 'Restart sprint <span>→</span>';
}

function renderMoneyArcade() {
  const transactionCount = data.transactions.length;
  const goalCount = data.goals.length;
  const budgetCount = data.budgets.length;
  const savings = data.transactions.filter(item => item.type === 'saving');
  const savingDays = new Set(savings.map(item => item.date)).size;
  const xp = transactionCount * 10 + goalCount * 25 + budgetCount * 20;
  const level = Math.floor(xp / 100) + 1;
  const progress = xp % 100;

  $('#arcadeLevel').textContent = level;
  $('#arcadeTotalXp').textContent = `${xp} XP`;
  $('#arcadeProgressLabel').textContent = `${progress} / 100 XP to Level ${level + 1}`;
  $('#arcadeXpFill').style.width = `${progress}%`;
  $('#arcadeXpProgress').setAttribute('aria-valuenow', String(progress));

  const quests = [
    {
      id: 'entry', icon: '↗', title: transactionCount ? 'Tracker started!' : 'Log your first entry',
      description: transactionCount ? `${transactionCount} entries are helping build your money picture.` : 'Record income, spending, or savings to begin.',
      reward: '+10 XP per entry', complete: transactionCount > 0,
      button: transactionCount ? 'View entries' : 'Add an entry'
    },
    {
      id: 'goal', icon: '◎', title: goalCount ? 'Goal setter!' : 'Create your first goal',
      description: goalCount ? `${goalCount} ${goalCount === 1 ? 'goal is' : 'goals are'} on your savings journey.` : 'Choose something you want to save toward.',
      reward: '+25 XP per goal', complete: goalCount > 0,
      button: goalCount ? 'View goals' : 'Create a goal'
    },
    {
      id: 'budget', icon: '▤', title: budgetCount ? 'Plan maker!' : 'Set a monthly limit',
      description: budgetCount ? `${budgetCount} ${budgetCount === 1 ? 'limit is' : 'limits are'} helping you plan ahead.` : 'Set a spending limit for a category.',
      reward: '+20 XP per limit', complete: budgetCount > 0,
      button: budgetCount ? 'View planner' : 'Set a limit'
    }
  ];

  $('#arcadeQuestList').innerHTML = quests.map((quest, index) => `
    <article class="arcade-quest-card${quest.complete ? ' is-complete' : ''}">
      <div class="quest-card-top"><span class="quest-icon" aria-hidden="true">${quest.complete ? '✓' : quest.icon}</span><span class="quest-number">QUEST 0${index + 1}</span></div>
      <h4>${quest.title}</h4>
      <p>${quest.description}</p>
      <div class="quest-card-bottom"><span class="quest-reward">${quest.reward}</span><button type="button" class="quest-action" data-arcade-action="${quest.id}" data-complete="${quest.complete}">${quest.button}<span aria-hidden="true">→</span></button></div>
    </article>`).join('');

  const sprint = data.savingsSprint;
  const sprintSaved = sprint
    ? savings.filter(item => item.date >= sprint.startDate && item.date <= sprint.endDate).reduce((sum, item) => sum + Number(item.amount), 0)
    : 0;
  const badges = [
    { icon: '✦', title: 'First step', description: 'Record your first money entry.', unlocked: transactionCount > 0 },
    { icon: '◎', title: 'Dream starter', description: 'Create your first savings goal.', unlocked: goalCount > 0 },
    { icon: '▤', title: 'Plan maker', description: 'Set your first monthly budget limit.', unlocked: budgetCount > 0 },
    { icon: '✳', title: 'Steady saver', description: 'Save on three different days.', unlocked: savingDays >= 3 },
    { icon: '⚡', title: 'Sprint finisher', description: 'Reach your 7-day savings sprint target.', unlocked: Boolean(sprint && sprintSaved >= Number(sprint.target)) }
  ];
  const unlockedCount = badges.filter(badge => badge.unlocked).length;
  $('#arcadeBadgeCount').textContent = `${unlockedCount} of ${badges.length} unlocked`;
  $('#arcadeBadgeGrid').innerHTML = badges.map(badge => {
    const state = badge.unlocked ? 'Unlocked' : 'Locked';
    const message = `${state}: ${badge.title}. ${badge.description}`;
    return `<button class="arcade-badge${badge.unlocked ? ' is-unlocked' : ''}" type="button" data-badge-message="${escapeHtml(message)}" aria-label="${state} badge: ${badge.title}. ${badge.description}">
      <span class="badge-icon" aria-hidden="true">${badge.unlocked ? badge.icon : '🔒'}</span><strong>${badge.title}</strong><small>${state}</small>
    </button>`;
  }).join('');
}

function renderAll() {
  renderSummary();
  renderMonthlyChart();
  renderGoalPreview();
  renderRecent();
  renderWeeklyActivity();
  renderMoneyArcade();
  renderSavingsSprint();
  renderTransactions();
  renderGoalCards();
  renderBudget();
  renderReports();
  renderProfile();
}

function updateCategories(selected = '') {
  const type = $('#entryType').value;
  const select = $('#entryCategory');
  select.innerHTML = CATEGORIES[type].map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
  if (selected && CATEGORIES[type].includes(selected)) select.value = selected;
}

function updateGoalChoices(selected = '') {
  const select = $('#entryGoal');
  if (!select) return;
  select.innerHTML = '<option value="">General savings (no linked goal)</option>' + data.goals.map(goal => `<option value="${escapeHtml(goal.id)}">${escapeHtml(goal.title)}</option>`).join('');
  if (selected && data.goals.some(goal => goal.id === selected)) select.value = selected;
}

function updateEntryFields() {
  const saving = $('#entryType').value === 'saving';
  $('#goalField').hidden = !saving;
  $('#entryGoal').disabled = !saving;
  $('#entryGoal').required = false;
  if (saving) updateCategories('Goal contribution');
  else updateCategories();
}

function openEntryDialog(type = 'expense', goalId = '') {
  const form = $('#entryForm');
  form.reset();
  $('#entryError').textContent = '';
  $('#entryDate').value = localDateString(new Date());
  $('#entryType').value = type;
  updateEntryFields();
  if (goalId) {
    updateGoalChoices(goalId);
    $('#entryGoal').value = goalId;
    form.elements.description.value = 'Savings contribution';
  }
  $('#entryDialog').showModal();
}

function openGoalDialog() {
  $('#goalForm').reset();
  $('#goalError').textContent = '';
  $('#goalDialog').showModal();
}

function openSavingsSprintDialog() {
  const form = $('#savingsSprintForm');
  form.reset();
  $('#savingsSprintError').textContent = '';
  if (data.savingsSprint) form.elements.target.value = data.savingsSprint.target;
  $('#savingsSprintDialog').showModal();
}

let editingBudgetId = '';

function openBudgetDialog(budgetId = '') {
  const form = $('#budgetForm');
  form.reset();
  $('#budgetError').textContent = '';
  editingBudgetId = budgetId;
  $('#budgetDialogTitle').textContent = budgetId ? 'Edit category limit' : 'Set a category limit';
  $('#budgetFormMonth').value = $('#budgetMonth').value || monthKey();
  if (budgetId) {
    const budget = data.budgets.find(item => item.id === budgetId);
    if (budget) {
      form.elements.category.value = budget.category;
      form.elements.limit.value = budget.limit;
      form.elements.month.value = budget.month;
    }
  }
  $('#budgetDialog').showModal();
}

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('show'), 3200);
}

function addId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function switchView(viewName, options = {}) {
  const validViews = ['overview', 'transactions', 'goals', 'budget', 'reports', 'profile'];
  if (!validViews.includes(viewName)) return;
  $$('.view').forEach(view => {
    const active = view.id === `${viewName}View`;
    view.classList.toggle('active', active);
    view.hidden = !active;
  });
  $$('[data-page-link]').forEach(link => {
    const active = link.dataset.pageLink === viewName;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const titles = { overview: 'Overview', transactions: 'Transactions', goals: 'Savings goals', budget: 'Budget planner', reports: 'Reports', profile: 'My profile' };
  const title = titles[viewName];
  $('#breadcrumbTitle').textContent = title;
  document.title = `${title} · Online Money Saving System`;
  $('#sidebar').classList.remove('open');
  $('#mobileMenu').setAttribute('aria-expanded', 'false');
  if (options.updateUrl !== false && new URLSearchParams(location.search).get('view') !== viewName) {
    const nextUrl = new URL(location.href);
    nextUrl.searchParams.set('view', viewName);
    nextUrl.hash = '';
    history.pushState({ view: viewName }, '', nextUrl);
  }
  if (options.scroll !== false) window.scrollTo({ top: 0, behavior: 'smooth' });
}

function csvCell(value) {
  return `"${String(value ?? '').replaceAll('"', '""')}"`;
}

function downloadCsv() {
  const rows = [
    ['Date', 'Type', 'Description', 'Category', 'Amount (NPR)', 'Savings goal'],
    ...[...data.transactions].sort((a, b) => a.date.localeCompare(b.date)).map(item => [
      item.date, TYPE_LABELS[item.type], item.description, item.category, Number(item.amount).toFixed(2),
      data.goals.find(goal => goal.id === item.goalId)?.title || ''
    ])
  ];
  const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n');
  const file = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'personal-tracker-entries.csv';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast('Your CSV download is ready.');
}

$('#todayLabel').textContent = new Intl.DateTimeFormat('en-NP', { weekday: 'short', month: 'short', day: 'numeric' }).format(new Date());
$('#authScreen').hidden = Boolean(currentUser);
$('#appShell').hidden = !currentUser;
$('#entryDate').value = localDateString(new Date());
$('#budgetMonth').value = monthKey();
$('#budgetFormMonth').value = monthKey();
$('#reportMonth').value = monthKey();
$('#budgetCategory').innerHTML = CATEGORIES.expense.map(category => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join('');
updateCategories();
updateGoalChoices();
renderAll();

$$('[data-add-entry]').forEach(button => button.addEventListener('click', () => openEntryDialog()));
$$('[data-add-goal]').forEach(button => button.addEventListener('click', openGoalDialog));
$$('[data-add-budget]').forEach(button => button.addEventListener('click', () => openBudgetDialog()));
$('#mobileMenu').addEventListener('click', () => {
  const isOpen = $('#sidebar').classList.toggle('open');
  $('#mobileMenu').setAttribute('aria-expanded', String(isOpen));
});
$('#entryType').addEventListener('change', updateEntryFields);
$('#typeFilter').addEventListener('change', renderTransactions);
$('#searchInput').addEventListener('input', renderTransactions);
$('#exportButton').addEventListener('click', downloadCsv);
$('#budgetMonth').addEventListener('change', renderBudget);
$('#reportMonth').addEventListener('change', renderReports);
$('#logoutButton').addEventListener('click', () => {
  localStorage.removeItem(SESSION_KEY);
  window.location.replace('index.html?view=auth');
});

$('#profileForm').addEventListener('submit', event => {
  event.preventDefault();
  const name = $('#profileNameInput').value.trim();
  if (name.length < 2) {
    showToast('Enter a name using at least two characters.');
    return;
  }
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
    const account = users.find(user => user.id === currentUser.id);
    if (!account) throw new Error('Your account could not be found in this browser.');
    account.name = name;
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
    currentUser.name = name;
    renderAll();
    showToast('Profile updated.');
  } catch (error) {
    showToast(error.message || 'Could not save your profile.');
  }
});

$('#budgetGrid').addEventListener('click', event => {
  const addButton = event.target.closest('[data-add-budget]');
  if (addButton) {
    openBudgetDialog();
    return;
  }
  const editButton = event.target.closest('[data-edit-budget]');
  if (editButton) {
    openBudgetDialog(editButton.dataset.editBudget);
    return;
  }
  const deleteButton = event.target.closest('[data-delete-budget]');
  if (!deleteButton) return;
  const budget = data.budgets.find(item => item.id === deleteButton.dataset.deleteBudget);
  if (!budget || !window.confirm(`Remove the ${budget.category} limit for ${budget.month}?`)) return;
  data.budgets = data.budgets.filter(item => item.id !== budget.id);
  persist();
  renderAll();
  showToast('Budget limit removed.');
});

$('#budgetForm').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const category = form.elements.category.value;
  const limit = Number(form.elements.limit.value);
  const month = form.elements.month.value;
  if (!CATEGORIES.expense.includes(category) || !Number.isFinite(limit) || limit <= 0 || !/^\d{4}-\d{2}$/.test(month)) {
    $('#budgetError').textContent = 'Choose a category, month, and limit greater than zero.';
    return;
  }
  const duplicate = data.budgets.find(item => item.category === category && item.month === month && item.id !== editingBudgetId);
  if (duplicate) {
    $('#budgetError').textContent = 'A limit already exists for this category and month. Edit the existing limit instead.';
    return;
  }
  const budget = { id: editingBudgetId || addId('budget'), category, month, limit: Math.round(limit * 100) / 100 };
  const existingIndex = data.budgets.findIndex(item => item.id === budget.id);
  if (existingIndex >= 0) data.budgets[existingIndex] = budget;
  else data.budgets.push(budget);
  persist();
  $('#budgetMonth').value = month;
  $('#reportMonth').value = month;
  renderAll();
  $('#budgetDialog').close();
  editingBudgetId = '';
  switchView('budget');
  showToast('Monthly budget limit saved.');
});

$$('[data-close]').forEach(button => button.addEventListener('click', () => $(`#${button.dataset.close}`).close()));
$$('dialog.modal').forEach(dialog => dialog.addEventListener('click', event => {
  if (event.target === dialog) dialog.close();
}));

window.addEventListener('popstate', () => {
  const route = new URLSearchParams(location.search).get('view');
  switchView(route || 'overview', { updateUrl: false });
});

$('#entryForm').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const amount = Number(form.elements.amount.value);
  const type = form.elements.type.value;
  const description = form.elements.description.value.trim();
  const date = form.elements.date.value;
  const goalId = type === 'saving' ? form.elements.goalId.value : '';
  if (!description || !Number.isFinite(amount) || amount <= 0 || !date) {
    $('#entryError').textContent = 'Add a description, a valid amount, and a date.';
    return;
  }
  if (type === 'saving' && goalId && !data.goals.some(goal => goal.id === goalId)) {
    $('#entryError').textContent = 'Choose a valid savings goal or select general savings.';
    return;
  }
  data.transactions.push({
    id: addId('entry'), type, description, category: form.elements.category.value,
    amount: Math.round(amount * 100) / 100, date, goalId
  });
  persist();
  renderAll();
  $('#entryDialog').close();
  showToast(type === 'saving' ? 'Savings entry added. Your goal progress is updated.' : 'Entry saved. Your tracker is up to date.');
});

$('#goalForm').addEventListener('submit', event => {
  event.preventDefault();
  const form = event.currentTarget;
  const title = form.elements.title.value.trim();
  const target = Number(form.elements.target.value);
  const initialSavings = Number(form.elements.initialSavings.value || 0);
  if (title.length < 2 || title.length > 80 || !Number.isFinite(target) || target <= 0) {
    $('#goalError').textContent = 'Add a goal name and a target amount above zero.';
    return;
  }
  if (!Number.isFinite(initialSavings) || initialSavings < 0) {
    $('#goalError').textContent = 'Starting savings must be zero or more.';
    return;
  }
  const goal = {
    id: addId('goal'), title, target: Math.round(target * 100) / 100,
    targetDate: form.elements.targetDate.value, created: Date.now()
  };
  data.goals.push(goal);
  if (initialSavings > 0) {
    data.transactions.push({
      id: addId('entry'), type: 'saving', description: `Starting savings: ${title}`,
      category: 'Goal contribution', amount: Math.round(initialSavings * 100) / 100,
      date: localDateString(new Date()), goalId: goal.id
    });
  }
  persist();
  renderAll();
  $('#goalDialog').close();
  switchView('goals');
  showToast(initialSavings > 0
    ? 'Goal created. Starting savings was added as an entry.'
    : 'Goal created. Add savings to start tracking progress.');
});

$('#savingsSprintForm').addEventListener('submit', event => {
  event.preventDefault();
  const target = Number(event.currentTarget.elements.target.value);
  if (!Number.isFinite(target) || target < 1) {
    $('#savingsSprintError').textContent = 'Enter a target of at least NPR 1.';
    return;
  }
  const start = new Date();
  const end = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 6);
  data.savingsSprint = {
    target: Math.round(target * 100) / 100,
    startDate: localDateString(start),
    endDate: localDateString(end)
  };
  persist();
  renderAll();
  $('#savingsSprintDialog').close();
  showToast('Your 7-day savings sprint has started.');
});

$('#goalsGrid').addEventListener('click', event => {
  const button = event.target.closest('[data-contribute]');
  if (button) openEntryDialog('saving', button.dataset.contribute);
  const addGoalButton = event.target.closest('[data-add-goal]');
  if (addGoalButton) openGoalDialog();
});

document.addEventListener('click', event => {
  const questButton = event.target.closest('[data-arcade-action]');
  if (questButton) {
    const completed = questButton.dataset.complete === 'true';
    if (questButton.dataset.arcadeAction === 'entry') {
      if (completed) switchView('transactions');
      else openEntryDialog();
    } else if (questButton.dataset.arcadeAction === 'goal') {
      if (completed) switchView('goals');
      else openGoalDialog();
    } else if (questButton.dataset.arcadeAction === 'budget') {
      if (completed) switchView('budget');
      else openBudgetDialog();
    }
    return;
  }

  const badgeButton = event.target.closest('[data-badge-message]');
  if (badgeButton) {
    showToast(badgeButton.dataset.badgeMessage);
    return;
  }

  const contributionButton = event.target.closest('[data-sprint-contribute]');
  if (contributionButton) {
    openEntryDialog('saving');
    return;
  }

  const dayButton = event.target.closest('[data-activity-date]');
  if (dayButton) {
    $('#typeFilter').value = 'all';
    $('#searchInput').value = dayButton.dataset.activityDate;
    renderTransactions();
    switchView('transactions');
    showToast(`Showing transactions for ${prettyDate(dayButton.dataset.activityDate)}.`);
    return;
  }

  const sprintButton = event.target.closest('[data-sprint-action]');
  if (sprintButton) {
    const sprint = data.savingsSprint;
    const today = localDateString(new Date());
    if (sprint && today >= sprint.startDate && today <= sprint.endDate &&
        !window.confirm('Starting a new sprint will replace your current sprint. Continue?')) {
      return;
    }
    openSavingsSprintDialog();
    return;
  }

  const button = event.target.closest('[data-delete-entry]');
  if (!button) return;
  const transaction = data.transactions.find(item => item.id === button.dataset.deleteEntry);
  if (!transaction || !window.confirm(`Delete “${transaction.description}”?`)) return;
  data.transactions = data.transactions.filter(item => item.id !== transaction.id);
  persist();
  renderAll();
  showToast('Entry deleted. Your totals have been updated.');
});

window.addEventListener('storage', event => {
  if (currentUser && event.key === `${STORAGE_KEY}:${currentUser.id}`) {
    data = readData();
    renderAll();
  }
});

const initialRoute = new URLSearchParams(location.search).get('view') || document.body.dataset.defaultView || 'overview';
switchView(['overview', 'transactions', 'goals', 'budget', 'reports', 'profile'].includes(initialRoute) ? initialRoute : 'overview', {
  updateUrl: false,
  scroll: false
});
