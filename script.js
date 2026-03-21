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
    if (db < 55) return { category: 'Safe', colorClass: 'text-emerald-600', borderClass: 'border-emerald-300', bgClass: 'bg-emerald-400', bgSoftClass: 'bg-emerald-50', score: npiScore, desc: 'Optimal environment for sustained focus and rest.' };
    if (db < 70) return { category: 'Moderate', colorClass: 'text-amber-600', borderClass: 'border-amber-300', bgClass: 'bg-amber-400', bgSoftClass: 'bg-amber-50', score: npiScore, desc: 'Acceptable ambient noise for standard daytime activities.' };
    if (db < 85) return { category: 'Unhealthy', colorClass: 'text-orange-600', borderClass: 'border-orange-300', bgClass: 'bg-orange-400', bgSoftClass: 'bg-orange-50', score: npiScore, desc: 'Elevated noise levels. Prolonged exposure causes fatigue.' };
    return { category: 'Dangerous', colorClass: 'text-rose-600', borderClass: 'border-rose-300', bgClass: 'bg-rose-400', bgSoftClass: 'bg-rose-50', score: npiScore, desc: 'Hazardous noise levels detected. Protect hearing immediately.' };
};

const getDynamicContent = (category) => {
    switch (category) {
        case 'Safe': return {
            health: [
                { icon: 'moon', title: "Auditory Rest", desc: "No negative impact on auditory nerves. Ideal conditions for cognitive recovery." },
                { icon: 'heart', title: "Low Stress", desc: "Maintains low cortisol levels and healthy blood pressure." },
                { icon: 'brain', title: "Deep Focus", desc: "Zero auditory distraction, perfect for high-concentration tasks." }
            ],
            dos: ["Maintain this environment for deep work.", "Utilize this space for rest and recovery."],
            donts: ["Introduce unnecessary background noise."]
        };
        case 'Moderate': return {
            health: [
                { icon: 'battery-medium', title: "Mild Fatigue", desc: "Continuous exposure may lead to subtle cognitive load and distraction." },
                { icon: 'activity', title: "Normal Response", desc: "Heart rate remains stable, but minor stress markers can rise." },
                { icon: 'coffee', title: "Energy Drain", desc: "Extended periods in this noise level slowly deplete your mental energy." }
            ],
            dos: ["Use sound dampening (closed windows, doors).", "Mask distracting sounds with low-level ambient audio if necessary."],
            donts: ["Work continuously for 4+ hours without an auditory break."]
        };
        case 'Unhealthy': return {
            health: [
                { icon: 'trending-up', title: "Elevated Stress", desc: "Triggers stress response, potentially elevating baseline blood pressure." },
                { icon: 'ear-off', title: "Temporary Shift", desc: "Auditory sensitivity temporarily decreases after prolonged exposure." },
                { icon: 'frown', title: "Mood Impact", desc: "Can lead to irritability and reduced patience levels." }
            ],
            dos: ["Implement regular 15-minute breaks in quiet zones.", "Consider noise-canceling peripherals."],
            donts: ["Attempt to mask the noise by raising headphone volumes.", "Sleep in this noisy environment."]
        };
        case 'Dangerous': return {
            health: [
                { icon: 'alert-triangle', title: "Permanent Damage", desc: "Immediate risk of acoustic trauma to the inner ear structures." },
                { icon: 'zap', title: "Systemic Stress", desc: "Induces severe physiological stress responses and headaches." },
                { icon: 'volume-x', title: "Tinnitus Risk", desc: "High likelihood of developing permanent ringing in the ears." }
            ],
            dos: ["Evacuate the area immediately.", "Utilize industrial-grade ear protection if presence is mandatory.", "Consult a doctor if ear pain occurs."],
            donts: ["Remain exposed for >10 minutes.", "Ignore ringing sensations (tinnitus).", "Use earphones to listen to music here."]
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
            el.className = 'px-5 py-2.5 rounded-xl transition-all border-4 text-white chunky-btn kitchen-btn-primary';
        } else {
            el.className = 'px-5 py-2.5 rounded-xl transition-all border-4 border-transparent font-bold text-slate-500 hover:text-slate-900 hover:bg-stone-100';
        }
    });
}

function updateDashboardUI() {
    const dbCircle = document.getElementById('db-circle');
    const npiBadge = document.getElementById('npi-badge-container');
    const npiDot = document.getElementById('npi-dot');
    const npiText = document.getElementById('npi-text');
    const statusDesc = document.getElementById('status-desc');
    const equivalentText = document.getElementById('status-equivalent');
    const pulseRing = document.getElementById('pulse-ring');
    const restartLabel = document.getElementById('restart-label');

    if (!isMeasuring && averageDb === null) {
        dbCircle.className = "w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-white border-[12px] border-stone-200 flex flex-col items-center justify-center chunky-circle relative z-10 cursor-pointer hover:scale-[1.02] group";

        npiBadge.classList.add('hidden');
        document.getElementById('circle-content-standby').classList.remove('hidden');
        document.getElementById('circle-content-live').classList.add('hidden');
        pulseRing.classList.add('hidden');

        statusDesc.innerText = "The system is standing by. Tap the giant circle to capture and analyze the sound levels in your environment.";
        equivalentText.innerText = "---";
    } else {
        const npiInfo = getNPIData(currentDb);

        if (isMeasuring) {
            dbCircle.className = `w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-white border-[12px] ${npiInfo.borderClass} flex flex-col items-center justify-center chunky-circle relative z-10`;

            npiBadge.classList.remove('hidden');
            npiBadge.className = `px-6 py-2.5 rounded-2xl border-4 transition-colors duration-300 flex items-center space-x-3 shadow-sm relative z-10 -mt-3 mb-8 ${npiInfo.borderClass} ${npiInfo.bgSoftClass}`;
            npiDot.className = `w-3 h-3 rounded-full ${npiInfo.bgClass} animate-pulse`;
            npiText.className = `text-sm font-black uppercase tracking-wider ${npiInfo.colorClass}`;
            npiText.innerText = "Calculating...";

            pulseRing.classList.remove('hidden');
            pulseRing.className = `absolute inset-0 rounded-full animate-gentle-pulse ${npiInfo.bgClass}`;

            document.getElementById('avg-label').classList.add('hidden');
            restartLabel.classList.add('hidden');
        } else {
            dbCircle.className = `w-72 h-72 sm:w-80 sm:h-80 rounded-full bg-white border-[12px] ${npiInfo.borderClass} flex flex-col items-center justify-center chunky-circle relative z-10 cursor-pointer hover:scale-[1.02] group`;

            npiBadge.classList.remove('hidden');
            npiBadge.className = `px-6 py-2.5 rounded-2xl border-4 transition-colors duration-300 flex items-center space-x-3 shadow-sm relative z-10 -mt-3 mb-8 ${npiInfo.borderClass} ${npiInfo.bgSoftClass}`;
            npiDot.className = `w-3 h-3 rounded-full ${npiInfo.bgClass}`;
            npiText.className = `text-sm font-black uppercase tracking-wider ${npiInfo.colorClass}`;
            npiText.innerText = `NPI: ${npiInfo.score} (${npiInfo.category})`;

            pulseRing.classList.add('hidden');
            document.getElementById('avg-label').classList.remove('hidden');
            restartLabel.classList.remove('hidden');
        }

        document.getElementById('circle-content-standby').classList.add('hidden');
        document.getElementById('circle-content-live').classList.remove('hidden');
        document.getElementById('db-value').innerText = currentDb;

        statusDesc.innerText = npiInfo.desc;

        let eqStr = 'Quiet Library / Whisper';
        if (currentDb >= 40) eqStr = 'Normal Conversation';
        if (currentDb >= 60) eqStr = 'City Traffic';
        if (currentDb >= 80) eqStr = 'Industrial Machine';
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

    let freqType = 'a balanced mid-range bandwidth typical of human conversation or standard city ambiance';
    if (statsData.freq < 300) freqType = 'a low-frequency rumble, often indicative of heavy machinery, traffic, or HVAC systems';
    else if (statsData.freq > 2000) freqType = 'a high-frequency spectrum, typical of alarms, sirens, or mechanical friction';

    document.getElementById('stat-insight').innerHTML = `<strong>Data Insight:</strong> The audio signal fluctuated by ${statsData.variance} dB during the sampling window. The dominant pitch was detected at ${statsData.freq} Hz, indicating ${freqType}.`;

    const npiInfo = getNPIData(averageDb);
    const dynamicContent = getDynamicContent(npiInfo.category);

    const healthList = document.getElementById('health-list');
    healthList.innerHTML = dynamicContent.health.map((impact) => `
        <div class="chunky-card p-6 flex flex-col items-start hover:-translate-y-1">
            <div class="w-14 h-14 rounded-[1.2rem] ${npiInfo.bgSoftClass} flex items-center justify-center mb-5 border-4 ${npiInfo.borderClass}">
                <i data-lucide="${impact.icon}" class="w-7 h-7 ${npiInfo.colorClass}"></i>
            </div>
            <h4 class="font-black text-xl text-slate-900 mb-2">${impact.title}</h4>
            <p class="text-base font-bold text-slate-600 leading-relaxed">${impact.desc}</p>
        </div>
    `).join('');

    document.getElementById('dos-list').innerHTML = dynamicContent.dos.map(item => `
        <li class="flex items-start bg-white border-4 border-emerald-100 p-5 rounded-2xl shadow-sm">
            <i data-lucide="check-circle" class="w-6 h-6 text-emerald-600 mr-4 flex-shrink-0"></i>
            <span class="text-base font-black text-slate-700 leading-relaxed">${item}</span>
        </li>
    `).join('');

    document.getElementById('donts-list').innerHTML = dynamicContent.donts.map(item => `
        <li class="flex items-start bg-white border-4 border-rose-100 p-5 rounded-2xl shadow-sm">
            <i data-lucide="x-circle" class="w-6 h-6 text-rose-600 mr-4 flex-shrink-0"></i>
            <span class="text-base font-black text-slate-700 leading-relaxed">${item}</span>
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

        document.getElementById('ui-progress').classList.remove('hidden');
        document.getElementById('pre-measurement-info').classList.add('hidden');
        document.getElementById('post-measurement-info').classList.add('hidden');

        updateDashboardUI();

        timerInterval = setInterval(() => {
            timeLeft--;
            document.getElementById('time-left').innerText = timeLeft + 's';
            document.getElementById('progress-bar').style.width = ((10 - timeLeft) * 10) + '%';

            if (timeLeft <= 0) stopMeasurement();
        }, 1000);

        processAudio();

    } catch (err) {
        console.error("Mic error:", err);
        document.getElementById('permission-error').classList.remove('hidden');
    }
}

function processAudio() {
    if (!analyser || !isMeasuring) return;

    const dataArray = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(dataArray);

    let sumSquares = 0.0;
    for (let i = 0; i < dataArray.length; i++) sumSquares += dataArray[i] * dataArray[i];
    const rms = Math.sqrt(sumSquares / dataArray.length);

    const bufferLength = analyser.frequencyBinCount;
    const freqDataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(freqDataArray);

    let peakVal = 0, peakIndex = 0;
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

    document.getElementById('ui-progress').classList.add('hidden');
    document.getElementById('progress-bar').style.width = '0%';
    document.getElementById('time-left').innerText = '10s';

    if (dbReadings.length > 0) {
        averageDb = Math.round(dbReadings.reduce((a, b) => a + b, 0) / dbReadings.length);
        currentDb = averageDb;

        const maxDb = Math.max(...dbReadings);
        const minDb = Math.min(...dbReadings);
        const avgFreq = freqReadings.length > 0 ? Math.round(freqReadings.reduce((a, b) => a + b, 0) / freqReadings.length) : 0;

        statsData = { min: minDb, max: maxDb, freq: avgFreq, variance: maxDb - minDb };
        const npiInfo = getNPIData(averageDb);

        historyData.unshift({
            id: Date.now(),
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            db: averageDb,
            npi: npiInfo
        });
        if (historyData.length > 15) historyData.pop();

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
            <div class="chunky-card p-6 flex items-center justify-between hover:-translate-y-1">
                <div class="flex items-center space-x-6">
                    <div class="w-16 h-16 rounded-[1.2rem] border-4 ${item.npi.borderClass} ${item.npi.bgSoftClass} flex items-center justify-center">
                        <span class="text-2xl font-black text-slate-800">${item.db}</span>
                    </div>
                    <div>
                        <div class="flex items-center space-x-3 mb-1">
                            <span class="text-base font-black uppercase tracking-wider ${item.npi.colorClass}">${item.npi.category}</span>
                            <span class="text-xs font-black text-slate-500 bg-slate-100 border-2 border-slate-200 px-2 py-0.5 rounded-lg">NPI: ${item.npi.score}</span>
                        </div>
                        <div class="flex items-center text-sm font-bold text-slate-400">
                            <i data-lucide="clock" class="w-4 h-4 mr-1.5"></i> ${item.time}
                        </div>
                    </div>
                </div>
            </div>
        `).join('');
        lucide.createIcons();
    }
}

function clearHistory() { historyData = []; renderHistory(); }

updateDashboardUI();
renderHistory();