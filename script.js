// Kuromi Period Tracker JavaScript
class PeriodTracker {
    constructor() {
        this.currentDate = new Date();
        this.selectedDate = null;
        this.data = this.loadData();
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.setupTabs();
        this.setupSymptomDate();
        this.checkFirstTimeUser();
    }

    loadData() {
        const saved = localStorage.getItem('kuromiPeriodData');
        if (saved) {
            const data = JSON.parse(saved);
            // Convert date strings back to Date objects
            if (data.periods) {
                data.periods = data.periods.map(period => ({
                    ...period,
                    startDate: new Date(period.startDate),
                    endDate: period.endDate ? new Date(period.endDate) : null
                }));
            }
            return data;
        }
        return {
            periods: [],
            symptoms: {},
            cycleLength: 28,
            periodLength: 5
        };
    }

    saveData() {
        localStorage.setItem('kuromiPeriodData', JSON.stringify(this.data));
    }

    setupEventListeners() {
        // Calendar navigation
        document.getElementById('prevMonth').addEventListener('click', () => {
            this.currentDate.setMonth(this.currentDate.getMonth() - 1);
            this.renderCalendar();
        });

        document.getElementById('nextMonth').addEventListener('click', () => {
            this.currentDate.setMonth(this.currentDate.getMonth() + 1);
            this.renderCalendar();
        });

        // Quick actions
        document.getElementById('markPeriodBtn').addEventListener('click', () => {
            this.markPeriodToday();
        });

        document.getElementById('addSymptomsBtn').addEventListener('click', () => {
            this.switchToTab('symptoms');
        });

        // Modal events
        document.getElementById('closePeriodModal').addEventListener('click', () => {
            this.closePeriodModal();
        });

        document.getElementById('cancelPeriod').addEventListener('click', () => {
            this.closePeriodModal();
        });

        document.getElementById('confirmPeriod').addEventListener('click', () => {
            this.confirmPeriodMark();
        });

        // Symptoms
        document.getElementById('saveSymptoms').addEventListener('click', () => {
            this.saveSymptoms();
        });

        // Symptom buttons
        document.querySelectorAll('.symptom-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                btn.classList.toggle('selected');
            });
        });

        // Setup modal events
        document.getElementById('completeSetup').addEventListener('click', () => {
            this.completeSetup();
        });

        // Setup option buttons
        document.querySelectorAll('.cycle-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.cycle-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                document.getElementById('customCycle').value = '';
            });
        });

        document.querySelectorAll('.period-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.period-btn').forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
            });
        });

        document.getElementById('customCycle').addEventListener('input', () => {
            document.querySelectorAll('.cycle-btn').forEach(b => b.classList.remove('selected'));
        });
    }

    setupTabs() {
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const tabName = btn.dataset.tab;
                this.switchToTab(tabName);
            });
        });
    }

    switchToTab(tabName) {
        // Update tab buttons
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

        // Update tab content
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });
        document.getElementById(tabName).classList.add('active');

        if (tabName === 'stats') {
            this.updateStats();
        }
    }

    setupSymptomDate() {
        const today = new Date().toISOString().split('T')[0];
        document.getElementById('symptomDate').value = today;
    }

    renderCalendar() {
        const year = this.currentDate.getFullYear();
        const month = this.currentDate.getMonth();
        
        // Update month header
        const monthNames = [
            'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
            'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
        ];
        document.getElementById('currentMonth').textContent = `${monthNames[month]} ${year}`;

        // Clear calendar grid
        const grid = document.getElementById('calendarGrid');
        grid.innerHTML = '';

        // Add day headers
        const dayHeaders = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
        dayHeaders.forEach(day => {
            const dayHeader = document.createElement('div');
            dayHeader.className = 'day-header';
            dayHeader.textContent = day;
            grid.appendChild(dayHeader);
        });

        // Get first day of month and number of days
        const firstDay = new Date(year, month, 1);
        const lastDay = new Date(year, month + 1, 0);
        const daysInMonth = lastDay.getDate();
        const startingDayOfWeek = firstDay.getDay();

        // Add empty cells for previous month
        for (let i = 0; i < startingDayOfWeek; i++) {
            const emptyDay = document.createElement('div');
            emptyDay.className = 'calendar-day other-month';
            const prevMonthDay = new Date(year, month, -startingDayOfWeek + i + 1);
            emptyDay.textContent = prevMonthDay.getDate();
            grid.appendChild(emptyDay);
        }

        // Add days of current month
        for (let day = 1; day <= daysInMonth; day++) {
            const dayElement = document.createElement('div');
            dayElement.className = 'calendar-day';
            dayElement.textContent = day;

            const currentDay = new Date(year, month, day);
            const today = new Date();
            
            // Check if it's today
            if (this.isSameDay(currentDay, today)) {
                dayElement.classList.add('today');
            }

            // Check period status
            const periodStatus = this.getPeriodStatus(currentDay);
            if (periodStatus) {
                dayElement.classList.add(periodStatus);
            }

            // Add click event
            dayElement.addEventListener('click', () => {
                this.selectDate(currentDay);
            });

            grid.appendChild(dayElement);
        }

        // Fill remaining cells with next month days
        const totalCells = grid.children.length;
        const remainingCells = 42 - totalCells; // 6 rows × 7 days
        for (let i = 1; i <= remainingCells; i++) {
            const nextMonthDay = document.createElement('div');
            nextMonthDay.className = 'calendar-day other-month';
            nextMonthDay.textContent = i;
            grid.appendChild(nextMonthDay);
        }
    }

    getPeriodStatus(date) {
        // Check if date is in a recorded period
        for (const period of this.data.periods) {
            if (this.isDateInPeriod(date, period)) {
                return 'period';
            }
        }

        // Calculate predicted dates
        const lastPeriod = this.getLastPeriod();
        if (lastPeriod) {
            const daysSinceLastPeriod = Math.floor((date - lastPeriod.startDate) / (1000 * 60 * 60 * 24));
            const cycleDay = daysSinceLastPeriod % this.data.cycleLength;

            // Predicted next period
            if (cycleDay >= this.data.cycleLength - 2 && cycleDay <= this.data.cycleLength + 2) {
                return 'predicted';
            }

            // Ovulation (around day 14 of cycle)
            if (cycleDay >= 12 && cycleDay <= 16) {
                return 'ovulation';
            }

            // Fertile window (5 days before ovulation + ovulation day)
            if (cycleDay >= 9 && cycleDay <= 16) {
                return 'fertile';
            }
        }

        return null;
    }

    isDateInPeriod(date, period) {
        const endDate = period.endDate || new Date(period.startDate.getTime() + (this.data.periodLength - 1) * 24 * 60 * 60 * 1000);
        return date >= period.startDate && date <= endDate;
    }

    isSameDay(date1, date2) {
        return date1.getFullYear() === date2.getFullYear() &&
               date1.getMonth() === date2.getMonth() &&
               date1.getDate() === date2.getDate();
    }

    selectDate(date) {
        this.selectedDate = date;
        this.showPeriodModal(date);
    }

    showPeriodModal(date) {
        const modal = document.getElementById('periodModal');
        const selectedDateElement = document.getElementById('selectedDate');
        
        const options = { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
        };
        selectedDateElement.textContent = date.toLocaleDateString('es-ES', options);
        
        modal.classList.add('active');
    }

    closePeriodModal() {
        document.getElementById('periodModal').classList.remove('active');
        this.selectedDate = null;
    }

    confirmPeriodMark() {
        if (this.selectedDate) {
            this.markPeriod(this.selectedDate);
            this.closePeriodModal();
            this.renderCalendar();
            this.updateCycleInfo();
        }
    }

    markPeriodToday() {
        const today = new Date();
        this.markPeriod(today);
        this.renderCalendar();
        this.updateCycleInfo();
    }

    markPeriod(date) {
        // Check if there's already a period on this date
        const existingPeriod = this.data.periods.find(period => 
            this.isDateInPeriod(date, period)
        );

        if (existingPeriod) {
            // Remove the period
            this.data.periods = this.data.periods.filter(period => period !== existingPeriod);
        } else {
            // Add new period
            this.data.periods.push({
                startDate: new Date(date),
                endDate: null
            });
        }

        this.saveData();
    }

    getLastPeriod() {
        if (this.data.periods.length === 0) return null;
        
        return this.data.periods.reduce((latest, period) => {
            return period.startDate > latest.startDate ? period : latest;
        });
    }

    updateCycleInfo() {
        const lastPeriod = this.getLastPeriod();
        
        if (lastPeriod) {
            const nextPeriodDate = new Date(lastPeriod.startDate);
            nextPeriodDate.setDate(nextPeriodDate.getDate() + this.data.cycleLength);
            
            const today = new Date();
            const daysUntil = Math.ceil((nextPeriodDate - today) / (1000 * 60 * 60 * 24));
            
            document.getElementById('nextPeriod').textContent = nextPeriodDate.toLocaleDateString('es-ES');
            document.getElementById('daysUntilPeriod').textContent = daysUntil > 0 ? `${daysUntil} días` : 'Período esperado';
        } else {
            document.getElementById('nextPeriod').textContent = 'No hay datos';
            document.getElementById('daysUntilPeriod').textContent = '--';
        }
        
        document.getElementById('avgCycleLength').textContent = `${this.data.cycleLength} días`;
    }

    saveSymptoms() {
        const date = document.getElementById('symptomDate').value;
        const selectedSymptoms = [];
        
        document.querySelectorAll('.symptom-btn.selected').forEach(btn => {
            selectedSymptoms.push(btn.dataset.symptom);
        });
        
        const notes = document.getElementById('dailyNotes').value;
        
        this.data.symptoms[date] = {
            symptoms: selectedSymptoms,
            notes: notes,
            timestamp: new Date()
        };
        
        this.saveData();
        
        // Show success message
        const saveBtn = document.getElementById('saveSymptoms');
        const originalText = saveBtn.innerHTML;
        saveBtn.innerHTML = '<i class="fas fa-check"></i> ¡Guardado!';
        saveBtn.style.background = '#4ECDC4';
        
        setTimeout(() => {
            saveBtn.innerHTML = originalText;
            saveBtn.style.background = '';
        }, 2000);
    }

    updateStats() {
        // Calculate average cycle length
        if (this.data.periods.length >= 2) {
            const cycles = [];
            for (let i = 1; i < this.data.periods.length; i++) {
                const daysBetween = Math.floor(
                    (this.data.periods[i].startDate - this.data.periods[i-1].startDate) / (1000 * 60 * 60 * 24)
                );
                cycles.push(daysBetween);
            }
            const avgCycle = Math.round(cycles.reduce((a, b) => a + b, 0) / cycles.length);
            document.getElementById('avgCycleStat').textContent = `${avgCycle} días`;
        }

        // Last period
        const lastPeriod = this.getLastPeriod();
        if (lastPeriod) {
            document.getElementById('lastPeriodStat').textContent = 
                lastPeriod.startDate.toLocaleDateString('es-ES');
        }

        // Next period prediction
        if (lastPeriod) {
            const nextPeriod = new Date(lastPeriod.startDate);
            nextPeriod.setDate(nextPeriod.getDate() + this.data.cycleLength);
            document.getElementById('nextPeriodStat').textContent = 
                nextPeriod.toLocaleDateString('es-ES');
        }

        document.getElementById('avgPeriodStat').textContent = `${this.data.periodLength} días`;
    }

    checkFirstTimeUser() {
        const isFirstTime = !localStorage.getItem('kuromiPeriodSetupComplete');
        if (isFirstTime) {
            this.showSetupModal();
        } else {
            this.renderCalendar();
            this.updateCycleInfo();
        }
    }

    showSetupModal() {
        const modal = document.getElementById('setupModal');
        modal.classList.add('active');
        
        // Set default date to a week ago
        const lastWeek = new Date();
        lastWeek.setDate(lastWeek.getDate() - 7);
        document.getElementById('lastPeriodDate').value = lastWeek.toISOString().split('T')[0];
        
        // Select default cycle length (28 days)
        document.querySelector('[data-cycle="28"]').classList.add('selected');
        
        // Select default period length (5 days)
        document.querySelector('[data-period="5"]').classList.add('selected');
    }

    completeSetup() {
        const lastPeriodDate = document.getElementById('lastPeriodDate').value;
        const customCycle = document.getElementById('customCycle').value;
        const selectedCycleBtn = document.querySelector('.cycle-btn.selected');
        const selectedPeriodBtn = document.querySelector('.period-btn.selected');

        // Validation
        if (!lastPeriodDate) {
            alert('Por favor selecciona la fecha de tu último período 💜');
            return;
        }

        if (!selectedCycleBtn && !customCycle) {
            alert('Por favor selecciona la duración de tu ciclo 💜');
            return;
        }

        if (!selectedPeriodBtn) {
            alert('Por favor selecciona la duración de tu período 💜');
            return;
        }

        // Get values
        const cycleLength = customCycle || selectedCycleBtn.dataset.cycle;
        const periodLength = selectedPeriodBtn.dataset.period;

        // Save initial data
        this.data.cycleLength = parseInt(cycleLength);
        this.data.periodLength = parseInt(periodLength);
        
        // Add the last period
        this.data.periods.push({
            startDate: new Date(lastPeriodDate),
            endDate: null
        });

        this.saveData();
        localStorage.setItem('kuromiPeriodSetupComplete', 'true');

        // Close modal and initialize app
        document.getElementById('setupModal').classList.remove('active');
        this.renderCalendar();
        this.updateCycleInfo();

        // Show welcome message
        setTimeout(() => {
            alert('¡Bienvenida a tu calendario Kuromi! 💜🖤\n\n¡Ya puedes empezar a usar todas las funciones!');
        }, 500);
    }
}

// Register Service Worker for PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', function() {
        navigator.serviceWorker.register('./sw.js')
            .then(function(registration) {
                console.log('SW registrado con éxito:', registration.scope);
            }, function(err) {
                console.log('SW falló al registrarse:', err);
            });
    });
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    window.periodTracker = new PeriodTracker();
    window.periodTracker.init();
});
