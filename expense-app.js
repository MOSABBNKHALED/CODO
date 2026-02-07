// نظام إدارة المصاريف
class ExpenseManager {
    constructor() {
        this.expenses = this.loadExpenses();
        this.currentFilter = 'all';
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setDefaultDate();
        this.updateUI();
        this.setupPWA();
    }

    loadExpenses() {
        const saved = localStorage.getItem('expenses');
        return saved ? JSON.parse(saved) : [];
    }

    saveExpenses() {
        localStorage.setItem('expenses', JSON.stringify(this.expenses));
    }

    addExpense(expense) {
        expense.id = Date.now();
        this.expenses.unshift(expense);
        this.saveExpenses();
        this.updateUI();
    }

    deleteExpense(id) {
        this.expenses = this.expenses.filter(e => e.id !== id);
        this.saveExpenses();
        this.updateUI();
    }

    getFilteredExpenses() {
        const now = new Date();
        const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        
        return this.expenses.filter(expense => {
            const expenseDate = new Date(expense.date);
            
            switch(this.currentFilter) {
                case 'today':
                    return expenseDate >= today;
                case 'week':
                    const weekAgo = new Date(today);
                    weekAgo.setDate(weekAgo.getDate() - 7);
                    return expenseDate >= weekAgo;
                case 'month':
                    return expenseDate.getMonth() === now.getMonth() && 
                           expenseDate.getFullYear() === now.getFullYear();
                default:
                    return true;
            }
        });
    }

    searchExpenses(query) {
        const filtered = this.getFilteredExpenses();
        if (!query) return filtered;
        
        query = query.toLowerCase();
        return filtered.filter(expense => 
            expense.description.toLowerCase().includes(query) ||
            expense.category.toLowerCase().includes(query)
        );
    }

    getTotalExpenses() {
        return this.expenses.reduce((sum, expense) => sum + parseFloat(expense.amount), 0);
    }

    getMonthExpenses() {
        const now = new Date();
        return this.expenses
            .filter(expense => {
                const expenseDate = new Date(expense.date);
                return expenseDate.getMonth() === now.getMonth() && 
                       expenseDate.getFullYear() === now.getFullYear();
            })
            .reduce((sum, expense) => sum + parseFloat(expense.amount), 0);
    }

    getCategoryStats() {
        const stats = {};
        this.expenses.forEach(expense => {
            if (!stats[expense.category]) {
                stats[expense.category] = 0;
            }
            stats[expense.category] += parseFloat(expense.amount);
        });
        
        const total = Object.values(stats).reduce((sum, val) => sum + val, 0);
        return Object.entries(stats)
            .map(([category, amount]) => ({
                category,
                amount,
                percentage: total > 0 ? (amount / total) * 100 : 0
            }))
            .sort((a, b) => b.amount - a.amount);
    }

    getDailyStats() {
        const stats = {};
        const days = 7;
        
        for (let i = 0; i < days; i++) {
            const date = new Date();
            date.setDate(date.getDate() - i);
            const dateStr = date.toISOString().split('T')[0];
            stats[dateStr] = 0;
        }
        
        this.expenses.forEach(expense => {
            if (stats.hasOwnProperty(expense.date)) {
                stats[expense.date] += parseFloat(expense.amount);
            }
        });
        
        return Object.entries(stats)
            .sort((a, b) => new Date(a[0]) - new Date(b[0]))
            .map(([date, amount]) => ({
                date,
                amount,
                label: new Date(date).toLocaleDateString('ar-SA', { weekday: 'short' })
            }));
    }

    setupEventListeners() {
        // Form submission
        document.getElementById('expense-form').addEventListener('submit', (e) => {
            e.preventDefault();
            
            const expense = {
                amount: document.getElementById('amount').value,
                category: document.getElementById('category').value,
                description: document.getElementById('description').value,
                date: document.getElementById('date').value
            };
            
            this.addExpense(expense);
            e.target.reset();
            this.setDefaultDate();
            this.showNotification('✅ تم حفظ المصروف بنجاح');
            
            // Switch to list tab
            this.switchTab('list');
        });

        // Tabs
        document.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
                this.switchTab(tab.dataset.tab);
            });
        });

        // Search
        document.getElementById('search').addEventListener('input', (e) => {
            this.renderExpensesList(this.searchExpenses(e.target.value));
        });

        // Filters
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.currentFilter = btn.dataset.filter;
                this.renderExpensesList(this.getFilteredExpenses());
            });
        });

        // Export
        document.getElementById('export-btn').addEventListener('click', () => {
            this.exportToExcel();
        });
    }

    switchTab(tabName) {
        document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
        document.getElementById(`${tabName}-tab`).classList.add('active');
        
        if (tabName === 'stats') {
            this.renderStats();
        }
    }

    setDefaultDate() {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('date').value = today;
    }

    updateUI() {
        this.updateSummary();
        this.renderExpensesList(this.getFilteredExpenses());
    }

    updateSummary() {
        const total = this.getTotalExpenses();
        const month = this.getMonthExpenses();
        
        document.getElementById('total-expenses').textContent = `${total.toFixed(2)} ر.س`;
        document.getElementById('month-expenses').textContent = `${month.toFixed(2)} ر.س`;
    }

    renderExpensesList(expenses) {
        const list = document.getElementById('expenses-list');
        
        if (expenses.length === 0) {
            list.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <p>لا توجد مصاريف</p>
                </div>
            `;
            return;
        }
        
        list.innerHTML = expenses.map(expense => `
            <div class="expense-item">
                <span class="expense-category">${this.getCategoryIcon(expense.category)}</span>
                <div class="expense-info">
                    <div class="expense-description">${expense.description}</div>
                    <div class="expense-date">${this.formatDate(expense.date)} • ${expense.category}</div>
                </div>
                <div class="expense-amount">${parseFloat(expense.amount).toFixed(2)} ر.س</div>
                <button class="expense-delete" onclick="expenseManager.deleteExpense(${expense.id})">🗑️</button>
            </div>
        `).join('');
    }

    renderStats() {
        // Category stats
        const categoryStats = this.getCategoryStats();
        const categoryContainer = document.getElementById('category-stats');
        
        if (categoryStats.length === 0) {
            categoryContainer.innerHTML = '<div class="empty-state"><p>لا توجد بيانات</p></div>';
        } else {
            categoryContainer.innerHTML = categoryStats.map(stat => `
                <div class="category-stat">
                    <div class="category-header">
                        <span class="category-name">${this.getCategoryIcon(stat.category)} ${stat.category}</span>
                        <span class="category-amount">${stat.amount.toFixed(2)} ر.س</span>
                    </div>
                    <div class="category-bar">
                        <div class="category-bar-fill" style="width: ${stat.percentage}%"></div>
                    </div>
                </div>
            `).join('');
        }
        
        // Daily chart
        const dailyStats = this.getDailyStats();
        const maxAmount = Math.max(...dailyStats.map(d => d.amount), 1);
        const chartContainer = document.getElementById('daily-chart');
        
        chartContainer.innerHTML = dailyStats.map(stat => {
            const height = (stat.amount / maxAmount) * 100;
            return `
                <div class="daily-bar" style="height: ${height}%">
                    <div class="daily-value">${stat.amount.toFixed(0)}</div>
                    <div class="daily-label">${stat.label}</div>
                </div>
            `;
        }).join('');
    }

    getCategoryIcon(category) {
        const icons = {
            'طعام': '🍔',
            'مواصلات': '🚗',
            'فواتير': '💡',
            'ترفيه': '🎮',
            'صحة': '💊',
            'تسوق': '🛒',
            'تعليم': '📚',
            'أخرى': '📦'
        };
        return icons[category] || '📦';
    }

    formatDate(dateStr) {
        const date = new Date(dateStr);
        return date.toLocaleDateString('ar-SA', { 
            year: 'numeric', 
            month: 'short', 
            day: 'numeric' 
        });
    }

    showNotification(message) {
        // Simple notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 80px;
            left: 50%;
            transform: translateX(-50%);
            background: #4CAF50;
            color: white;
            padding: 15px 30px;
            border-radius: 8px;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
            z-index: 1000;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    exportToExcel() {
        if (this.expenses.length === 0) {
            this.showNotification('⚠️ لا توجد مصاريف للتصدير');
            return;
        }

        // Create CSV content
        let csv = 'التاريخ,التصنيف,الوصف,المبلغ\n';
        this.expenses.forEach(expense => {
            csv += `${expense.date},${expense.category},${expense.description},${expense.amount}\n`;
        });

        // Add summary
        csv += `\n\nإجمالي المصاريف,,,${this.getTotalExpenses().toFixed(2)}\n`;
        csv += `مصاريف هذا الشهر,,,${this.getMonthExpenses().toFixed(2)}\n`;

        // Download
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', `مصاريفي_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        
        this.showNotification('✅ تم تصدير الملف بنجاح');
    }

    setupPWA() {
        // Register service worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js').catch(() => {});
        }

        // Install prompt
        let deferredPrompt;
        const installBtn = document.getElementById('install-btn');

        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            deferredPrompt = e;
            installBtn.classList.remove('hidden');
        });

        installBtn.addEventListener('click', async () => {
            if (deferredPrompt) {
                deferredPrompt.prompt();
                const { outcome } = await deferredPrompt.userChoice;
                if (outcome === 'accepted') {
                    this.showNotification('✅ تم تنزيل التطبيق بنجاح');
                }
                deferredPrompt = null;
                installBtn.classList.add('hidden');
            }
        });
    }
}

// Initialize app
const expenseManager = new ExpenseManager();
