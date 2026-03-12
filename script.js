lucide.createIcons();

let isMeasuring = false;
let timeLeft = 10;
let currentDb = 30;
let averageDb = null;
let statsData = null;
let historyData = [];
let timerInterval;

let audioContext = null;
let analyser = null;
let mediaStreamSource = null;
let animationFrameId = null;
let dbReadings = [];
let freqReadings = [];

const getNPIData = (db) => {
    const npiScore = Math.min(100, Math.max(0, Math.round(((db - 30) / 90) * 100)));
    if (db < 55) return { category: 'Safe', color: 'bg-green-500', text: 'text-green-500', border: 'border-green-500', score: npiScore, desc: 'Perfect environment for rest and deep sleep.' };
    if (db < 70) return { category: 'Moderate', color: 'bg-yellow-500', text: 'text-yellow-500', border: 'border-yellow-500', score: npiScore, desc: 'Acceptable for normal daytime activities and light work.' };
    if (db < 85) return { category: 'Unhealthy', color: 'bg-orange-500', text: 'text-orange-500', border: 'border-orange-500', score: npiScore, desc: 'Prolonged exposure may cause stress and fatigue.' };
    return { category: 'Dangerous', color: 'bg-red-600', text: 'text-red-600', border: 'border-red-600', score: npiScore, desc: 'High risk of hearing damage. Leave the area immediately!' };
};

const getDynamicContent = (category) => {
    switch (category) {
        case 'Safe': return {
            health: [{ title: "Peace & Calm", desc: "Perfectly quiet. No negative impact on your ears or brain. Optimal for resting and rejuvenating." }],
            precautions: "No special precautions needed. Enjoy the tranquility and go about your day without worry.",
            dos: ["Enjoy the natural sounds and peaceful environment.", "Take advantage of this time for deep focus, studying, or meditation."],
            donts: ["Don't unnecessarily increase volume levels or create disruptive noises.", "Try not to spoil this rare, quiet environment."]
        };
        case 'Moderate': return {
            health: [
                { title: "Mild Fatigue", desc: "Fine for everyday tasks, but constant background noise can lead to slight mental exhaustion." },
                { title: "Reduced Focus", desc: "If you're studying or working deeply, continuous noise might distract you and break your flow." }
            ],
            precautions: "If you need deep focus, consider taking short breaks in a quieter space or keeping doors closed.",
            dos: ["Listen to light instrumental music to mask distracting background noises.", "Keep doors and windows closed if the noise is coming from outside."],
            donts: ["Don't turn up the TV or speaker volume excessively to overpower the noise.", "Avoid working in this environment for several hours without taking a break."]
        };
        case 'Unhealthy': return {
            health: [
                { title: "Stress & Hypertension", desc: "Constant exposure triggers stress hormones and can elevate blood pressure over time." },
                { title: "Hearing Sensitivity Drop", desc: "Long exposure can tire out the tiny nerves in your ears, temporarily reducing sensitivity." },
                { title: "Sleep Disturbance", desc: "Poor environment for sleep; it fragments rest cycles and will leave you feeling tired the next day." }
            ],
            precautions: "Give your ears a break! It's not safe to stay in this environment for long periods without ear protection.",
            dos: ["Use earplugs or noise-canceling headphones immediately.", "Take a 10-15 minute quiet break every single hour.", "Turn off or lower the volume of the noise source if possible."],
            donts: ["Don't try to drown out the noise by blasting music through your earphones.", "Do not try to sleep in this environment; your brain won't fully rest."]
        };
        case 'Dangerous': return {
            health: [
                { title: "Permanent Ear Damage", desc: "WARNING! This noise level can permanently damage your eardrums almost instantly." },
                { title: "Severe Hearing Loss", desc: "Prolonged exposure without protection will lead to irreversible, permanent hearing loss." },
                { title: "Extreme Physical Stress", desc: "High decibels directly spike heart rate, induce headaches, and trigger extreme physical stress." }
            ],
            precautions: "🚨 EMERGENCY: LEAVE THIS AREA IMMEDIATELY or wear heavy-duty ear protection. This zone is highly unsafe!",
            dos: ["Wear heavy-duty ear protection (earmuffs + earplugs) immediately.", "Evacuate the noisy area as fast as possible and find a quiet zone.", "If this is your workplace, report the lack of safety gear to management immediately.", "Consult an ENT doctor right away if you experience ear pain or ringing (tinnitus)."],
            donts: ["Do NOT stay here for more than 5-10 minutes without ear protection.", "Never ignore ringing in your ears (tinnitus)—it's the first sign of permanent damage.", "Under NO circumstances should you use earphones to listen to loud music here; it will cause double the damage!"]
        };
        default: return getDynamicContent('Safe');
    }
};

function switchView(viewName) {
    document.getElementById('view-dashboard').classList.add('hidden');
    document.getElementById('view-guidelines').classList.add('hidden');
    document.getElementById('view-history').classList.add('hidden');

    document.getElementById('view-' + viewName).classList.remove('hidden');

    const navs = ['dashboard', 'guidelines', 'history'];
    navs.forEach(nav => {
        const el = document.getElementById('nav-' + nav);
        if (nav === viewName) {
            el.className = 'transition-colors text-blue-600';
        } else {
            el.className = 'transition-colors text-slate-500 hover:text-slate-800';
        }
    });
}

function updateDashboardUI() {
    const dbCircle = document.getElementById('db-circle');
    const npiBadgeContainer = document.getElementById('npi-badge-container');
    const npiText = document.getElementById('npi-text');
    const statusDesc = document.getElementById('status-desc');
    const equivalentText = document.getElementById('status-equivalent');
    const topGlow = document.getElementById('top-glow');

    dbCircle.className = "w-56 h-56 rounded-full bg-white border-8 flex flex-col items-center justify-center shadow-lg transition-colors duration-500 relative z-10";
    npiBadgeContainer.className = "px-6 py-2 rounded-full border bg-opacity-10 mb-8 transition-colors duration-300";
    npiText.className = "font-bold uppercase tracking-wide";
    topGlow.className = "absolute top-0 left-0 w-full h-2 transition-colors duration-500";

    if (!isMeasuring && averageDb === null) {
        dbCircle.classList.add('border-slate-200');
        npiBadgeContainer.classList.add('border-slate-200', 'bg-slate-200');
        npiText.classList.add('text-slate-500');
        topGlow.classList.add('bg-slate-200');

        document.getElementById('circle-content-standby').classList.remove('hidden');
        document.getElementById('circle-content-live').classList.add('hidden');
        document.getElementById('pulse-ring').classList.add('hidden');

        npiText.innerText = "NPI Scanner Ready";
        statusDesc.innerText = "Press start below to analyze your environmental noise footprint.";
        equivalentText.innerText = "---";
    } else {
        const npiInfo = getNPIData(currentDb);

        dbCircle.classList.add(npiInfo.border);
        npiBadgeContainer.classList.add(npiInfo.border, npiInfo.color);
        npiText.classList.add(npiInfo.text);
        topGlow.classList.add(npiInfo.color);

        document.getElementById('circle-content-standby').classList.add('hidden');
        document.getElementById('circle-content-live').classList.remove('hidden');
        document.getElementById('db-value').innerText = currentDb;

        if (isMeasuring) {
            document.getElementById('pulse-ring').classList.remove('hidden');
            document.getElementById('pulse-ring').className = `absolute inset-0 rounded-full opacity-20 animate-ping ${npiInfo.color}`;
            document.getElementById('avg-label').classList.add('hidden');
            npiText.innerText = "Calculating...";
        } else {
            document.getElementById('pulse-ring').classList.add('hidden');
            document.getElementById('avg-label').classList.remove('hidden');
            npiText.innerText = `NPI: ${npiInfo.score} - ${npiInfo.category}`;
        }

        statusDesc.innerText = npiInfo.desc;

        let eqStr = 'Quiet Library';
        if (currentDb >= 40) eqStr = 'Normal Conversation';
        if (currentDb >= 60) eqStr = 'City Traffic';
        if (currentDb >= 80) eqStr = 'Factory Machine';
        if (currentDb >= 100) eqStr = 'Siren / Loud Concert';
        equivalentText.innerText = eqStr;
    }
}

function populatePostMeasurementUI() {
    if (!statsData) return;

    document.getElementById('stat-max').innerText = statsData.max;
    document.getElementById('stat-min').innerText = statsData.min;
    document.getElementById('stat-var').innerText = statsData.variance;
    document.getElementById('stat-freq').innerText = statsData.freq;

    let freqType = 'mid-range sounds typically associated with human conversation or general city ambiance';
    if (statsData.freq < 300) freqType = 'a low-frequency rumble like heavy traffic, AC units, or machinery';
    else if (statsData.freq > 2000) freqType = 'high-pitched noises like sirens, alarms, or whistles';

    document.getElementById('stat-insight').innerHTML = `<strong>Analysis Insight:</strong> Noise levels fluctuated by ${statsData.variance} dB during the recording. An average pitch of ${statsData.freq} Hz indicates ${freqType}.`;

    const npiInfo = getNPIData(averageDb);
    const dynamicContent = getDynamicContent(npiInfo.category);

    const healthGlow = document.getElementById('health-glow');
    healthGlow.className = `absolute top-0 right-0 w-48 h-48 blur-3xl rounded-full opacity-20 ${npiInfo.color}`;

    const healthList = document.getElementById('health-list');
    healthList.innerHTML = dynamicContent.health.map((impact, idx) => `
        <div class="flex flex-col space-y-3 bg-white/5 p-6 rounded-2xl border border-white/10">
            <div class="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                <span class="text-base font-bold">${idx + 1}</span>
            </div>
            <div>
                <h4 class="font-bold mb-2 text-lg ${npiInfo.text}">${impact.title}</h4>
                <p class="text-sm text-slate-300 font-medium leading-relaxed">${impact.desc}</p>
            </div>
        </div>
    `).join('');

    const precBox = document.getElementById('precautions-box');
    precBox.className = `w-full rounded-3xl border p-6 md:p-8 flex items-center space-x-4 shadow-sm ${npiInfo.category === 'Dangerous' ? 'bg-red-50 border-red-200 text-red-900' : 'bg-slate-50 border-slate-200 text-slate-800'}`;
    document.getElementById('precautions-text').innerText = dynamicContent.precautions;

    document.getElementById('dos-list').innerHTML = dynamicContent.dos.map(doItem => `
        <li class="flex items-start space-x-3 bg-green-50/50 p-3 rounded-xl border border-green-100">
            <div class="w-6 h-6 rounded-full bg-green-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i data-lucide="check-circle" class="w-3.5 h-3.5 text-green-700"></i>
            </div>
            <p class="text-slate-700 font-medium text-sm leading-relaxed">${doItem}</p>
        </li>
    `).join('');

    document.getElementById('donts-list').innerHTML = dynamicContent.donts.map(dontItem => `
        <li class="flex items-start space-x-3 bg-red-50/50 p-3 rounded-xl border border-red-100">
            <div class="w-6 h-6 rounded-full bg-red-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                <i data-lucide="x-circle" class="w-3.5 h-3.5 text-red-700"></i>
            </div>
            <p class="text-slate-700 font-medium text-sm leading-relaxed">${dontItem}</p>
        </li>
    `).join('');

    lucide.createIcons();
}

async function startMeasurement() {
    try {
        document.getElementById('permission-error').classList.add('hidden');

        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

        const AudioContext = window.AudioContext || window.webkitAudioContext;
        audioContext = new AudioContext();
        analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048;

        mediaStreamSource = audioContext.createMediaStreamSource(stream);
        mediaStreamSource.connect(analyser);

        isMeasuring = true;
        timeLeft = 10;
        averageDb = null;
        statsData = null;
        dbReadings = [];
        freqReadings = [];

        document.getElementById('ui-start').classList.add('hidden');
        document.getElementById('ui-progress').classList.remove('hidden');
        document.getElementById('pre-measurement-info').classList.add('hidden');
        document.getElementById('post-measurement-info').classList.add('hidden');

        updateDashboardUI();

        timerInterval = setInterval(() => {
            timeLeft--;
            document.getElementById('time-left').innerText = timeLeft + 's remaining';
            document.getElementById('progress-bar').style.width = ((10 - timeLeft) * 10) + '%';

            if (timeLeft <= 0) {
                stopMeasurement();
            }
        }, 1000);

        processAudio();

    } catch (err) {
        console.error(err);
        document.getElementById('permission-error').classList.remove('hidden');
    }
}

function processAudio() {
    if (!analyser || !isMeasuring) return;

    const dataArray = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(dataArray);

    let sumSquares = 0.0;
    for (let i = 0; i < dataArray.length; i++) {
        sumSquares += dataArray[i] * dataArray[i];
    }
    const rms = Math.sqrt(sumSquares / dataArray.length);

    const bufferLength = analyser.frequencyBinCount;
    const freqDataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(freqDataArray);

    let peakVal = 0;
    let peakIndex = 0;
    for (let i = 0; i < bufferLength; i++) {
        if (freqDataArray[i] > peakVal) {
            peakVal = freqDataArray[i];
            peakIndex = i;
        }
    }
    const nyquist = audioContext.sampleRate / 2;
    const currentFreq = (peakIndex / bufferLength) * nyquist;
    if (currentFreq > 0) freqReadings.push(currentFreq);

    let db = 20 * Math.log10(rms) + 110;
    if (db < 30 || !isFinite(db)) db = 30;
    if (db > 120) db = 120;

    currentDb = Math.round(db);
    dbReadings.push(currentDb);

    updateDashboardUI();

    animationFrameId = requestAnimationFrame(processAudio);
}

function stopMeasurement() {
    isMeasuring = false;
    clearInterval(timerInterval);

    if (animationFrameId) cancelAnimationFrame(animationFrameId);
    if (mediaStreamSource) mediaStreamSource.disconnect();
    if (audioContext && audioContext.state !== 'closed') audioContext.close();

    document.getElementById('ui-start').classList.remove('hidden');
    document.getElementById('ui-progress').classList.add('hidden');
    document.getElementById('progress-bar').style.width = '0%';
    document.getElementById('time-left').innerText = '10s remaining';

    if (dbReadings.length > 0) {
        const sum = dbReadings.reduce((a, b) => a + b, 0);
        averageDb = Math.round(sum / dbReadings.length);
        currentDb = averageDb;

        const maxDb = Math.max(...dbReadings);
        const minDb = Math.min(...dbReadings);

        let avgFreq = 0;
        if (freqReadings.length > 0) {
            avgFreq = Math.round(freqReadings.reduce((a, b) => a + b, 0) / freqReadings.length);
        }

        statsData = {
            min: minDb,
            max: maxDb,
            freq: avgFreq,
            variance: maxDb - minDb
        };

        const npiInfo = getNPIData(averageDb);

        const newReading = {
            id: Date.now(),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            db: averageDb,
            npi: npiInfo
        };

        historyData.unshift(newReading);
        if (historyData.length > 10) historyData.pop();

        populatePostMeasurementUI();
        updateDashboardUI();
        renderHistory();

        document.getElementById('post-measurement-info').classList.remove('hidden');
    }
}

function renderHistory() {
    const emptyState = document.getElementById('history-empty');
    const listState = document.getElementById('history-list');
    const btnClear = document.getElementById('btn-clear-history');

    if (historyData.length === 0) {
        emptyState.classList.remove('hidden');
        listState.classList.add('hidden');
        btnClear.classList.add('hidden');
    } else {
        emptyState.classList.add('hidden');
        listState.classList.remove('hidden');
        btnClear.classList.remove('hidden');

        listState.innerHTML = historyData.map(item => `
            <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-blue-300 transition-colors">
                <div class="flex items-center space-x-4">
                    <div class="w-16 h-16 rounded-full flex items-center justify-center border-4 ${item.npi.border} bg-slate-50">
                        <span class="text-xl font-black text-slate-800">${item.db}</span>
                    </div>
                    <div>
                        <span class="inline-block px-3 py-1 rounded-full text-xs font-bold text-white mb-1 ${item.npi.color}">
                            ${item.npi.category} (NPI: ${item.npi.score})
                        </span>
                        <div class="flex items-center text-sm font-semibold text-slate-500">
                            <i data-lucide="clock" class="w-4 h-4 mr-1"></i> ${item.time}
                        </div>
                    </div>
                </div>
                <div class="sm:text-right max-w-xs text-sm text-slate-600 font-medium">
                    ${item.npi.desc}
                </div>
            </div>
        `).join('');
        lucide.createIcons();
    }
}

function clearHistory() {
    historyData = [];
    renderHistory();
}

updateDashboardUI();
renderHistory();