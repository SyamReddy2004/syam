// Service Worker for Offline Mode
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
        .then(() => console.log('Offline Mode Ready'))
        .catch(err => console.log('SW Fail:', err));
}

// Auth Check
if (!localStorage.getItem('farmerName') && !window.location.href.includes('login.html')) {
    window.location.href = 'login.html';
}

const displayName = document.getElementById('display-name');
if (displayName && localStorage.getItem('farmerName')) {
    displayName.textContent = localStorage.getItem('farmerName');
}

// Logout
const logoutBtn = document.getElementById('logout-btn');
if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('farmerName');
        window.location.href = 'login.html';
    });
}

// Tab Navigation
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', () => {
        if (item.id === 'logout-btn' || item.id === 'install-btn') return;
        const tabId = item.getAttribute('data-tab');
        document.querySelector('.nav-item.active').classList.remove('active');
        item.classList.add('active');
        document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
        document.getElementById(`${tabId}-tab`).classList.add('active');
    });
});

// Search Bar Logic (Redirects to Chat)
const globalSearch = document.getElementById('header-search-input');
if (globalSearch) {
    globalSearch.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            const query = globalSearch.value;
            if (query) {
                // Switch to Chat Tab
                document.querySelector('[data-tab="chat"]').click();
                // Auto-submit to Chat
                const chatInput = document.getElementById('chat-input');
                const chatForm = document.getElementById('chat-form');
                if (chatInput && chatForm) {
                    chatInput.value = query;
                    // Trigger submit manually
                    const event = new Event('submit');
                    chatForm.dispatchEvent(event);
                }
                globalSearch.value = '';
            }
        }
    });
}

// PWA Install Logic
let deferredPrompt;
const installBtn = document.getElementById('install-btn');

window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = 'flex';
});

installBtn.addEventListener('click', async () => {
    if (deferredPrompt) {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        console.log(`User response to the install prompt: ${outcome}`);
        deferredPrompt = null;
        installBtn.style.display = 'none';
    }
});

// Nutrient Chart
const ctx = document.getElementById('nutrientChart').getContext('2d');
let nutrientChart = new Chart(ctx, {
    type: 'bar',
    data: {
        labels: ['N', 'P', 'K'],
        datasets: [{
            label: 'Nutrient Levels',
            data: [90, 42, 43],
            backgroundColor: ['#2e7d32', '#ffa000', '#38bdf8'],
            borderRadius: 10
        }]
    },
    options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true } }
    }
});

// Chat Logic
const chatForm = document.getElementById('chat-form');
const chatHistory = document.getElementById('chat-history');

const KNOWLEDGE_BASE = {
    irrigation: {
        rice: "Flood irrigation required. Maintain 5cm water depth throughout the growing season.",
        maize: "Water sensitive. Use alternate furrow irrigation. Avoid waterlogging.",
        cotton: "Irrigate at critical stages: flowering and boll formation. Drip irrigation recommended.",
        wheat: "Critical stages: Crown Root Initiation (CRI) and Flowering. 4-6 irrigations total.",
        sugarcane: "High water need. Drip irrigation saves 40% water and increases yield.",
        tomato: "Regular light watering. Avoid wetting leaves to prevent blight.",
        potato: "Keep soil moist but not wet. Stop watering 2 weeks before harvest.",
        default: "Water when the top 2 inches of soil feel dry to the touch."
    },
    pests: {
        rice: "Leaf Blast: Spray Tricyclazole. Stem Borer: Use Cartap Hydrochloride. Brown Plant Hopper: Avoid excessive Urea.",
        maize: "Fall Armyworm: Check whorls for sawdust-like excreta. Spray Emamectin Benzoate.",
        cotton: "Pink Bollworm: Install pheromone traps. Aphids: Spray Neem oil.",
        wheat: "Rust: Yellow streaks on leaves. Spray Propiconazole.",
        sugarcane: "Early Shoot Borer: Earth up soil. Red Rot: Use resistant varieties.",
        tomato: "Fruit Borer: Install light traps. Blight: Copper oxychloride spray.",
        default: "General advice: Use Neem oil for soft-bodied insects. Rotate crops to break pest cycles."
    },
    seasons: {
        rice: "Kharif (Monsoon): June-July sowing. Rabi (Winter): Nov-Dec sowing.",
        wheat: "Rabi: Sow in Nov (optimal temp 20-25°C). Harvest in March-April.",
        maize: "Kharif: June-July. Rabi: Oct-Nov. Spring: Feb-March.",
        cotton: "Kharif: May-June sowing. Long duration crop (6-8 months).",
        default: "Check your local state agriculture calendar for specific sowing dates."
    },
    fertilizer: {
        rice: "N-P-K Ratio: 100:60:40 kg/ha. Apply Nitrogen in 3 splits.",
        maize: "N-P-K Ratio: 120:60:40 kg/ha. High Nitrogen feeder.",
        cotton: "N-P-K Ratio: 150:60:60. Add Magnesium and Sulfur.",
        wheat: "N-P-K Ratio: 120:60:40. Apply Zinc Sulfate if leaves yellow.",
        default: "General NPK 19:19:19 is good for vegetative growth. Use organic compost for soil health."
    },
    timelines: {
        rice: [
            { day: "Day 1-20", title: "Nursery Preparation", desc: "Sow seeds in nursery beds. Keep moist." },
            { day: "Day 21-25", title: "Transplanting", desc: "Move seedlings to flooded main field." },
            { day: "Day 40-50", title: "Tillering Stage", desc: "Critical irrigation needed. Apply top dressing (Urea)." },
            { day: "Day 60-80", title: "Panicle Initiation", desc: "Watch for stem borers. Final NPK dose." },
            { day: "Day 110-120", title: "Harvest", desc: "Drain water 10 days before cutting. Grains should be golden." }
        ],
        maize: [
            { day: "Day 1-5", title: "Sowing", desc: "Plantseeds 5cm deep on ridges." },
            { day: "Day 20-25", title: "Knee High Stage", desc: "First weeding and Nitrogen application." },
            { day: "Day 45-50", title: "Tasseling", desc: "Critical water stage. Watch for Fall Armyworm." },
            { day: "Day 85-100", title: "Maturity", desc: "Cobs turn dry, husks fade white. Ready to harvest." }
        ],
        cotton: [
            { day: "Day 1-5", title: "Germination", desc: "Sow on ridges. Ensure soil moisture." },
            { day: "Day 30-40", title: "Vegetative Growth", desc: "Thinning and gap filling. First Urea dose." },
            { day: "Day 60-70", title: "Flowering", desc: "Monitor for Pink Bollworm. Apply Potassium." },
            { day: "Day 120+", title: "Boll Bursting", desc: "Pick fully open white bolls. Avoid contamination." }
        ],
        default: [
            { day: "Phase 1", title: "Sowing", desc: "Prepare land and sow seeds." },
            { day: "Phase 2", title: "Vegetative Growth", desc: "Weed control and irrigation." },
            { day: "Phase 3", title: "Flowering/Fruiting", desc: "Pest control and nutrition." },
            { day: "Phase 4", title: "Harvest", desc: "Gather produce when mature." }
        ]
    }
};

// Render Timeline
function renderTimeline(cropName) {
    const timelineContainer = document.getElementById('crop-timeline');
    const cropKey = cropName.toLowerCase();
    const timelineData = KNOWLEDGE_BASE.timelines[cropKey] || KNOWLEDGE_BASE.timelines.default;

    // Update active crop display
    document.getElementById('active-crop-name').textContent = cropName.toUpperCase();

    // Generate HTML
    let html = '';
    timelineData.forEach(item => {
        html += `
            <div class="timeline-item">
                <span style="font-size:0.8rem; font-weight:bold; color:var(--primary);">${item.day}</span>
                <h4>${item.title}</h4>
                <p>${item.desc}</p>
            </div>
        `;
    });
    timelineContainer.innerHTML = html;
}

// Check saved crop on load
const savedCrop = localStorage.getItem('activeCrop');
if (savedCrop) {
    renderTimeline(savedCrop);
}

// "Start Journey" Button Logic
const setActiveBtn = document.getElementById('set-active-crop-btn');
if (setActiveBtn) {
    setActiveBtn.addEventListener('click', () => {
        const cropName = document.getElementById('crop-name').textContent;
        localStorage.setItem('activeCrop', cropName);
        renderTimeline(cropName);

        // Go to Dashboard
        document.querySelector('[data-tab="dashboard"]').click();
        alert(`Journey Started for ${cropName}! Check your Dashboard.`);
    });
}

if (chatForm) {
    chatForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = document.getElementById('chat-input');
        const text = input.value.toLowerCase();
        if (!text) return;

        // User Msg
        chatHistory.innerHTML += `<div class="chat-msg user">${input.value}</div>`;
        input.value = '';

        // Smart Offline Chat Logic
        let response = "I generally advise on Irrigation, Pests, Fertilizers, and Seasons. Try specific questions like 'fertilizer for rice'.";

        const crops = ['rice', 'maize', 'cotton', 'wheat', 'sugarcane', 'tomato', 'potato', 'chilli'];
        let detectedCrop = crops.find(c => text.includes(c));

        // Keyword Matching
        if (text.includes('irrigation') || text.includes('water') || text.includes('drink')) {
            if (detectedCrop) {
                response = KNOWLEDGE_BASE.irrigation[detectedCrop] || KNOWLEDGE_BASE.irrigation.default;
            } else {
                response = `Irrigation Guide: ${KNOWLEDGE_BASE.irrigation.default} Which crop are you growing?`;
            }
        }
        else if (text.includes('pest') || text.includes('bug') || text.includes('disease') || text.includes('virus') || text.includes('worm')) {
            if (detectedCrop) {
                response = KNOWLEDGE_BASE.pests[detectedCrop] || KNOWLEDGE_BASE.pests.default;
            } else {
                response = `Pest Control: ${KNOWLEDGE_BASE.pests.default} Mention the crop for specific medicines.`;
            }
        }
        else if (text.includes('season') || text.includes('time') || text.includes('sow') || text.includes('harvest') || text.includes('month')) {
            if (detectedCrop) {
                response = KNOWLEDGE_BASE.seasons[detectedCrop] || KNOWLEDGE_BASE.seasons.default;
            } else {
                response = "Seasonal Calendar: Most Kharif crops are sewn in June-July. Which crop is it?";
            }
        }
        else if (text.includes('fertilizer') || text.includes('yield') || text.includes('npk') || text.includes('nutrient') || text.includes('food')) {
            if (detectedCrop) {
                response = KNOWLEDGE_BASE.fertilizer[detectedCrop] || KNOWLEDGE_BASE.fertilizer.default;
            } else {
                response = `Nutrient Plan: ${KNOWLEDGE_BASE.fertilizer.default}`;
            }
        }
        else if (text.includes('hello') || text.includes('hi')) {
            response = "Hello Farmer! I'm upgraded with knowledge on Fertilizers, Pests, and Water. Ask me anything!";
        }
        else if (detectedCrop) {
            // If only crop name is mentioned, give a summary
            response = `**${detectedCrop.toUpperCase()} Snapshot:**<br>
            💧 Water: ${KNOWLEDGE_BASE.irrigation[detectedCrop] || 'Standard'}<br>
            🧪 Feed: ${KNOWLEDGE_BASE.fertilizer[detectedCrop] || 'Standard'}`;
        }

        // Simulate thinking delay with "typing" effect
        setTimeout(() => {
            chatHistory.innerHTML += `<div class="chat-msg ai">${response}</div>`;
            chatHistory.scrollTop = chatHistory.scrollHeight;
        }, 400);

        chatHistory.scrollTop = chatHistory.scrollHeight;
    });
}

const API_URL = 'http://192.168.10.38:5001';

// Prediction & Advisory Generation
const predictionForm = document.getElementById('prediction-form');
const resultSection = document.getElementById('prediction-result');
const advisoryBox = document.getElementById('advisory-box');
const advisoryList = document.getElementById('full-advisory-list');

if (predictionForm) {
    predictionForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = document.getElementById('predict-submit');
        const originalText = btn.textContent;
        btn.textContent = 'Analyzing Soil...';

        const fd = new FormData(predictionForm);

        // Parse NPK string (supports "90-42-43", "90 42 43", "90,42,43")
        const npkStr = fd.get('npk') || "90-42-43";
        const parts = npkStr.split(/[\s,-]+/).map(Number);

        const n = parts[0] || 0;
        const p = parts[1] || 0;
        const k = parts[2] || 0;

        const data = {
            n: n,
            p: p,
            k: k,
            temperature: parseFloat(fd.get('temperature')),
            humidity: parseFloat(fd.get('humidity')),
            ph: parseFloat(fd.get('ph')),
            rainfall: parseFloat(fd.get('rainfall'))
        };

        try {
            const res = await fetch(`${API_URL}/predict`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(data)
            });
            const result = await res.json();

            if (result.status === 'success') {
                document.getElementById('crop-name').textContent = result.prediction.toUpperCase();
                document.getElementById('active-crop-name').textContent = result.prediction.toUpperCase();

                // --- Advanced Advisory Logic ---
                let irrigationSchedule = "Standard weekly watering.";
                let pestAlert = result.advisory.pest_risk;

                // Irrigation Schedule based on Rainfall
                if (data.rainfall < 100) {
                    irrigationSchedule = "⚠️ <strong>Drought Risk:</strong><br>• Day 1: Heavy watering (6 AM)<br>• Day 4: Light watering<br>• Day 7: Check soil moisture";
                } else if (data.rainfall > 200) {
                    irrigationSchedule = "🌧️ <strong>High Rainfall:</strong><br>• Ensure drainage channels are open.<br>• Skip watering if rain > 20mm/day.";
                } else {
                    irrigationSchedule = "✅ <strong>Optimal:</strong><br>• Water every 3-4 days.<br>• Maintain established schedule.";
                }

                // Soil-Based Pest Alert
                if (data.ph < 5.5) {
                    pestAlert += "<br><br>⚠️ <strong>Acidic Soil Hazard:</strong> Increased risk of Fusarium Wilt. Apply Liming material.";
                } else if (data.ph > 7.5) {
                    pestAlert += "<br><br>⚠️ <strong>Alkaline Soil Hazard:</strong> zinc deficiency likely. Watch for leaf yellowing.";
                }

                if (data.n > 120) {
                    pestAlert += "<br>⚠️ <strong>High Nitrogen:</strong> Succulent plants attract Stem Borers & Aphids. Reduce Urea.";
                }

                const adviceHtml = `
                    <div class="advisory-item">
                        <strong>🚿 Smart Irrigation Schedule:</strong><br>${irrigationSchedule}
                    </div>
                    <div class="advisory-item">
                        <strong>🗓️ Seasonal Calendar:</strong><br>${result.advisory.calendar}
                    </div>
                    <div class="advisory-item">
                        <strong>🛡️ Soil-Based Pest Control:</strong><br>${pestAlert}
                    </div>
                    <div class="advisory-item">
                        <strong>🧪 Fertilizer Plan:</strong><br>${result.advisory.fertilizer}
                    </div>
                `;
                advisoryBox.innerHTML = adviceHtml;
                advisoryList.innerHTML = adviceHtml;
                resultSection.style.display = 'block';

                nutrientChart.data.datasets[0].data = [data.n, data.p, data.k];
                nutrientChart.update();
            }
        } catch (err) {
            alert("Connection Error. Check if AI Server is running.");
        } finally {
            btn.textContent = originalText;
        }
    });
}
