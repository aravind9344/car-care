const app = {
    user: null,
    vehicles: [],
    reminders: [],
    activeVehicle: null,
    selectedSvcType: 'Regular',
    isLoginMode: false,
    currentTab: 'overview',

    init: () => {
        const savedUser = utils.load('cc_user');
        
        // Pre-seed Admin if not exists
        let allUsers = utils.load('cc_all_users') || [];
        if (!allUsers.find(u => u.email === 'admin@carcare.com')) {
            allUsers.push({
                id: 'admin_root',
                email: 'admin@carcare.com',
                name: 'System Admin',
                password: utils.encrypt('admin123'),
                isAdmin: true
            });
            utils.save('cc_all_users', allUsers);
        }

        if (savedUser) {
            app.user = savedUser;
            app.vehicles = utils.load('cc_vehicles') || [];
            app.reminders = utils.load('cc_reminders') || [];
            if (app.user.isAdmin) {
                app.showAdmin();
            } else {
                app.showDashboard();
            }
            app.checkReminders(); // Check for due reminders on startup
        } else {
            app.showLanding();
        }
    },

    // Scene Navigation
    showLanding: () => app.toggleScene('landing'),
    showAuth: () => app.toggleScene('auth'),
    showDashboard: () => {
        app.toggleScene('dashboard');
        app.renderDashboard();
    },
    showAdmin: () => {
        app.toggleScene('admin');
        app.renderAdmin();
    },
    showDetail: (id) => {
        app.activeVehicle = app.vehicles.find(v => v.id === id);
        app.currentTab = 'overview'; // Reset tab
        app.toggleScene('detail');
        app.renderDetail();
    },

    toggleScene: (sceneId) => {
        document.querySelectorAll('.scene').forEach(s => s.classList.add('hidden'));
        document.getElementById(`scene-${sceneId}`).classList.remove('hidden');
        
        // Toggle nav user info
        if (app.user) {
            document.getElementById('nav-user').style.display = 'flex';
            document.getElementById('user-display-name').innerText = `Hi, ${app.user.name || 'User'}`;
            document.getElementById('dash-user-sub').innerText = `Logged in as: ${app.user.email}`;
        } else {
            document.getElementById('nav-user').style.display = 'none';
        }
    },

    // Auth Logic
    toggleAuthMode: () => {
        app.isLoginMode = !app.isLoginMode;
        document.getElementById('auth-title').innerText = app.isLoginMode ? 'Login' : 'Sign Up';
        document.getElementById('btn-auth').innerText = app.isLoginMode ? 'Sign In' : 'Create Account';
        document.getElementById('field-name').style.display = app.isLoginMode ? 'none' : 'block';
        document.getElementById('auth-toggle-text').innerText = app.isLoginMode ? "Don't have an account?" : "Already have an account?";
        document.getElementById('auth-toggle-link').innerText = app.isLoginMode ? 'Register' : 'Login';
    },

    handleAuth: () => {
        const name = document.getElementById('auth-name').value;
        const email = document.getElementById('auth-email').value;
        const pass = document.getElementById('auth-password').value;
        if (!email || !pass) return alert('Fill credentials');

        const allUsers = utils.load('cc_all_users') || [];
        
        if (app.isLoginMode) {
            const found = allUsers.find(u => u.email === email && utils.decrypt(u.password) === pass);
            if (found) {
                app.user = found;
            } else {
                return alert('Invalid credentials');
            }
        } else {
            const exists = allUsers.find(u => u.email === email);
            if (exists) return alert('User already exists');
            
            app.user = { 
                id: utils.uid(), 
                email, 
                name: name || email.split('@')[0], 
                password: utils.encrypt(pass),
                isAdmin: email === 'admin@carcare.com'
            };
            allUsers.push(app.user);
            utils.save('cc_all_users', allUsers);
        }

        utils.save('cc_user', app.user);
        if (app.user.isAdmin) {
            app.showAdmin();
        } else {
            app.showDashboard();
        }
    },

    logout: () => {
        localStorage.removeItem('cc_user');
        app.user = null;
        app.showLanding();
    },

    openModal: (id) => {
        const isEV = app.activeVehicle && app.activeVehicle.fuel === 'Electric';
        
        if (id === 'fuel') {
            document.getElementById('mf-title').innerText = isEV ? 'Add Charging' : 'Add Fuel';
            document.getElementById('mf-date-label').innerText = isEV ? 'Charging Date' : 'Fuel Date';
            document.getElementById('mf-unit-label').innerText = isEV ? 'Units (kWh)' : 'Liters (L)';
            document.getElementById('mf-price-label').innerText = isEV ? 'Price Per Unit (₹)' : 'Price Per Liter (₹)';
            document.getElementById('mf-date').valueAsDate = new Date();
        }

        if (id === 'service') {
            const isEV = app.activeVehicle && app.activeVehicle.fuel === 'Electric';
            const types = [
                { id: 'Regular', icon: '⚙️', label: 'Regular' },
                { id: 'Oil', icon: '🛢️', label: 'Oil Change', gasOnly: true },
                { id: 'Brake', icon: '🛑', label: 'Brake' },
                { id: 'Tire', icon: '🛞', label: 'Tire' },
                { id: 'Battery', icon: '🔋', label: 'Battery' },
                { id: 'AC', icon: '❄️', label: 'AC Service' }
            ];

            const grid = document.getElementById('svc-type-grid');
            if (grid) {
                grid.innerHTML = types
                    .filter(t => !(t.gasOnly && isEV))
                    .map(t => `
                        <div class="service-type-btn ${t.id === 'Regular' ? 'active' : ''}" onclick="app.selectSvc(this, '${t.id}')">
                            ${t.icon}<br>${t.label}
                        </div>
                    `).join('');
            }
            app.selectedSvcType = 'Regular';
        }

        if (id === 'damage') {
            document.getElementById('md-desc').value = '';
            document.getElementById('md-photo').value = '';
        }
        
        document.getElementById(`modal-${id}`).style.display = 'flex';
    },
    closeModals: () => {
        document.querySelectorAll('.modal-overlay').forEach(m => m.style.display = 'none');
    },

    showOnboarding: () => app.openModal('onboarding'),

    // Vehicle Logic
    saveVehicle: () => {
        const vehicle = {
            id: utils.uid(),
            model: document.getElementById('ob-model').value,
            type: document.getElementById('ob-type').value,
            plate: document.getElementById('ob-plate').value,
            reg: document.getElementById('ob-reg').value,
            dob: document.getElementById('ob-dob').value,
            fuel: document.getElementById('ob-fuel').value,
            color: document.getElementById('ob-color').value,
            logs: [],
            services: [],
            damages: [],
            photo: null
        };

        // Handle photo if selected
        const photoFile = document.getElementById('ob-photo').files[0];
        if (photoFile) {
            const reader = new FileReader();
            reader.onload = (e) => {
                vehicle.photo = e.target.result;
                app.finishSaveVehicle(vehicle);
            };
            reader.readAsDataURL(photoFile);
        } else {
            app.finishSaveVehicle(vehicle);
        }
    },

    finishSaveVehicle: (vehicle) => {
        app.vehicles.push(vehicle);
        utils.save('cc_vehicles', app.vehicles);
        app.closeModals();
        app.renderDashboard();
    },

    // Render Dashboard
      renderDashboard: () => {
        document.getElementById('dash-user-sub').innerText = `Logged in as: ${app.user.email}`;
        document.getElementById('stat-total-vehicles').innerText = app.vehicles.length;
        
        // Calculate monthly expenses
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        let monthlyExp = 0;

        app.vehicles.forEach(v => {
            v.logs.forEach(l => {
                const d = new Date(l.date);
                if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
                    monthlyExp += (l.liters * l.price);
                }
            });
            v.services.forEach(s => {
                const d = new Date(s.date);
                if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
                    monthlyExp += s.cost;
                }
            });
        });

        document.getElementById('stat-monthly-expenses').innerText = `₹${monthlyExp.toLocaleString()}`;

        // Populate Vehicle Dropdown for Reminders
        const remSel = document.getElementById('rem-vehicle');
        remSel.innerHTML = app.vehicles.map(v => `<option value="${v.id}">${v.model}</option>`).join('') || '<option disabled>Add a vehicle first</option>';

        app.renderReminders();
        
        // Render Vehicle List
        const list = document.getElementById('dash-vehicle-list');
        list.innerHTML = app.vehicles.map(v => {
            const totalExp = app.getVehicleTotal(v);
            return `
                <div class="vehicle-card">
                    <div class="vehicle-card-top">
                        <span class="badge">${v.type}</span>
                        <h2 style="font-size: 1.25rem;">${v.model}</h2>
                        <p style="font-size: 0.75rem; opacity: 0.8;">${v.plate} • ${v.fuel}</p>
                    </div>
                    <div style="padding: 1.5rem; display: flex; justify-content: space-between;">
                        <div>
                            <p style="font-size: 0.6rem; color: var(--text-muted);">Current Expense</p>
                            <p style="font-weight: 700;">₹${totalExp.toLocaleString()}</p>
                        </div>
                        <button class="btn btn-primary" style="padding: 10px 15px; font-size: 0.75rem;" onclick="app.showDetail('${v.id}')">View Details</button>
                    </div>
                </div>
            `;
        }).join('');

        // Update Reminders Select
        const sel = document.getElementById('rem-vehicle');
        sel.innerHTML = app.vehicles.map(v => `<option value="${v.id}">${v.model}</option>`).join('');
    },

    getVehicleTotal: (v) => {
        let total = 0;
        v.logs.forEach(l => total += (l.liters * l.price));
        v.services.forEach(s => total += parseFloat(s.cost || 0));
        return total;
    },

    // Render Detail
    renderDetail: () => {
        const v = app.activeVehicle;
        document.getElementById('det-name').innerText = v.model;
        document.getElementById('det-info').innerText = `${v.plate} • ${v.fuel}`;
        document.getElementById('det-type').innerText = v.type;
        document.getElementById('det-fuel').innerText = v.fuel;

        // Photo handling
        const photoContainer = document.getElementById('det-photo');
        const placeholder = document.getElementById('det-photo-placeholder');
        if (v.photo) {
            photoContainer.src = v.photo;
            photoContainer.style.display = 'block';
            placeholder.style.display = 'none';
        } else {
            photoContainer.style.display = 'none';
            placeholder.style.display = 'flex';
        }
        document.getElementById('det-fuel').innerText = v.fuel;

        // Analytics
        app.updateAnalytics(v);

        const fuelActionBtn = document.querySelector('[onclick="app.openModal(\'fuel\')"]');
        if (fuelActionBtn) fuelActionBtn.innerText = v.fuel === 'Electric' ? 'Add Charging' : 'Add Fuel';

        const totalCost = app.getVehicleTotal(v);
        document.getElementById('det-stat-cost').innerText = `₹${totalCost.toLocaleString()}`;
        
        const fuelCost = v.logs.reduce((sum, l) => sum + (l.liters * l.price), 0);
        document.getElementById('det-stat-fuel').innerText = `₹${fuelCost.toLocaleString()}`;

        const svcCost = v.services.reduce((sum, s) => sum + parseFloat(s.cost || 0), 0);
        document.getElementById('det-stat-service').innerText = `₹${svcCost.toLocaleString()}`;

        // Mileage estimation (random if no data, or simple fixed)
        document.getElementById('det-stat-mileage').innerText = v.logs.length > 0 ? "15.4 km/l" : "0 km/l";

        // Recent Activity / Tab Content
        let activity = [];
        if (app.currentTab === 'overview') {
            activity = [...v.logs.map(l => ({...l, type: 'Fuel'})), ...v.services.map(s => ({...s, type: 'Service'})), ...v.damages.map(d => ({...d, type: 'Damage'}))];
        } else if (app.currentTab === 'fuel') {
            activity = v.logs.map(l => ({...l, type: 'Fuel'}));
        } else if (app.currentTab === 'service') {
            activity = v.services.map(s => ({...s, type: 'Service'}));
        } else if (app.currentTab === 'damage') {
            activity = v.damages.map(d => ({...d, type: 'Damage'}));
        }

        activity.sort((a,b) => new Date(b.date) - new Date(a.date));

        document.getElementById('det-activity-list').innerHTML = activity.length > 0 ? activity.map(item => `
            <div class="flex-between" style="padding: 1rem 0; border-bottom: 1px solid var(--border);">
                <div style="display: flex; gap: 10px; align-items: center;">
                    ${item.photo ? `<img src="${item.photo}" style="width:40px; height:40px; border-radius:4px; object-fit:cover;">` : ''}
                    <div>
                        <h4 style="font-size: 0.875rem;">
                            ${item.type === 'Fuel' ? (v.fuel === 'Electric' ? '🔋 Charging' : '⛽ Fuel') : 
                              item.type === 'Service' ? '🛠️ ' + item.svcType : '💥 Damage'}
                        </h4>
                        <p style="font-size: 0.7rem; color: var(--text-muted);">${item.type === 'Damage' ? item.desc : utils.formatDate(item.date)}</p>
                    </div>
                </div>
                <p style="font-weight: 600;">${item.type === 'Damage' ? '' : '₹' + item.cost?.toLocaleString() || ('₹' + (item.liters * item.price).toLocaleString())}</p>
            </div>
        `).join('') : `<p style="text-align: center; color: var(--text-muted); padding: 2rem;">No ${app.currentTab} records found.</p>`;
    },

    switchTab: (el, tab) => {
        app.currentTab = tab;
        document.querySelectorAll('.tab-item').forEach(t => t.classList.remove('active'));
        el.classList.add('active');
        app.renderDetail();
    },

    toggleEmergency: () => {
        const hub = document.getElementById('emergency-hub');
        hub.style.display = hub.style.display === 'none' ? 'block' : 'none';
    },

    saveDamage: () => {
        const desc = document.getElementById('md-desc').value;
        const photoFile = document.getElementById('md-photo').files[0];
        
        if (!desc) return alert('Please describe the damage');

        const damage = {
            id: utils.uid(),
            date: new Date().toISOString(),
            desc: desc,
            type: 'Damage',
            photo: null
        };

        if (photoFile) {
            const reader = new FileReader();
            reader.onload = (e) => {
                damage.photo = e.target.result;
                app.finishSaveDamage(damage);
            };
            reader.readAsDataURL(photoFile);
        } else {
            app.finishSaveDamage(damage);
        }
    },

    finishSaveDamage: (damage) => {
        if (!app.activeVehicle.damages) app.activeVehicle.damages = [];
        app.activeVehicle.damages.push(damage);
        app.updateStorage();
        app.closeModals();
        app.renderDetail();
        alert('Damage reported and saved to history!');
    },

    deleteActiveVehicle: () => {
        if (confirm('Are you sure you want to delete this vehicle?')) {
            app.vehicles = app.vehicles.filter(v => v.id !== app.activeVehicle.id);
            utils.save('cc_vehicles', app.vehicles);
            app.showDashboard();
        }
    },

    // Fuel & Service Save
    saveFuel: () => {
        const log = {
            date: document.getElementById('mf-date').value,
            liters: parseFloat(document.getElementById('mf-liters').value),
            price: parseFloat(document.getElementById('mf-price').value),
        };
        app.activeVehicle.logs.push(log);
        app.updateStorage();
        app.closeModals();
        app.renderDetail();
    },

    selectSvc: (btn, type) => {
        document.querySelectorAll('.service-type-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        app.selectedSvcType = type;
    },

    saveService: () => {
        const svc = {
            date: new Date().toISOString(),
            svcType: app.selectedSvcType,
            cost: parseFloat(document.getElementById('ms-cost').value)
        };
        app.activeVehicle.services.push(svc);
        app.updateStorage();
        app.closeModals();
        app.renderDetail();
    },

    updateAnalytics: (v) => {
        const lastService = v.services.length > 0 ? new Date(v.services.sort((a,b) => new Date(b.date) - new Date(a.date))[0].date) : null;
        const now = new Date();
        
        // 1. Health Score Calculation
        let health = 100;
        let msg = "Perfectly Maintained";
        let color = "var(--success)";

        if (lastService) {
            const daysSince = Math.floor((now - lastService) / (1000 * 60 * 60 * 24));
            if (daysSince > 180) {
                health = Math.max(20, 100 - (daysSince - 180));
                msg = "Due for Service";
                color = "var(--danger)";
            } else if (daysSince > 120) {
                health = 85;
                msg = "Service Coming Soon";
                color = "var(--warning)";
            }
        } else {
            health = 50;
            msg = "No Service History";
            color = "var(--warning)";
        }

        const healthEl = document.getElementById('det-stat-health');
        const healthMsg = document.getElementById('det-health-msg');
        const healthCard = document.getElementById('det-health-card');
        
        if (healthEl) {
            healthEl.innerText = `${Math.floor(health)}%`;
            healthMsg.innerText = msg;
            healthCard.style.borderTopColor = color;
        }

        // 2. Service Prediction
        const predEl = document.getElementById('det-stat-prediction');
        if (predEl) {
            if (lastService) {
                const nextDate = new Date(lastService);
                nextDate.setMonth(nextDate.getMonth() + 6);
                predEl.innerText = nextDate.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
            } else {
                predEl.innerText = "Schedule Now";
            }
        }

        // 3. Costs
        const fuelExp = v.logs.reduce((sum, l) => sum + (l.liters * l.price), 0);
        const svcExp = v.services.reduce((sum, s) => sum + s.cost, 0);
        
        document.getElementById('det-stat-fuel').innerText = `₹${fuelExp.toLocaleString()}`;
        document.getElementById('det-stat-service').innerText = `₹${svcExp.toLocaleString()}`;
    },

    // Reminders Logic
    saveReminder: () => {
        const vId = document.getElementById('rem-vehicle').value;
        const task = document.getElementById('rem-task').value;
        const date = document.getElementById('rem-date').value;

        if (!vId || !task || !date) return alert('Please fill all reminder fields');

        const vName = app.vehicles.find(v => v.id === vId).model;
        
        const reminder = {
            id: utils.uid(),
            vehicleId: vId,
            vehicleName: vName,
            task: task,
            date: date,
            notified: false
        };

        app.reminders.push(reminder);
        utils.save('cc_reminders', app.reminders);
        
        // Reset fields
        document.getElementById('rem-task').value = '';
        document.getElementById('rem-date').value = '';
        
        app.renderReminders();
        alert('Reminder set successfully! We will notify you on ' + date);
    },

    renderReminders: () => {
        const list = document.getElementById('dash-reminder-list');
        if (!list) return;

        const sorted = [...app.reminders].sort((a,b) => new Date(a.date) - new Date(b.date));
        
        list.innerHTML = sorted.map(r => `
            <div class="card" style="margin-bottom: 0.75rem; padding: 12px;">
                <div class="flex-between">
                    <div>
                        <p style="font-size: 0.75rem; font-weight: 700; color: var(--primary);">${r.task}</p>
                        <p style="font-size: 0.65rem; color: var(--text-muted);">${r.vehicleName} • ${utils.formatDate(r.date)}</p>
                    </div>
                    <button style="border:none; background:none; cursor:pointer; color:var(--danger); font-size:0.8rem;" onclick="app.deleteReminder('${r.id}')">✕</button>
                </div>
            </div>
        `).join('') || '<p style="font-size: 0.75rem; color: var(--text-muted); text-align: center;">No upcoming tasks.</p>';
    },

    deleteReminder: (id) => {
        app.reminders = app.reminders.filter(r => r.id !== id);
        utils.save('cc_reminders', app.reminders);
        app.renderReminders();
    },

    checkReminders: () => {
        const todayStr = new Date().toISOString().split('T')[0];
        let hasAlert = false;
        let alertMessage = "🚨 ATTENTION: Car Care Reminders for Today!\n\n";

        app.reminders.forEach(r => {
            if (r.date === todayStr && !r.notified) {
                hasAlert = true;
                alertMessage += `• ${r.vehicleName}: ${r.task}\n`;
                r.notified = true; // Only notify once per session
            }
        });

        if (hasAlert) {
            alert(alertMessage);
            // Save updated notified status
            utils.save('cc_reminders', app.reminders);
        }
    },

    renderAdmin: () => {
        const allUsers = utils.load('cc_all_users') || [];
        const allVehicles = utils.load('cc_vehicles') || [];
        
        document.getElementById('admin-stat-users').innerText = allUsers.length;
        document.getElementById('admin-stat-vehicles').innerText = allVehicles.length;

        document.getElementById('admin-user-list').innerHTML = allUsers.map(u => `
            <div class="flex-between" style="padding: 1rem 0; border-bottom: 1px solid var(--border);">
                <div>
                    <h4 style="font-size: 0.875rem;">${u.name} ${u.isAdmin ? '👑' : ''}</h4>
                    <p style="font-size: 0.7rem; color: var(--text-muted);">${u.email}</p>
                </div>
                <div style="text-align: right; display: flex; align-items: center; gap: 15px;">
                    <div>
                        <p style="font-size: 0.6rem; color: var(--text-muted);">Encrypted Pasword:</p>
                        <p style="font-family: monospace; font-size: 0.6rem;">${u.password}</p>
                    </div>
                    ${!u.isAdmin ? `<button class="btn btn-outline" style="color: var(--danger); padding: 5px 10px; font-size: 0.6rem;" onclick="app.adminDeleteUser('${u.id}')">Delete</button>` : ''}
                </div>
            </div>
        `).join('') || '<p style="padding: 2rem; text-align: center; color: var(--text-muted);">No users registered yet.</p>';

        document.getElementById('admin-vehicle-list').innerHTML = allVehicles.map(v => `
            <div class="flex-between" style="padding: 1rem 0; border-bottom: 1px solid var(--border);">
                <div>
                    <h4 style="font-size: 0.875rem;">${v.model}</h4>
                    <p style="font-size: 0.7rem; color: var(--text-muted);">${v.plate} • User ID: ${v.userId.substring(0,5)}...</p>
                </div>
                <button class="btn btn-outline" style="color: var(--danger); padding: 5px 10px; font-size: 0.6rem;" onclick="app.adminDeleteVehicle('${v.id}')">Delete Vehicle</button>
            </div>
        `).join('') || '<p style="padding: 2rem; text-align: center; color: var(--text-muted);">No vehicles in database.</p>';
    },

    adminDeleteUser: (userId) => {
        if (!confirm('Are you sure? This will delete the user and all their records.')) return;
        let allUsers = utils.load('cc_all_users') || [];
        allUsers = allUsers.filter(u => u.id !== userId);
        utils.save('cc_all_users', allUsers);
        
        // Also delete their cars
        let allVehicles = utils.load('cc_vehicles') || [];
        allVehicles = allVehicles.filter(v => v.userId !== userId);
        utils.save('cc_vehicles', allVehicles);
        
        app.renderAdmin();
    },

    adminDeleteVehicle: (vehicleId) => {
        if (!confirm('Are you sure you want to remove this vehicle?')) return;
        let allVehicles = utils.load('cc_vehicles') || [];
        allVehicles = allVehicles.filter(v => v.id !== vehicleId);
        utils.save('cc_vehicles', allVehicles);
        app.renderAdmin();
    }
};

window.onload = app.init;
