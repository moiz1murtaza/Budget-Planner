/* ============================================================
   LEDGER — Budget Planner
   Vanilla JS, localStorage persistence, zero dependencies.
   ============================================================ */

const STORAGE_KEY = 'ledger_budget_planner_v1';

const EXPENSE_CATEGORIES = [
  'Food & Dining', 'Rent & Housing', 'Transport', 'Utilities',
  'Entertainment', 'Shopping', 'Health', 'Education', 'Other'
];
const INCOME_CATEGORIES = [
  'Salary', 'Freelance', 'Investment', 'Gift', 'Other'
];

// Grayscale "pattern index" per category — used to render distinguishable
// swatches/bars without ever using color.
function patternStyle(catName, kind){
  const all = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
  const idx = Math.max(0, all.indexOf(catName)) % 8;
  const patterns = [
    'repeating-linear-gradient(45deg, #0A0A0A 0 3px, #FFFFFF 3px 6px)',
    'repeating-linear-gradient(135deg, #0A0A0A 0 3px, #FFFFFF 3px 6px)',
    'repeating-linear-gradient(90deg, #0A0A0A 0 2px, #FFFFFF 2px 5px)',
    'repeating-linear-gradient(0deg, #0A0A0A 0 2px, #FFFFFF 2px 5px)',
    'radial-gradient(#0A0A0A 30%, transparent 31%) 0 0/6px 6px, #FFFFFF',
    '#0A0A0A',
    '#6B6B6B',
    'repeating-linear-gradient(45deg, #6B6B6B 0 2px, #FFFFFF 2px 5px)'
  ];
  return patterns[idx];
}

// ---------------- State ----------------
let state = loadState();
let currentDate = new Date(); // month/year in view
let currentFilter = 'all';
let editingTxnId = null;

function defaultState(){
  return { transactions: [], budgets: {} };
}

function loadState(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return {
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
      budgets: parsed.budgets || {}
    };
  }catch(e){
    return defaultState();
  }
}

function saveState(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

// ---------------- Helpers ----------------
function fmt(n){
  const sign = n < 0 ? '-' : '';
  return sign + Math.abs(n).toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2});
}

function monthKey(d){ return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; }

function txnsForMonth(d){
  const key = monthKey(d);
  return state.transactions.filter(t => t.date.startsWith(key));
}

function prevMonthDate(d){ return new Date(d.getFullYear(), d.getMonth()-1, 1); }

function uid(){ return 'id_' + Math.random().toString(36).slice(2,10); }

function todayISO(){
  const d = new Date();
  return d.toISOString().slice(0,10);
}

// ---------------- Rendering ----------------
function renderAll(){
  renderMonthLabel();
  renderSummary();
  renderRegister();
  renderCategoryChart();
  renderBudgets();
  renderInsights();
}

function renderMonthLabel(){
  document.getElementById('monthLabel').textContent =
    currentDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function renderSummary(){
  const monthTxns = txnsForMonth(currentDate);
  const income = monthTxns.filter(t=>t.type==='income').reduce((s,t)=>s+t.amount,0);
  const expense = monthTxns.filter(t=>t.type==='expense').reduce((s,t)=>s+t.amount,0);
  const balance = income - expense;

  document.getElementById('statIncome').textContent = fmt(income);
  document.getElementById('statExpense').textContent = fmt(expense);
  document.getElementById('statBalance').textContent = fmt(balance);

  document.getElementById('statIncomeCount').textContent =
    `${monthTxns.filter(t=>t.type==='income').length} entries`;
  document.getElementById('statExpenseCount').textContent =
    `${monthTxns.filter(t=>t.type==='expense').length} entries`;

  const rate = income > 0 ? ((balance/income)*100) : null;
  document.getElementById('statSavingsRate').textContent =
    rate === null ? 'No income logged' : `${rate.toFixed(0)}% savings rate`;

  const balanceCard = document.getElementById('balanceCard');
  balanceCard.style.background = balance < 0 ? '#0A0A0A' : '#0A0A0A';
}

function renderRegister(){
  const tbody = document.getElementById('registerBody');
  const emptyState = document.getElementById('emptyState');
  let monthTxns = txnsForMonth(currentDate);

  if(currentFilter !== 'all'){
    monthTxns = monthTxns.filter(t => t.type === currentFilter);
  }
  monthTxns = [...monthTxns].sort((a,b)=> b.date.localeCompare(a.date));

  tbody.innerHTML = '';
  if(monthTxns.length === 0){
    emptyState.classList.add('visible');
  } else {
    emptyState.classList.remove('visible');
  }

  monthTxns.forEach(t=>{
    const tr = document.createElement('tr');
    tr.dataset.id = t.id;
    const dateLabel = new Date(t.date + 'T00:00:00').toLocaleDateString(undefined, {month:'short', day:'numeric'});
    tr.innerHTML = `
      <td class="cell-date">${dateLabel}</td>
      <td class="cell-desc">${escapeHtml(t.desc)}</td>
      <td><span class="cat-tag"><span class="cat-swatch" style="background:${patternStyle(t.category)}"></span>${escapeHtml(t.category)}</span></td>
      <td class="cell-amount ${t.type}">${fmt(t.amount)}</td>
      <td><button class="row-delete" data-id="${t.id}" aria-label="Delete entry">×</button></td>
    `;
    tr.addEventListener('click', (e)=>{
      if(e.target.classList.contains('row-delete')) return;
      openTxnModal(t.id);
    });
    tr.querySelector('.row-delete').addEventListener('click', (e)=>{
      e.stopPropagation();
      deleteTxn(t.id);
    });
    tbody.appendChild(tr);
  });
}

function renderCategoryChart(){
  const wrap = document.getElementById('categoryChart');
  const monthTxns = txnsForMonth(currentDate).filter(t=>t.type==='expense');
  if(monthTxns.length === 0){
    wrap.innerHTML = '<p class="muted-note">Add expenses to see the breakdown.</p>';
    return;
  }
  const totals = {};
  monthTxns.forEach(t=>{ totals[t.category] = (totals[t.category]||0) + t.amount; });
  const grandTotal = Object.values(totals).reduce((a,b)=>a+b,0);
  const sorted = Object.entries(totals).sort((a,b)=>b[1]-a[1]);

  wrap.innerHTML = sorted.map(([cat, amt])=>{
    const pct = grandTotal > 0 ? (amt/grandTotal*100) : 0;
    return `
      <div class="cat-row">
        <div class="cat-row-head">
          <span class="cat-name"><span class="cat-swatch" style="background:${patternStyle(cat)}"></span>${escapeHtml(cat)}</span>
          <span class="cat-pct">${pct.toFixed(0)}% · ${fmt(amt)}</span>
        </div>
        <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%; background:${patternStyle(cat)}"></div></div>
      </div>
    `;
  }).join('');
}

function renderBudgets(){
  const wrap = document.getElementById('budgetList');
  const budgetEntries = Object.entries(state.budgets).filter(([,v]) => v > 0);
  if(budgetEntries.length === 0){
    wrap.innerHTML = '<p class="muted-note">No budgets set. Click Manage to set monthly limits.</p>';
    return;
  }
  const monthTxns = txnsForMonth(currentDate).filter(t=>t.type==='expense');
  const spentByCat = {};
  monthTxns.forEach(t=>{ spentByCat[t.category] = (spentByCat[t.category]||0) + t.amount; });

  wrap.innerHTML = budgetEntries.map(([cat, limit])=>{
    const spent = spentByCat[cat] || 0;
    const pct = Math.min(100, (spent/limit)*100);
    const over = spent > limit;
    return `
      <div class="budget-item ${over ? 'is-over' : ''}">
        <div class="budget-item-head">
          <span class="b-name"><span class="cat-swatch" style="background:${patternStyle(cat)}"></span>${escapeHtml(cat)}</span>
          <span class="b-amounts">${fmt(spent)} / ${fmt(limit)} ${over ? '<span class="over-flag">Over</span>' : ''}</span>
        </div>
        <div class="budget-track"><div class="budget-fill ${over?'over':''}" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('');
}

function renderInsights(){
  const list = document.getElementById('insightsList');
  const monthTxns = txnsForMonth(currentDate);
  const expenseTxns = monthTxns.filter(t=>t.type==='expense');
  const incomeTxns = monthTxns.filter(t=>t.type==='income');
  const income = incomeTxns.reduce((s,t)=>s+t.amount,0);
  const expense = expenseTxns.reduce((s,t)=>s+t.amount,0);

  const insights = [];

  if(monthTxns.length === 0){
    list.innerHTML = '<li class="muted-note">Insights appear once you log a few transactions.</li>';
    return;
  }

  // Top spending category
  if(expenseTxns.length){
    const totals = {};
    expenseTxns.forEach(t=>{ totals[t.category] = (totals[t.category]||0)+t.amount; });
    const [topCat, topAmt] = Object.entries(totals).sort((a,b)=>b[1]-a[1])[0];
    const pctOfSpend = expense > 0 ? (topAmt/expense*100).toFixed(0) : 0;
    insights.push(`<strong>${escapeHtml(topCat)}</strong> is your biggest expense this month at ${fmt(topAmt)} (${pctOfSpend}% of total spending).`);
  }

  // Savings rate
  if(income > 0){
    const rate = ((income-expense)/income*100);
    if(rate < 0){
      insights.push(`You spent <strong>${fmt(Math.abs(rate))}%</strong> more than you earned this month. Consider trimming discretionary categories.`);
    } else if(rate < 10){
      insights.push(`Savings rate is <strong>${rate.toFixed(0)}%</strong> — tight. Most planners suggest aiming for 20% or more.`);
    } else {
      insights.push(`You're saving <strong>${rate.toFixed(0)}%</strong> of income this month — solid pace.`);
    }
  } else if(expense > 0){
    insights.push(`No income logged yet this month, but <strong>${fmt(expense)}</strong> in expenses is recorded.`);
  }

  // Compare to previous month
  const prevTxns = txnsForMonth(prevMonthDate(currentDate)).filter(t=>t.type==='expense');
  const prevExpense = prevTxns.reduce((s,t)=>s+t.amount,0);
  if(prevExpense > 0 && expense > 0){
    const diff = ((expense - prevExpense)/prevExpense*100);
    if(Math.abs(diff) >= 5){
      const dir = diff > 0 ? 'up' : 'down';
      insights.push(`Spending is <strong>${dir} ${Math.abs(diff).toFixed(0)}%</strong> versus last month (${fmt(prevExpense)} → ${fmt(expense)}).`);
    } else {
      insights.push(`Spending is roughly flat versus last month, within ${Math.abs(diff).toFixed(0)}%.`);
    }
  }

  // Budget overage alerts
  const spentByCat = {};
  expenseTxns.forEach(t=>{ spentByCat[t.category] = (spentByCat[t.category]||0) + t.amount; });
  Object.entries(state.budgets).forEach(([cat, limit])=>{
    if(!limit) return;
    const spent = spentByCat[cat] || 0;
    if(spent > limit){
      insights.push(`<strong>${escapeHtml(cat)}</strong> is over budget: ${fmt(spent)} spent against a ${fmt(limit)} limit.`);
    } else if(spent > limit*0.85){
      insights.push(`<strong>${escapeHtml(cat)}</strong> is at ${((spent/limit)*100).toFixed(0)}% of its budget — close to the limit.`);
    }
  });

  // Largest single transaction
  if(expenseTxns.length){
    const largest = [...expenseTxns].sort((a,b)=>b.amount-a.amount)[0];
    insights.push(`Largest single expense: <strong>${escapeHtml(largest.desc)}</strong> at ${fmt(largest.amount)} (${escapeHtml(largest.category)}).`);
  }

  list.innerHTML = insights.map(i=>`<li>${i}</li>`).join('');
}

function escapeHtml(s){
  const div = document.createElement('div');
  div.textContent = s;
  return div.innerHTML;
}

// ---------------- Transaction modal ----------------
const txnModalOverlay = document.getElementById('txnModalOverlay');
const txnForm = document.getElementById('txnForm');
let currentTxnType = 'expense';

function populateCategorySelect(type){
  const sel = document.getElementById('txnCategory');
  const cats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  sel.innerHTML = cats.map(c=>`<option value="${c}">${c}</option>`).join('');
}

function openTxnModal(id=null){
  editingTxnId = id;
  const title = document.getElementById('txnModalTitle');
  const deleteBtn = document.getElementById('txnDeleteBtn');

  if(id){
    const t = state.transactions.find(x=>x.id===id);
    if(!t) return;
    title.textContent = 'Edit entry';
    deleteBtn.style.display = 'inline-block';
    setTxnType(t.type);
    document.getElementById('txnAmount').value = t.amount;
    document.getElementById('txnDesc').value = t.desc;
    populateCategorySelect(t.type);
    document.getElementById('txnCategory').value = t.category;
    document.getElementById('txnDate').value = t.date;
  } else {
    title.textContent = 'Add entry';
    deleteBtn.style.display = 'none';
    setTxnType('expense');
    txnForm.reset();
    populateCategorySelect('expense');
    document.getElementById('txnDate').value = todayISO();
  }
  txnModalOverlay.classList.add('open');
}

function closeTxnModal(){
  txnModalOverlay.classList.remove('open');
  editingTxnId = null;
}

function setTxnType(type){
  currentTxnType = type;
  document.querySelectorAll('#typeToggle .type-btn').forEach(b=>{
    b.classList.toggle('active', b.dataset.type === type);
  });
  populateCategorySelect(type);
}

document.querySelectorAll('#typeToggle .type-btn').forEach(btn=>{
  btn.addEventListener('click', ()=> setTxnType(btn.dataset.type));
});

document.getElementById('addTxnBtn').addEventListener('click', ()=> openTxnModal());
document.getElementById('txnModalClose').addEventListener('click', closeTxnModal);
txnModalOverlay.addEventListener('click', (e)=>{ if(e.target === txnModalOverlay) closeTxnModal(); });

txnForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const amount = parseFloat(document.getElementById('txnAmount').value);
  const desc = document.getElementById('txnDesc').value.trim();
  const category = document.getElementById('txnCategory').value;
  const date = document.getElementById('txnDate').value;

  if(!amount || amount <= 0 || !desc || !date) return;

  if(editingTxnId){
    const t = state.transactions.find(x=>x.id===editingTxnId);
    Object.assign(t, { type: currentTxnType, amount, desc, category, date });
  } else {
    state.transactions.push({ id: uid(), type: currentTxnType, amount, desc, category, date });
  }
  saveState();
  closeTxnModal();
  renderAll();
});

document.getElementById('txnDeleteBtn').addEventListener('click', ()=>{
  if(editingTxnId) deleteTxn(editingTxnId);
  closeTxnModal();
});

function deleteTxn(id){
  state.transactions = state.transactions.filter(t=>t.id!==id);
  saveState();
  renderAll();
}

// ---------------- Filter tabs ----------------
document.getElementById('filterTabs').addEventListener('click', (e)=>{
  const btn = e.target.closest('.tab');
  if(!btn) return;
  document.querySelectorAll('#filterTabs .tab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  currentFilter = btn.dataset.filter;
  renderRegister();
});

// ---------------- Month navigation ----------------
document.getElementById('prevMonth').addEventListener('click', ()=>{
  currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth()-1, 1);
  renderAll();
});
document.getElementById('nextMonth').addEventListener('click', ()=>{
  currentDate = new Date(currentDate.getFullYear(), currentDate.getMonth()+1, 1);
  renderAll();
});

// ---------------- Budget modal ----------------
const budgetModalOverlay = document.getElementById('budgetModalOverlay');

document.getElementById('manageBudgetsBtn').addEventListener('click', ()=>{
  const form = document.getElementById('budgetForm');
  form.innerHTML = EXPENSE_CATEGORIES.map(cat=>`
    <div class="budget-form-row">
      <span class="cat-name"><span class="cat-swatch" style="background:${patternStyle(cat)}"></span>${cat}</span>
      <input type="number" min="0" step="1" placeholder="0" data-cat="${cat}" value="${state.budgets[cat] || ''}">
    </div>
  `).join('');
  budgetModalOverlay.classList.add('open');
});

document.getElementById('budgetModalClose').addEventListener('click', ()=>{
  budgetModalOverlay.classList.remove('open');
});
budgetModalOverlay.addEventListener('click', (e)=>{ if(e.target === budgetModalOverlay) budgetModalOverlay.classList.remove('open'); });

document.getElementById('saveBudgetsBtn').addEventListener('click', ()=>{
  document.querySelectorAll('#budgetForm input').forEach(inp=>{
    const val = parseFloat(inp.value);
    state.budgets[inp.dataset.cat] = (val && val > 0) ? val : 0;
  });
  saveState();
  budgetModalOverlay.classList.remove('open');
  renderAll();
});

// ---------------- Export / Reset ----------------
document.getElementById('exportBtn').addEventListener('click', ()=>{
  const monthTxns = [...txnsForMonth(currentDate)].sort((a,b)=>a.date.localeCompare(b.date));
  const rows = [['Date','Type','Description','Category','Amount']];
  monthTxns.forEach(t=> rows.push([t.date, t.type, t.desc, t.category, t.amount.toFixed(2)]));
  const csv = rows.map(r => r.map(cell => `"${String(cell).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledger-${monthKey(currentDate)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

document.getElementById('resetBtn').addEventListener('click', ()=>{
  if(confirm('This clears every transaction and budget stored in this browser. Continue?')){
    state = defaultState();
    saveState();
    renderAll();
  }
});

// ---------------- Keyboard: close modals on Escape ----------------
document.addEventListener('keydown', (e)=>{
  if(e.key === 'Escape'){
    closeTxnModal();
    budgetModalOverlay.classList.remove('open');
  }
});

// ---------------- Seed sample data on first run ----------------
function seedIfEmpty(){
  if(state.transactions.length > 0) return;
  const y = currentDate.getFullYear(), m = String(currentDate.getMonth()+1).padStart(2,'0');
  const d = (day)=> `${y}-${m}-${String(day).padStart(2,'0')}`;
  state.transactions = [
    { id: uid(), type:'income', amount: 2500, desc:'Monthly salary', category:'Salary', date: d(1) },
    { id: uid(), type:'expense', amount: 650, desc:'Rent', category:'Rent & Housing', date: d(2) },
    { id: uid(), type:'expense', amount: 82.40, desc:'Grocery run', category:'Food & Dining', date: d(4) },
    { id: uid(), type:'expense', amount: 45, desc:'Fuel', category:'Transport', date: d(6) },
    { id: uid(), type:'expense', amount: 120, desc:'Electricity bill', category:'Utilities', date: d(8) },
    { id: uid(), type:'income', amount: 300, desc:'Freelance design work', category:'Freelance', date: d(10) },
    { id: uid(), type:'expense', amount: 60, desc:'Movie night', category:'Entertainment', date: d(12) },
    { id: uid(), type:'expense', amount: 95.50, desc:'New shoes', category:'Shopping', date: d(15) },
  ];
  state.budgets = {
    'Food & Dining': 400, 'Rent & Housing': 650, 'Transport': 150,
    'Utilities': 150, 'Entertainment': 100, 'Shopping': 150
  };
  saveState();
}

// ---------------- Init ----------------
seedIfEmpty();
renderAll();
