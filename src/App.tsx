import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Download,
  Ellipsis,
  LayoutDashboard,
  ListFilter,
  Menu,
  Plus,
  Search,
  Settings2,
  Tag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import type { CSSProperties } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useLocalStorage } from './hooks/useLocalStorage'
import { formatCurrency } from './utils/currency'
import './App.css'

type Expense = {
  id: string
  amount: number
  categoryId: string
  date: string
  note: string
}

type Category = {
  id: string
  name: string
  color: string
}

type View = 'Dashboard' | 'Transactions' | 'Analytics' | 'Categories'

const initialCategories: Category[] = [
  { id: 'food', name: 'Food', color: '#8F3D76' },
  { id: 'transport', name: 'Transport', color: '#F2A07B' },
  { id: 'bills', name: 'Bills', color: '#6A2B55' },
  { id: 'shopping', name: 'Shopping', color: '#3E1637' },
  { id: 'entertainment', name: 'Entertainment', color: '#F2A07B' },
  { id: 'other', name: 'Other', color: '#6A2B55' },
]

const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const appStartDate = new Date()
const categoryDeleteBlockedMessage = 'This category cannot be deleted because it is currently used by existing transactions.'
const daysInMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
const today = () => {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
const monthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
const displayDate = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

function App() {
  const [expenses, setExpenses] = useLocalStorage<Expense[]>('outflow-expenses', [])
  const [categories, setCategories] = useLocalStorage<Category[]>('outflow-categories', initialCategories)
  const [view, setView] = useState<View>('Dashboard')
  const [month, setMonth] = useState(monthKey(appStartDate))
  const [expenseModal, setExpenseModal] = useState(false)
  const [categoryModal, setCategoryModal] = useState<Category | null | undefined>(undefined)
  const [notice, setNotice] = useState<{ message: string; type: 'success' | 'error' } | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')

  const categoryMap = useMemo(() => new Map(categories.map((category) => [category.id, category])), [categories])
  const selectedMonth = useMemo(() => {
    const [year, value] = month.split('-').map(Number)
    return new Date(year, value - 1, 1)
  }, [month])
  const previousMonth = useMemo(() => new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1), [selectedMonth])
  const currentExpenses = useMemo(() => expenses.filter((expense) => expense.date.startsWith(month)), [expenses, month])
  const previousExpenses = useMemo(() => expenses.filter((expense) => expense.date.startsWith(monthKey(previousMonth))), [expenses, previousMonth])
  const currentTotal = currentExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const previousTotal = previousExpenses.reduce((sum, expense) => sum + expense.amount, 0)
  const percentChange = previousTotal === 0 ? null : ((currentTotal - previousTotal) / previousTotal) * 100
  const daysElapsed = month === monthKey(appStartDate) ? appStartDate.getDate() : daysInMonth(selectedMonth)
  const latestExpenses = [...expenses].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id))
  const visibleExpenses = latestExpenses.filter((expense) => {
    const categoryName = categoryMap.get(expense.categoryId)?.name ?? 'Unknown category'
    const query = search.trim().toLowerCase()
    return !query || categoryName.toLowerCase().includes(query) || expense.note.toLowerCase().includes(query)
  })
  const monthLabel = selectedMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

  const announce = (message: string, type: 'success' | 'error' = 'success') => {
    setNotice({ message, type })
    window.setTimeout(() => setNotice(null), 3200)
  }

  const addExpense = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const amount = Number(formData.get('amount'))
    const categoryId = String(formData.get('category'))
    const date = String(formData.get('date'))
    const note = String(formData.get('note') ?? '').trim()
    if (!Number.isFinite(amount) || amount <= 0) {
      announce('Enter an amount greater than zero.', 'error')
      return
    }
    if (!categories.some((category) => category.id === categoryId)) {
      announce('Choose a valid category.', 'error')
      return
    }
    if (note.length > 120) {
      announce('Notes can be up to 120 characters.', 'error')
      return
    }
    setExpenses((items) => [...items, { id: createId(), amount, categoryId, date, note }])
    setExpenseModal(false)
    announce('Expense added successfully.')
  }

  const deleteExpense = (expense: Expense) => {
    if (!window.confirm(`Delete this ${formatCurrency(expense.amount)} expense? This action cannot be undone.`)) return
    setExpenses((items) => items.filter((item) => item.id !== expense.id))
    announce('Expense deleted.')
  }

  const saveCategory = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const name = String(formData.get('name')).trim()
    const color = String(formData.get('color'))
    if (!name) {
      announce('Category name is required.', 'error')
      return
    }
    if (categoryModal) {
      if (categories.some((category) => category.id !== categoryModal.id && category.name.toLowerCase() === name.toLowerCase())) {
        announce('A category with that name already exists.', 'error')
        return
      }
      setCategories((items) => items.map((item) => item.id === categoryModal.id ? { ...item, name, color } : item))
      announce('Category updated.')
    } else {
      if (categories.some((category) => category.name.toLowerCase() === name.toLowerCase())) {
        announce('A category with that name already exists.', 'error')
        return
      }
      setCategories((items) => [...items, { id: createId(), name, color }])
      announce('Category added.')
    }
    setCategoryModal(undefined)
  }

  const deleteCategory = (category: Category) => {
    const transactionCount = expenses.filter((expense) => expense.categoryId === category.id).length
    if (transactionCount > 0) {
      announce(`${categoryDeleteBlockedMessage} ${transactionCount} ${transactionCount === 1 ? 'transaction uses' : 'transactions use'} this category.`, 'error')
      return
    }
    if (!window.confirm(`Delete the "${category.name}" category?`)) return
    setCategories((items) => items.filter((item) => item.id !== category.id))
    announce('Category deleted.')
  }

  const exportCsv = () => {
    const rows = [
      ['Date', 'Amount', 'Category', 'Note'],
      ...latestExpenses.map((expense) => [
        expense.date,
        expense.amount.toFixed(2),
        categoryMap.get(expense.categoryId)?.name ?? 'Unknown category',
        expense.note,
      ]),
    ]
    const csv = rows.map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `outflow-expenses-${today()}.csv`
    link.click()
    URL.revokeObjectURL(url)
    announce(`Exported ${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} to CSV.`)
  }

  const categoryData = categories.map((category) => ({
    name: category.name,
    value: currentExpenses.filter((expense) => expense.categoryId === category.id).reduce((sum, expense) => sum + expense.amount, 0),
    color: category.color,
  })).filter((item) => item.value > 0)
  const trendData = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 5 + index, 1)
    const key = monthKey(date)
    return {
      month: monthNames[date.getMonth()],
      total: expenses.filter((expense) => expense.date.startsWith(key)).reduce((sum, expense) => sum + expense.amount, 0),
      active: key === month,
    }
  })

  const navItems: { label: View; icon: typeof LayoutDashboard }[] = [
    { label: 'Dashboard', icon: LayoutDashboard },
    { label: 'Transactions', icon: Wallet },
    { label: 'Analytics', icon: BarChart3 },
    { label: 'Categories', icon: Tag },
  ]

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); setView('Dashboard') }}>
          <span className="brand-mark">O</span>
          <span className="brand-name">OUT<span>flow</span></span>
        </a>
        <div className="brand-tagline">Track Better. Spend Smarter.</div>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-item ${view === label ? 'active' : ''}`} onClick={() => { setView(label); setSidebarOpen(false) }}>
              <Icon size={18} strokeWidth={1.8} /><span>{label}</span>
              {label === 'Transactions' && expenses.length > 0 && <span className="nav-count">{expenses.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <span className="note-spark">✳</span>
            <p>A little awareness goes a long way.</p>
            <span>Keep your goals in sight.</span>
          </div>
          <button className="profile-button" onClick={() => announce('Your spending data is stored privately on this device.')}>
            <span className="avatar">O</span>
            <span className="profile-copy"><strong>My workspace</strong><small>Personal account</small></span>
            <Ellipsis size={19} />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setSidebarOpen(!sidebarOpen)}><Menu size={20} /></button>
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{view}</strong></div>
          <div className="topbar-actions">
            <span className="today-label"><CalendarDays size={15} />{appStartDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</span>
            <button className="icon-button help-button" aria-label="About OUTflow" onClick={() => announce('OUTflow keeps your expenses private and saves them on this device.')}><CircleHelp size={18} /></button>
            <span className="top-avatar">O</span>
          </div>
        </header>

        <div className="page-content">
          {view === 'Dashboard' && (
            <>
              <section className="page-heading heading-row">
                <div>
                  <p className="eyebrow">{appStartDate.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase()}</p>
                  <h1>Your money, <em>in focus.</em></h1>
                  <p className="heading-subtitle">A little clarity for every dollar you spend.</p>
                </div>
                <button className="primary-button" onClick={() => setExpenseModal(true)}><Plus size={18} /> Add expense</button>
              </section>

              <section className="stats-grid" aria-label="Monthly overview">
                <StatCard label="Total spent" value={formatCurrency(currentTotal)} icon={<Wallet size={18} />} tone="plum"
                  detail={percentChange === null ? (currentTotal > 0 ? 'No spend last month' : 'Your month starts here') : `${Math.abs(percentChange).toFixed(1)}% ${percentChange > 0 ? 'more' : 'less'} than last month`}
                  trend={percentChange === null ? 'neutral' : percentChange > 0 ? 'up' : 'down'} />
                <StatCard label="Transactions" value={String(currentExpenses.length).padStart(2, '0')} icon={<ListFilter size={18} />} tone="peach"
                  detail={currentExpenses.length === 0 ? 'No expenses recorded yet' : `In ${monthLabel}`} />
                <StatCard label="Daily average" value={formatCurrency(currentTotal / Math.max(daysElapsed, 1))} icon={<BarChart3 size={18} />} tone="mauve"
                  detail="Based on days elapsed" />
              </section>

              <section className="dashboard-grid">
                <article className="panel trend-panel">
                  <div className="panel-heading">
                    <div><p className="eyebrow">YOUR SPENDING</p><h2>Monthly overview</h2></div>
                    <MonthPicker month={month} onChange={setMonth} />
                  </div>
                  <div className="overview-total">
                    <strong>{formatCurrency(currentTotal)}</strong>
                    <span className={`comparison ${percentChange !== null && percentChange > 0 ? 'comparison-up' : ''}`}>
                      {percentChange !== null && (percentChange > 0 ? <ArrowUpRight size={15} /> : <ArrowDownRight size={15} />)}
                      {percentChange === null ? 'No previous month data' : `${Math.abs(percentChange).toFixed(1)}% vs previous month`}
                    </span>
                  </div>
                  <TrendChart data={trendData} />
                </article>
                <article className="panel category-panel">
                  <div className="panel-heading">
                    <div><p className="eyebrow">WHERE IT GOES</p><h2>By category</h2></div>
                    <button className="text-button" onClick={() => setView('Categories')}>View all <ChevronRight size={15} /></button>
                  </div>
                  <CategoryChart data={categoryData} total={currentTotal} />
                  <div className="category-legend">
                    {categoryData.length ? categoryData.slice(0, 4).map((item) => (
                      <div className="legend-row" key={item.name}><span className="legend-dot" style={{ backgroundColor: item.color }} /><span>{item.name}</span><strong>{formatCurrency(item.value)}</strong></div>
                    )) : <p className="empty-inline">Your category breakdown will appear here.</p>}
                  </div>
                </article>
              </section>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div><p className="eyebrow">THE LATEST</p><h2>Recent transactions</h2></div>
                  <button className="text-button" onClick={() => setView('Transactions')}>All transactions <ChevronRight size={15} /></button>
                </div>
                {latestExpenses.length ? (
                  <div className="transaction-list">
                    {latestExpenses.slice(0, 5).map((expense) => <TransactionRow key={expense.id} expense={expense} category={categoryMap.get(expense.categoryId)} />)}
                  </div>
                ) : <EmptyState icon={<Wallet size={21} />} title="A fresh start" message="Your expenses will show up here once you add your first one." action={<button className="text-button" onClick={() => setExpenseModal(true)}>Add your first expense <Plus size={15} /></button>} />}
              </section>
              <footer className="page-footer"><span>OUTflow · Track Better. Spend Smarter.</span><span>Your data stays on this device.</span></footer>
            </>
          )}

          {view === 'Transactions' && (
            <>
              <section className="page-heading heading-row">
                <div><p className="eyebrow">YOUR MONEY, ACCOUNTED FOR</p><h1>All <em>transactions.</em></h1><p className="heading-subtitle">Every expense, in one clear view.</p></div>
                <button className="primary-button" onClick={() => setExpenseModal(true)}><Plus size={18} /> Add expense</button>
              </section>
              <section className="panel transactions-page-panel">
                <div className="panel-heading transaction-tools">
                  <div><p className="eyebrow">YOUR ACTIVITY</p><h2>{expenses.length} {expenses.length === 1 ? 'transaction' : 'transactions'}</h2></div>
                  <div className="table-actions">
                    <label className="search-box"><Search size={16} /><input aria-label="Search transactions" placeholder="Search expenses" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
                    <button className="secondary-button" onClick={exportCsv}><Download size={16} /> Export CSV</button>
                  </div>
                </div>
                {visibleExpenses.length ? <TransactionTable expenses={visibleExpenses} categoryMap={categoryMap} onDelete={deleteExpense} /> :
                  <EmptyState icon={<Search size={21} />} title={search ? 'Nothing matched that search' : 'No transactions yet'} message={search ? 'Try another category or note.' : 'Add an expense to start building your history.'} action={!search ? <button className="text-button" onClick={() => setExpenseModal(true)}>Add an expense <Plus size={15} /></button> : undefined} />}
              </section>
              <footer className="page-footer"><span>Expenses are sorted newest first.</span><span>{visibleExpenses.length} shown</span></footer>
            </>
          )}

          {view === 'Analytics' && (
            <>
              <section className="page-heading heading-row">
                <div><p className="eyebrow">THE BIGGER PICTURE</p><h1>Spending <em>insights.</em></h1><p className="heading-subtitle">See the patterns behind your everyday choices.</p></div>
                <MonthPicker month={month} onChange={setMonth} />
              </section>
              <section className="stats-grid analytics-stats">
                <StatCard label={`${monthLabel} total`} value={formatCurrency(currentTotal)} icon={<Wallet size={18} />} tone="plum" detail="Selected month" />
                <StatCard label="Previous month" value={formatCurrency(previousTotal)} icon={<CalendarDays size={18} />} tone="peach" detail={previousMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })} />
                <StatCard label="Change" value={percentChange === null ? '—' : `${percentChange > 0 ? '+' : ''}${percentChange.toFixed(1)}%`} icon={percentChange !== null && percentChange > 0 ? <ArrowUpRight size={18} /> : <ArrowDownRight size={18} />} tone="mauve" detail={percentChange === null ? 'Not enough data to compare' : 'Compared to previous month'} trend={percentChange === null ? 'neutral' : percentChange > 0 ? 'up' : 'down'} />
              </section>
              <section className="dashboard-grid analytics-grid">
                <article className="panel trend-panel">
                  <div className="panel-heading"><div><p className="eyebrow">SIX-MONTH VIEW</p><h2>Spending over time</h2></div><span className="panel-period">Last 6 months</span></div>
                  <TrendChart data={trendData} tall />
                </article>
                <article className="panel category-panel">
                  <div className="panel-heading"><div><p className="eyebrow">THIS MONTH</p><h2>Category breakdown</h2></div></div>
                  <CategoryChart data={categoryData} total={currentTotal} />
                  <div className="category-legend analytics-legend">
                    {categoryData.length ? categoryData.map((item) => <div className="legend-row" key={item.name}><span className="legend-dot" style={{ backgroundColor: item.color }} /><span>{item.name}</span><strong>{formatCurrency(item.value)}</strong></div>) : <p className="empty-inline">Add expenses to see your breakdown.</p>}
                  </div>
                </article>
              </section>
              <footer className="page-footer"><span>Insights update as you add expenses.</span><span>OUTflow · Track Better. Spend Smarter.</span></footer>
            </>
          )}

          {view === 'Categories' && (
            <>
              <section className="page-heading heading-row">
                <div><p className="eyebrow">MAKE IT YOURS</p><h1>Spending <em>categories.</em></h1><p className="heading-subtitle">Organize expenses in a way that feels right to you.</p></div>
                <button className="primary-button" onClick={() => setCategoryModal(null)}><Plus size={18} /> New category</button>
              </section>
              <section className="panel categories-panel">
                <div className="panel-heading"><div><p className="eyebrow">YOUR ORGANIZATION</p><h2>{categories.length} categories</h2></div><span className="panel-period">Used to sort your expenses</span></div>
                <div className="category-cards">
                  {categories.map((category) => {
                    const categoryExpenses = expenses.filter((expense) => expense.categoryId === category.id)
                    const transactionCount = categoryExpenses.length
                    const used = transactionCount > 0
                    const total = categoryExpenses.reduce((sum, expense) => sum + expense.amount, 0)
                    return <article className="category-card" key={category.id}>
                      <div className="category-card-top"><span className="category-color" style={{ backgroundColor: category.color }}><Tag size={18} /></span><button className="icon-button category-edit" aria-label={`Edit ${category.name}`} onClick={() => setCategoryModal(category)}><Settings2 size={17} /></button></div>
                      <h3>{category.name}</h3><p>{used ? `${transactionCount} ${transactionCount === 1 ? 'transaction' : 'transactions'} · ${formatCurrency(total)}` : 'No expenses yet'}</p>
                      <button className="category-delete" disabled={used} aria-label={used ? `Cannot delete ${category.name}; used by ${transactionCount} ${transactionCount === 1 ? 'transaction' : 'transactions'}` : `Delete ${category.name}`} title={used ? `${categoryDeleteBlockedMessage} Used by ${transactionCount} ${transactionCount === 1 ? 'transaction' : 'transactions'}.` : `Delete ${category.name}`} onClick={() => deleteCategory(category)}><Trash2 size={14} />{used ? 'Delete unavailable' : 'Delete category'}</button>
                      {used && <p className="category-delete-reason" role="note">{categoryDeleteBlockedMessage} Used by {transactionCount} {transactionCount === 1 ? 'transaction' : 'transactions'}.</p>}
                    </article>
                  })}
                  {!categories.length && <EmptyState icon={<Tag size={21} />} title="No categories yet" message="Create a category to organize future expenses." action={<button className="text-button" onClick={() => setCategoryModal(null)}>Create category <Plus size={15} /></button>} />}
                </div>
              </section>
              <footer className="page-footer"><span>Categories in use are protected from deletion.</span><span>Changes save automatically.</span></footer>
            </>
          )}
        </div>
      </main>

      {sidebarOpen && <button className="sidebar-scrim" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />}
      {expenseModal && <Modal title="Add an expense" subtitle="Keep track of where it goes." onClose={() => setExpenseModal(false)}>
        <form className="form-stack" onSubmit={addExpense}>
          <label className="field-label">Amount <span className="required">*</span><div className="amount-input"><span>₹</span><input name="amount" type="number" min="0.01" step="0.01" placeholder="0.00" autoFocus required /></div></label>
          <label className="field-label">Category <span className="required">*</span><span className="select-wrap"><select name="category" required defaultValue=""><option value="" disabled>Select a category</option>{categories.map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}</select><ChevronDown size={16} /></span></label>
          <label className="field-label">Date <span className="required">*</span><input className="text-input" name="date" type="date" defaultValue={today()} required /></label>
          <label className="field-label">Note <span className="optional">(optional)</span><textarea className="text-input note-input" name="note" maxLength={120} rows={3} placeholder="What was this expense for?" /></label>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setExpenseModal(false)}>Cancel</button><button type="submit" className="primary-button"><Check size={17} /> Save expense</button></div>
        </form>
      </Modal>}
      {categoryModal !== undefined && <Modal title={categoryModal ? 'Edit category' : 'New category'} subtitle={categoryModal ? 'Update the name or color.' : 'Give your expenses a new home.'} onClose={() => setCategoryModal(undefined)}>
        <form className="form-stack" onSubmit={saveCategory}>
          <label className="field-label">Category name <span className="required">*</span><input className="text-input" name="name" defaultValue={categoryModal?.name ?? ''} maxLength={32} placeholder="e.g. Wellness" autoFocus required /></label>
          <label className="field-label">Category color <span className="color-picker-wrap"><input aria-label="Choose category color" type="color" name="color" defaultValue={categoryModal?.color ?? '#8F3D76'} /><span>{categoryModal?.color ?? '#8F3D76'}</span></span></label>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setCategoryModal(undefined)}>Cancel</button><button type="submit" className="primary-button"><Check size={17} /> {categoryModal ? 'Save changes' : 'Create category'}</button></div>
        </form>
      </Modal>}
      {notice && <div className={`toast ${notice.type}`} role="status"><span className="toast-icon">{notice.type === 'success' ? <Check size={16} /> : <X size={16} />}</span>{notice.message}<button aria-label="Dismiss notification" onClick={() => setNotice(null)}><X size={15} /></button></div>}
    </div>
  )
}

function StatCard({ label, value, icon, tone, detail, trend = 'neutral' }: { label: string; value: string; icon: ReactNode; tone: string; detail: string; trend?: 'up' | 'down' | 'neutral' }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className={`stat-detail ${trend === 'up' ? 'detail-up' : trend === 'down' ? 'detail-down' : ''}`}>{trend !== 'neutral' && (trend === 'up' ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />)}{detail}</div><span className="stat-decoration" /></article>
}

function MonthPicker({ month, onChange }: { month: string; onChange: (month: string) => void }) {
  return <label className="month-picker"><CalendarDays size={15} /><input aria-label="Select month" type="month" value={month} onChange={(event) => event.target.value && onChange(event.target.value)} /><ChevronDown size={14} /></label>
}

function TrendChart({ data, tall = false }: { data: { month: string; total: number; active?: boolean }[]; tall?: boolean }) {
  const hasData = data.some((item) => item.total > 0)
  if (!hasData) return <div className={`chart-empty ${tall ? 'chart-empty-tall' : ''}`}><BarChart3 size={24} /><span>No spending to chart yet</span><small>Add expenses to see your monthly trend.</small></div>
  return <div className={`trend-chart ${tall ? 'trend-chart-tall' : ''}`}><ResponsiveContainer width="100%" height="100%">
    <BarChart data={data} margin={{ top: 16, right: 4, left: -19, bottom: 0 }} barCategoryGap="34%">
      <CartesianGrid vertical={false} stroke="#F1E8E4" strokeDasharray="3 5" />
      <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#9C8B96', fontSize: 11 }} dy={10} />
      <YAxis axisLine={false} tickLine={false} tick={{ fill: '#9C8B96', fontSize: 10 }} tickFormatter={(value: number) => formatCurrency(value)} width={64} />
      <Tooltip cursor={{ fill: '#FFF0E8', opacity: 0.6 }} contentStyle={{ border: '1px solid #F1E8E4', borderRadius: 12, boxShadow: '0 6px 20px #3E163714', fontSize: 12 }} formatter={(value) => [formatCurrency(Number(value)), 'Spent']} />
      <Bar dataKey="total" radius={[6, 6, 2, 2]} maxBarSize={38}>{data.map((entry) => <Cell key={entry.month} fill={entry.active ? '#8F3D76' : '#E5C5D8'} />)}</Bar>
    </BarChart>
  </ResponsiveContainer></div>
}

function CategoryChart({ data, total }: { data: { name: string; value: number; color: string }[]; total: number }) {
  if (!data.length) return <div className="donut-empty"><div className="empty-donut"><span>{formatCurrency(0)}</span><small>total</small></div><p>Add an expense to see<br />your spending mix.</p></div>
  return <div className="donut-wrap"><div className="donut-chart"><ResponsiveContainer width="100%" height="100%">
    <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius="72%" outerRadius="95%" paddingAngle={4} stroke="none" cornerRadius={4}>{data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip formatter={(value) => formatCurrency(Number(value))} contentStyle={{ border: '1px solid #F1E8E4', borderRadius: 12, boxShadow: '0 6px 20px #3E163714', fontSize: 12 }} /></PieChart>
  </ResponsiveContainer><div className="donut-center"><small>TOTAL SPENT</small><strong>{formatCurrency(total)}</strong></div></div></div>
}

function TransactionRow({ expense, category }: { expense: Expense; category?: Category }) {
  return <div className="transaction-row"><span className="transaction-symbol" style={{ color: category?.color, backgroundColor: `${category?.color ?? '#8F3D76'}18` }}><Tag size={17} /></span><span className="transaction-description"><strong>{expense.note || category?.name || 'Expense'}</strong><small>{category?.name ?? 'Unknown category'} · {displayDate(expense.date)}</small></span><strong className="transaction-amount">−{formatCurrency(expense.amount)}</strong></div>
}

function TransactionTable({ expenses, categoryMap, onDelete }: { expenses: Expense[]; categoryMap: Map<string, Category>; onDelete: (expense: Expense) => void }) {
  return <div className="table-scroll"><table className="expense-table"><thead><tr><th>Transaction</th><th>Category</th><th>Date</th><th className="amount-column">Amount</th><th aria-label="Actions" /></tr></thead><tbody>
    {expenses.map((expense) => {
      const category = categoryMap.get(expense.categoryId)
      return <tr key={expense.id}><td><div className="table-transaction"><span className="transaction-symbol" style={{ color: category?.color, backgroundColor: `${category?.color ?? '#8F3D76'}18` }}><Tag size={16} /></span><span><strong>{expense.note || category?.name || 'Expense'}</strong><small>Expense</small></span></div></td><td><span className="category-pill" style={{ '--category-color': category?.color ?? '#8F3D76' } as CSSProperties}>{category?.name ?? 'Unknown'}</span></td><td className="date-cell">{displayDate(expense.date)}</td><td className="amount-cell">−{formatCurrency(expense.amount)}</td><td><button className="delete-button" aria-label={`Delete ${expense.note || category?.name || 'expense'}`} onClick={() => onDelete(expense)}><Trash2 size={16} /></button></td></tr>
    })}
  </tbody></table></div>
}

function EmptyState({ icon, title, message, action }: { icon: ReactNode; title: string; message: string; action?: ReactNode }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><h3>{title}</h3><p>{message}</p>{action}</div>
}

function Modal({ title, subtitle, onClose, children }: { title: string; subtitle: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
    <div className="modal-heading"><div><h2 id="modal-title">{title}</h2><p>{subtitle}</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
    {children}
  </section></div>
}

export default App
