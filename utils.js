const utils = {
    // LocalStorage helpers
    save: (key, data) => localStorage.setItem(key, JSON.stringify(data)),
    load: (key) => JSON.parse(localStorage.getItem(key)),

    // Date formatting
    formatDate: (dateStr) => {
        if (!dateStr) return 'N/A';
        const d = new Date(dateStr);
        return d.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
    },

    // Simple mock encryption (Base64)
    encrypt: (text) => btoa(text),
    decrypt: (text) => atob(text),

    // Generate random ID
    uid: () => Math.random().toString(36).substr(2, 9),

    // Calculate alerts
    checkAlerts: (car) => {
        const alerts = [];
        const today = new Date();
        
        // Oil change (basic demo: every 6 months)
        if (car.services && car.services.length > 0) {
            const lastService = new Date(car.services[0].date);
            const monthsDiff = (today.getFullYear() - lastService.getFullYear()) * 12 + (today.getMonth() - lastService.getMonth());
            if (monthsDiff >= 6) {
                alerts.push({ type: 'warning', message: 'Oil change recommended (6 months since last service)' });
            }
        } else {
            alerts.push({ type: 'warning', message: 'No service history found. Schedule an oil change.' });
        }

        // Tyre lifespan (demo: 5 years from birthday/purchase)
        if (car.dob) {
            const dob = new Date(car.dob);
            const age = (today.getFullYear() - dob.getFullYear());
            if (age >= 5) {
                alerts.push({ type: 'warning', message: 'Check tyre condition! Car is over 5 years old.' });
            }
        }

        return alerts;
    }
};
