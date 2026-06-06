// AIM A.I. v55 - Enhanced Navigation, Route Sharing, Mobile Optimized
const chatArea = document.getElementById('chatArea');
const userInput = document.getElementById('userInput');
const sendBtn = document.getElementById('sendBtn');
let deepSearch = false;
let selCountry = '';
let selDisaster = '';
let map = null;
let marker = null;
let chatHistory = [];
let selectedVehicle = 'car';
let voiceEnabled = false;
let routeLine = null;
let routeMarker = null;
let animInterval = null;
let disasterOverlays = [];
let constructionOverlays = [];
let layersVisible = { disaster_zones: true, construction: false, route: false };
let routeStartCoord = null;
let routeEndCoord = null;
let currentRoute = null;
let settingPoint = 'start'; // 'start' or 'end'
let userLocationContext = null;
let sosAutoDial = localStorage.getItem('aim_sos_autodial') !== '0';
let sosCountdownTimer = null;
let useTraffic = true;

// ========== MOBILE DETECTION ==========
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
const isTablet = /iPad|Android(?!.*Mobile)|Tablet/i.test(navigator.userAgent);

// ========== ACCESSIBILITY (optional larger UI) ==========
let accessibilityMode = localStorage.getItem('aim_accessibility') === '1';

function applyAccessibility() {
    document.body.classList.toggle('accessibility-mode', accessibilityMode);
    const btn = document.getElementById('accessibilityBtn');
    if (btn) {
        btn.setAttribute('aria-pressed', accessibilityMode ? 'true' : 'false');
        btn.classList.toggle('active', accessibilityMode);
    }
}

function toggleAccessibility() {
    accessibilityMode = !accessibilityMode;
    localStorage.setItem('aim_accessibility', accessibilityMode ? '1' : '0');
    applyAccessibility();
    hapticTap();
}

// ========== SYSTEM STATUS ==========
async function fetchSystemStatus() {
    try {
        const [health, countries, zones, construction] = await Promise.all([
            fetch('/health'),
            fetch('/disaster-relief/countries'),
            fetch('/map/disaster-zones'),
            fetch('/map/construction-zones')
        ]);
        const h = await health.json();
        const c = await countries.json();
        const z = await zones.json();
        const b = await construction.json();
        updateStatusPills(h);
        updateFeatureBar(z.total, c.total, b.total);
    } catch (e) {
        updateStatusPills(null);
    }
}

function updateStatusPills(health) {
    const online = document.getElementById('statusOnline');
    const llm = document.getElementById('statusLlm');
    const relief = document.getElementById('statusRelief');
    const onlineText = document.getElementById('statusOnlineText');
    const llmText = document.getElementById('statusLlmText');
    const reliefText = document.getElementById('statusReliefText');

    if (!health) {
        if (onlineText) onlineText.textContent = 'Offline';
        if (online) online.querySelector('.status-dot')?.classList.add('red');
        return;
    }
    if (onlineText) onlineText.textContent = 'Online';
    if (online) online.querySelector('.status-dot')?.classList.remove('red', 'warn');

    const provider = health.llm_provider && health.llm_provider !== 'none'
        ? health.llm_provider.split('(')[0].trim()
        : 'No API key';
    if (llmText) llmText.textContent = provider;
    if (llm) {
        const dot = llm.querySelector('.status-dot');
        if (dot) {
            dot.classList.toggle('warn', provider === 'No API key');
            dot.classList.toggle('red', false);
        }
    }

    const keys = health.api_keys_configured || {};
    if (reliefText) reliefText.textContent = keys.groq || keys.gemini ? 'Relief + AI' : 'Relief only';
}

function updateFeatureBar(zones, countries, construction) {
    const z = document.getElementById('statZones');
    const c = document.getElementById('statCountries');
    const b = document.getElementById('statConstruction');
    if (z) z.textContent = zones ?? '—';
    if (c) c.textContent = countries ?? '—';
    if (b) b.textContent = construction ?? '—';
}

function hapticTap() {
    if (navigator.vibrate) navigator.vibrate(30);
}

function escapeHtml(str) {
    const d = document.createElement('div');
    d.textContent = str;
    return d.innerHTML;
}

// ========== SPEAK TO SEARCH ==========
let speechRecognition = null;
let isListening = false;
let voiceSearchSupported = false;
let selectedVoiceLanguage = localStorage.getItem('aim_voice_language') || 'en-IN';

const VOICE_LANGUAGE_NAMES = {
    'en-IN': 'English (India)',
    'hi-IN': 'Hindi',
    'te-IN': 'Telugu',
    'ta-IN': 'Tamil',
    'ml-IN': 'Malayalam',
    'kn-IN': 'Kannada',
    'mr-IN': 'Marathi',
    'bn-IN': 'Bengali',
    'gu-IN': 'Gujarati',
    'pa-IN': 'Punjabi',
    'ur-IN': 'Urdu',
    'or-IN': 'Odia',
    'as-IN': 'Assamese',
    'ne-NP': 'Nepali',
    'en-US': 'English (US)',
    'en-GB': 'English (UK)',
    'es-ES': 'Spanish',
    'fr-FR': 'French',
    'de-DE': 'German',
    'it-IT': 'Italian',
    'pt-BR': 'Portuguese',
    'ar-SA': 'Arabic',
    'zh-CN': 'Chinese',
    'ja-JP': 'Japanese',
    'ko-KR': 'Korean'
};

function getVoiceLanguageName(code = selectedVoiceLanguage) {
    return VOICE_LANGUAGE_NAMES[code] || code || 'English';
}

function applyVoiceLanguage() {
    const sel = document.getElementById('voiceLangSelect');
    if (sel) sel.value = selectedVoiceLanguage;
    if (speechRecognition) speechRecognition.lang = selectedVoiceLanguage;
}

function setVoiceLanguage(lang) {
    selectedVoiceLanguage = lang || 'en-IN';
    localStorage.setItem('aim_voice_language', selectedVoiceLanguage);
    applyVoiceLanguage();
    updateVoiceSearchUI(false, `Speech language: ${getVoiceLanguageName()}`);
}

function initVoiceSearch() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
        voiceSearchSupported = false;
        const btn = document.getElementById('voiceSearchBtn');
        if (btn) {
            btn.title = 'Voice not supported in this browser — try Chrome or Edge';
            btn.style.opacity = '0.5';
        }
        return;
    }
    voiceSearchSupported = true;
    speechRecognition = new SR();
    speechRecognition.continuous = false;
    speechRecognition.interimResults = true;
    speechRecognition.lang = selectedVoiceLanguage;
    speechRecognition.maxAlternatives = 1;
    applyVoiceLanguage();

    speechRecognition.onstart = () => {
        isListening = true;
        updateVoiceSearchUI(true, 'Listening — speak your query');
        hapticTap();
    };

    speechRecognition.onresult = (event) => {
        let transcript = '';
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
            const t = event.results[i][0].transcript;
            if (event.results[i].isFinal) transcript += t;
            else interim += t;
        }
        const text = (transcript || interim).trim();
        if (text) {
            userInput.value = text;
            updateVoiceSearchUI(true, transcript ? 'Processing…' : 'Receiving audio…');
        }
        if (transcript.trim()) {
            stopVoiceSearch();
            setTimeout(() => sendQuery(), 400);
        }
    };

    speechRecognition.onerror = (event) => {
        const msgs = {
            'not-allowed': 'Please allow microphone access',
            'no-speech': 'I did not hear anything — try again',
            'aborted': '',
            'network': 'Network error — check connection'
        };
        const msg = msgs[event.error] || 'Could not hear you — tap mic again';
        stopVoiceSearch();
        if (msg) {
            updateVoiceSearchUI(false, msg);
            showMobileFeedback(msg, 'error');
        }
    };

    speechRecognition.onend = () => {
        if (isListening) stopVoiceSearch();
    };
}

function updateVoiceSearchUI(listening, hintText) {
    const btn = document.getElementById('voiceSearchBtn');
    const hint = document.getElementById('voiceHint');
    const icon = document.getElementById('voiceSearchIcon');
    if (btn) btn.classList.toggle('listening', listening);
    if (hint) {
        hint.textContent = hintText || '';
        hint.classList.toggle('listening', listening);
    }
    if (icon) {
        icon.className = listening ? 'fas fa-circle-notch fa-spin' : 'fas fa-microphone';
    }
}

function startVoiceSearch() {
    if (!voiceSearchSupported) {
        showMobileFeedback('Use Chrome or Edge for speak-to-search', 'error');
        return;
    }
    applyVoiceLanguage();
    try {
        speechRecognition.start();
    } catch (e) {
        if (isListening) {
            stopVoiceSearch();
            setTimeout(() => startVoiceSearch(), 300);
        } else {
            showMobileFeedback('Tap mic again to speak', 'error');
        }
    }
}

function stopVoiceSearch() {
    isListening = false;
    updateVoiceSearchUI(false, '');
    try {
        if (speechRecognition) speechRecognition.stop();
    } catch (e) { /* ignore */ }
}

function toggleVoiceSearch() {
    hapticTap();
    if (isListening) {
        stopVoiceSearch();
        return;
    }
    startVoiceSearch();
}

function quickVoiceSearch() {
    switchTab('chat');
    setTimeout(() => toggleVoiceSearch(), 200);
}

// ========== RESPONSIVE LAYOUT ==========
function onResize() {
    if (map) {
        map.invalidateSize({ animate: false });
    }
    document.documentElement.style.setProperty('--map-h', `${Math.max(200, Math.min(window.innerHeight * 0.38, 450))}px`);
}

// ========== TOGGLE ==========
function toggleDeep() {
    deepSearch = !deepSearch;
    document.getElementById('toggleSwitch').classList.toggle('on', deepSearch);
}

function toggleTraffic() {
    useTraffic = !useTraffic;
    document.getElementById('trafficToggle')?.classList.toggle('on', useTraffic);
}

function toggleSosAutoDial() {
    sosAutoDial = !sosAutoDial;
    localStorage.setItem('aim_sos_autodial', sosAutoDial ? '1' : '0');
    document.getElementById('sosAutoDialToggle')?.classList.toggle('on', sosAutoDial);
}

function setUserLocation(loc) {
    if (!loc || loc.lat == null || loc.lon == null) return;
    userLocationContext = {
        lat: loc.lat,
        lon: loc.lon,
        city: loc.city || '',
        region: loc.region || '',
        country: loc.country || '',
        country_code: (loc.country_code || loc.countryCode || '').toUpperCase(),
        accuracy: loc.accuracy || loc.source || 'unknown',
        source: loc.source || 'unknown',
        display_name: loc.display_name || `${loc.city}, ${loc.country}`.replace(/^, |, $/g, ''),
    };
    if (userLocationContext.country_code) selCountry = userLocationContext.country_code;
}

function parseLatLon(input) {
    const m = input.match(/^(-?\d+\.?\d*)\s*[,;\s]\s*(-?\d+\.?\d*)$/);
    if (!m) return null;
    const lat = parseFloat(m[1]);
    const lon = parseFloat(m[2]);
    if (lat < -90 || lat > 90 || lon < -180 || lon > 180) return null;
    return { lat, lon };
}

async function resolveLocationInput(input, label) {
    const trimmed = (input || '').trim();
    if (!trimmed) return null;

    const coords = parseLatLon(trimmed);
    if (coords) {
        try {
            const res = await fetch(`/geocode?lat=${coords.lat}&lon=${coords.lon}`);
            const data = await res.json();
            const place = data.results?.[0];
            return {
                lat: coords.lat,
                lon: coords.lon,
                label: place?.display_name || trimmed,
                city: place?.city,
                country_code: place?.country_code,
            };
        } catch (e) {
            return { lat: coords.lat, lon: coords.lon, label: trimmed };
        }
    }

    const res = await fetch(`/geocode?q=${encodeURIComponent(trimmed)}`);
    const data = await res.json();
    if (data.error || !data.results?.length) {
        throw new Error(`Could not find location: ${trimmed}`);
    }
    const best = data.results[0];
    return {
        lat: best.lat,
        lon: best.lon,
        label: best.display_name || trimmed,
        city: best.city,
        country_code: best.country_code,
    };
}

function normalizePhoneForDial(number) {
    return String(number || '').replace(/[^\d+]/g, '');
}

function dialEmergency(number, displayLabel) {
    const tel = normalizePhoneForDial(number);
    if (!tel) {
        showMobileFeedback('No valid emergency number', 'error');
        return;
    }
    if (isMobile || isTablet) {
        window.location.href = `tel:${tel}`;
        speak(`Calling ${displayLabel || number}`);
    } else {
        instantDialDesktop(number);
    }
}

function getCurrentPositionAsync() {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Geolocation not supported'));
            return;
        }
        navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 12000,
            maximumAge: 0,
        });
    });
}

async function fetchSosEmergency(lat, lon) {
    let url = '/sos/emergency?';
    if (lat != null && lon != null) {
        url += `lat=${lat}&lon=${lon}`;
    } else if (userLocationContext?.country_code) {
        url += `country=${userLocationContext.country_code}`;
    }
    const res = await fetch(url);
    return res.json();
}

// ========== API EXPLORER ==========
const API_PRESETS = [
    { id: 'health', label: 'GET /health', method: 'GET', path: '/health', body: null },
    { id: 'info', label: 'GET /api/info', method: 'GET', path: '/api/info', body: null },
    { id: 'chat', label: 'GET /deep-answer', method: 'GET', path: '/deep-answer?user_query=earthquake+safety+tips&deep_search=false', body: null },
    { id: 'relief', label: 'GET /disaster-relief', method: 'GET', path: '/disaster-relief?country=IN&disaster_type=flood', body: null },
    { id: 'countries', label: 'GET /disaster-relief/countries', method: 'GET', path: '/disaster-relief/countries', body: null },
    { id: 'zones', label: 'GET /map/disaster-zones', method: 'GET', path: '/map/disaster-zones', body: null },
    { id: 'construction', label: 'GET /map/construction-zones', method: 'GET', path: '/map/construction-zones', body: null },
    { id: 'locate', label: 'GET /locate-me', method: 'GET', path: '/locate-me', body: null },
    { id: 'route', label: 'GET /route', method: 'GET', path: '/route?start_lat=28.61&start_lon=77.21&end_lat=28.70&end_lon=77.35&vehicle=car&use_traffic=true', body: null },
    { id: 'traffic', label: 'GET /traffic/status', method: 'GET', path: '/traffic/status?lat=28.61&lon=77.21', body: null },
    {
        id: 'share',
        label: 'POST /route/share',
        method: 'POST',
        path: '/route/share',
        body: JSON.stringify({
            route_id: 'demo-route',
            distance_km: 12.5,
            duration_min: 25,
            vehicle: 'car',
            geometry: { type: 'LineString', coordinates: [[77.21, 28.61], [77.35, 28.7]] }
        }, null, 2)
    }
];

let apiPresetsLoaded = false;

function initApiExplorer() {
    if (apiPresetsLoaded) return;
    const sel = document.getElementById('apiPreset');
    if (!sel) return;
    API_PRESETS.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.id;
        opt.textContent = p.label;
        sel.appendChild(opt);
    });
    apiPresetsLoaded = true;
    const base = window.location.origin;
    const urlBar = document.getElementById('urlBar');
    if (urlBar && !urlBar.value.startsWith('http')) {
        urlBar.dataset.base = base;
    }
}

function loadApiPreset() {
    const id = document.getElementById('apiPreset')?.value;
    if (!id) return;
    const preset = API_PRESETS.find(p => p.id === id);
    if (!preset) return;
    document.getElementById('methodSelect').value = preset.method;
    document.getElementById('urlBar').value = preset.path;
    document.getElementById('reqEditor').value = preset.body || '';
}

function resolveRequestUrl(raw) {
    const trimmed = (raw || '').trim();
    if (!trimmed) return window.location.origin + '/health';
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) return trimmed;
    const base = window.location.origin.replace(/\/$/, '');
    return base + (trimmed.startsWith('/') ? trimmed : '/' + trimmed);
}

async function sendRequest() {
    const method = document.getElementById('methodSelect').value;
    const url = resolveRequestUrl(document.getElementById('urlBar').value);
    const bodyRaw = document.getElementById('reqEditor').value.trim();
    const respOut = document.getElementById('respOut');
    const apiMeta = document.getElementById('apiMeta');
    const sendBtn = document.querySelector('.api-send-btn');

    respOut.textContent = 'Sending…';
    respOut.classList.remove('error');
    if (apiMeta) apiMeta.textContent = `${method} ${url}`;
    if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    }

    const options = {
        method,
        headers: { Accept: 'application/json' }
    };

    const hasBody = method !== 'GET' && method !== 'DELETE' && method !== 'HEAD';
    if (hasBody && bodyRaw) {
        try {
            JSON.parse(bodyRaw);
            options.headers['Content-Type'] = 'application/json';
            options.body = bodyRaw;
        } catch (e) {
            respOut.textContent = 'Invalid JSON in request body:\n' + e.message;
            respOut.classList.add('error');
            resetApiSendBtn(sendBtn);
            return;
        }
    } else if (hasBody && !bodyRaw) {
        options.headers['Content-Type'] = 'application/json';
        options.body = '{}';
    }

    const start = performance.now();
    try {
        const res = await fetch(url, options);
        const elapsed = Math.round(performance.now() - start);
        const contentType = res.headers.get('content-type') || '';
        let displayText;
        let data = null;

        if (contentType.includes('application/json')) {
            data = await res.json();
            displayText = JSON.stringify(data, null, 2);
        } else {
            displayText = await res.text();
        }

        respOut.classList.toggle('error', !res.ok);
        respOut.textContent = displayText;
        if (apiMeta) {
            apiMeta.textContent = `${method} ${url} — ${res.status} ${res.statusText} (${elapsed} ms)`;
        }
    } catch (err) {
        respOut.classList.add('error');
        respOut.textContent = 'Request failed:\n' + (err.message || String(err));
        if (apiMeta) apiMeta.textContent = `${method} ${url} — Error`;
    } finally {
        resetApiSendBtn(sendBtn);
    }
}

function resetApiSendBtn(btn) {
    if (!btn) return;
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-play"></i> Send';
}

// ========== TAB SWITCH ==========
function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t => {
        t.classList.remove('active');
        t.setAttribute('aria-selected', 'false');
    });
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));

    const tabs = document.querySelectorAll('.tab');
    if (tab === 'chat') {
        tabs[0].classList.add('active');
        tabs[0].setAttribute('aria-selected', 'true');
        document.getElementById('chatPanel').classList.add('active');
    } else if (tab === 'disaster') {
        tabs[1].classList.add('active');
        tabs[1].setAttribute('aria-selected', 'true');
        document.getElementById('disasterPanel').classList.add('active');
        loadCountries();
        fetchSystemStatus();
        if (map) setTimeout(() => map.invalidateSize({ animate: true }), 100);
    } else if (tab === 'api') {
        tabs[2].classList.add('active');
        tabs[2].setAttribute('aria-selected', 'true');
        document.getElementById('apiPanel').classList.add('active');
        initApiExplorer();
    }
    hapticTap();
}

// ========== ENHANCED SEARCH ==========
function showSearchSuggestions() {
    const input = userInput.value.trim();
    const suggestionsDiv = document.getElementById('searchSuggestions');
    
    if (input.length < 2) {
        suggestionsDiv.classList.remove('show');
        return;
    }
    
    // Search suggestions based on input
    const suggestions = getSearchSuggestions(input);
    
    if (suggestions.length > 0) {
        suggestionsDiv.innerHTML = suggestions.map(s => `
            <div class="search-suggestion" role="button" tabindex="0" data-text="${escapeHtml(s.text)}" onclick="selectSuggestion(this.dataset.text)">
                <i class="fas ${s.icon}"></i>
                <span>${escapeHtml(s.text)}</span>
            </div>
        `).join('');
        suggestionsDiv.classList.add('show');
    } else {
        suggestionsDiv.classList.remove('show');
    }
}

function getSearchSuggestions(query) {
    const suggestions = [
        { text: 'Current weather', icon: 'fa-cloud-sun', action: 'weather' },
        { text: 'Traffic conditions', icon: 'fa-traffic-light', action: 'traffic' },
        { text: 'Emergency numbers', icon: 'fa-exclamation-triangle', action: 'emergency' },
        { text: 'Navigation help', icon: 'fa-route', action: 'navigation' },
        { text: 'Route to nearest hospital', icon: 'fa-hospital', action: 'hospital' },
        { text: 'Find gas stations', icon: 'fa-gas-pump', action: 'gas' },
        { text: 'Parking nearby', icon: 'fa-parking', action: 'parking' },
        { text: 'Local restaurants', icon: 'fa-utensils', action: 'food' }
    ];
    
    return suggestions.filter(s => 
        s.text.toLowerCase().includes(query.toLowerCase())
    ).slice(0, 5);
}

function selectSuggestion(text) {
    userInput.value = text;
    document.getElementById('searchSuggestions').classList.remove('show');
    sendQuery();
}

function quickSearch(type) {
    const queries = {
        navigation: 'How do I calculate an optimal evacuation route with traffic and construction warnings?',
        emergency: 'List emergency and disaster relief contact numbers for my current country.',
        disaster: 'What disaster types are detected in this system and how should I prepare?',
        traffic: 'What are current traffic conditions affecting my route?'
    };
    userInput.value = queries[type] || '';
    sendQuery();
}

// Hide suggestions when clicking outside
document.addEventListener('click', (e) => {
    const suggestionsDiv = document.getElementById('searchSuggestions');
    if (!suggestionsDiv.contains(e.target) && e.target !== userInput) {
        suggestionsDiv.classList.remove('show');
    }
});

// ========== CHAT ==========
function quickAskText(text) {
    userInput.value = text;
    hapticTap();
    if (isMobile || isTablet) userInput.blur();
    sendQuery();
}

function quickAsk(el) {
    quickAskText(el.textContent.trim());
}

function appendReliefSummary(relief) {
    const contacts = relief.emergency_contacts;
    if (!contacts || contacts.error) return;
    const em = contacts.emergency_numbers || {};
    const dtype = relief.disaster_type || 'general';
    let html = `<div class="ai-label"><i class="fas fa-kit-medical"></i> Relief Intel</div>`;
    html += `<p style="margin-bottom:8px">${escapeHtml(relief.message || '')}</p>`;
    if (em.unified) html += `<p><strong>Emergency:</strong> ${escapeHtml(em.unified)}</p>`;
    if (contacts.disaster_specific) {
        const ds = contacts.disaster_specific;
        html += `<p><strong>${escapeHtml(ds.type)}:</strong> ${escapeHtml(ds.helpline)} (${escapeHtml(ds.agency)})</p>`;
    }
    const div = document.createElement('div');
    div.className = 'msg ai';
    div.style.borderColor = 'rgba(255,165,0,.3)';
    div.innerHTML = html;
    chatArea.appendChild(div);
    chatArea.scrollTop = chatArea.scrollHeight;
}

function addMsg(text, sender, badges) {
    const w = document.getElementById('welcomeMsg');
    if (w) w.remove();
    const div = document.createElement('div');
    div.className = `msg ${sender}`;
    if (sender === 'ai') {
        let bh = '';
        if (badges) {
            if (badges.mode_used) bh += `<span class="badge ${badges.mode_used}">${badges.mode_used.replace('_',' ')}</span>`;
            if (badges.cached) bh += '<span class="badge cached"><i class="fas fa-database"></i> cached</span>';
            if (badges.search) bh += '<span class="badge search"><i class="fas fa-search"></i> searched</span>';
            if (badges.disaster) bh += `<span class="badge" style="background:rgba(255,165,0,.15);color:var(--orange)"><i class="fas fa-exclamation-triangle"></i> ${badges.disaster}</span>`;
        }
        let fmt = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>').replace(/\*(.*?)\*/g, '<em>$1</em>');
        div.innerHTML = `<div class="ai-label"><i class="fas fa-robot"></i> AIM A.I.</div>${fmt}<div class="badges">${bh}</div>`;
    } else { 
        div.textContent = text; 
    }
    chatArea.appendChild(div);
    chatArea.scrollTop = chatArea.scrollHeight;
}

function addTyping() {
    const div = document.createElement('div');
    div.className = 'msg ai'; div.id = 'typingInd';
    div.innerHTML = '<div class="ai-label"><i class="fas fa-robot"></i> AIM A.I.</div><div class="typing"><span></span><span></span><span></span></div>';
    chatArea.appendChild(div); 
    chatArea.scrollTop = chatArea.scrollHeight;
}
function removeTyping() { 
    const t = document.getElementById('typingInd'); 
    if (t) t.remove(); 
}

function updateHistory(q, mode, cached) {
    chatHistory.push({q, mode, cached, time: new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})});
    if (chatHistory.length > 10) chatHistory.shift();
    const hp = document.getElementById('historyPanel');
    hp.classList.add('show');
    hp.innerHTML = '<div class="history-title">Memory</div>';
    chatHistory.forEach(h => {
        hp.innerHTML += `<div class="history-item"><span style="color:${h.mode==='deep_search'?'var(--accent2)':'var(--orange)'};font-weight:700;font-size:.6rem">${h.mode}</span>${h.cached?'<i class="fas fa-database" style="color:var(--purple);font-size:.55rem"></i>':''} <span style="color:var(--text3)">${h.time}</span> ${h.q}</div>`;
    });
}

async function sendQuery() {
    stopVoiceSearch();
    const input = userInput.value.trim();
    if (!input) {
        showMobileFeedback('Enter a question or use voice search', 'error');
        return;
    }
    addMsg(input, 'user');
    userInput.value = '';
    sendBtn.disabled = true;
    sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    hapticTap();
    addTyping();
    try {
        const res = await fetch(`/deep-answer?user_query=${encodeURIComponent(input)}&deep_search=${deepSearch}&response_language=${encodeURIComponent(selectedVoiceLanguage)}`);
        if (!res.ok) throw new Error(`Server error: ${res.status}`);
        const data = await res.json();
        removeTyping();
        addMsg(data.answer, 'ai', {
            mode_used: data.mode_used,
            cached: data.cached,
            search: data.search_used,
            disaster: data.disaster_type
        });
        if (data.relief_info && data.relief_info.emergency_contacts) {
            appendReliefSummary(data.relief_info);
        }
        updateHistory(input, data.mode_used, data.cached);
    } catch (err) {
        removeTyping();
        addMsg('Connection failed. ' + (err.message.includes('Failed to fetch') ? 'Server not running.' : err.message), 'ai');
    } finally {
        sendBtn.disabled = false;
        sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Ask';
        if (!isMobile && !isTablet) userInput.focus();
    }
}

// ========== MAP ==========
function makePulseIcon() {
    return L.divIcon({
        className: '',
        html: '<div style="position:relative;display:flex;align-items:center;justify-content:center;width:40px;height:40px">' +
            '<div style="position:absolute;width:36px;height:36px;border:2px solid #e94560;border-radius:50%;animation:pulse 2s infinite;opacity:.6"></div>' +
            '<div style="position:absolute;width:24px;height:24px;background:rgba(233,69,96,.25);border-radius:50%;animation:pulse 2s infinite .3s;opacity:.4"></div>' +
            '<div style="width:14px;height:14px;background:#e94560;border-radius:50%;border:2.5px solid #fff;box-shadow:0 0 12px rgba(233,69,96,.8),0 0 24px rgba(233,69,96,.4);z-index:1"></div></div>',
        iconSize: [40, 40], iconAnchor: [20, 20]
    });
}

function makeStartIcon() {
    return L.divIcon({
        className: '',
        html: '<div style="width:30px;height:30px;background:#4ecca3;border-radius:50%;border:3px solid #fff;box-shadow:0 0 12px rgba(78,204,163,.6);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:900">A</div>',
        iconSize: [30, 30], iconAnchor: [15, 15]
    });
}

function makeEndIcon() {
    return L.divIcon({
        className: '',
        html: '<div style="width:30px;height:30px;background:#e94560;border-radius:50%;border:3px solid #fff;box-shadow:0 0 12px rgba(233,69,96,.6);display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:900">B</div>',
        iconSize: [30, 30], iconAnchor: [15, 15]
    });
}

function makeVehicleIcon() {
    const icons = { 
        car: '🚗', bike: '🏍️', foot: '🚶', truck: '🚛' 
    };
    return L.divIcon({
        className: '',
        html: `<div style="font-size:${isMobile ? '20px' : '24px'};filter:drop-shadow(0 0 6px rgba(0,210,255,.6));animation:vehicleMove 1s infinite">${icons[selectedVehicle] || '🚗'}</div>`,
        iconSize: [isMobile ? 20 : 28, isMobile ? 20 : 28], 
        iconAnchor: [isMobile ? 10 : 14, isMobile ? 10 : 14]
    });
}

function updateCoords(lat, lon) {
    document.getElementById('mapCoords').textContent = `${lat.toFixed(4)}, ${lon.toFixed(4)}`;
}

function initMap(lat, lon) {
    if (map) { 
        map.setView([lat, lon], 13, {animate: true}); 
        return; 
    }
    
    // Mobile-optimized map
    const mapOptions = {
        zoomControl: false, 
        center: [lat, lon], 
        zoom: 13, 
        zoomAnimation: true, 
        markerZoomAnimation: true,
        touchZoom: true,
        tap: true,
        dragging: true
    };
    
    map = L.map('map', mapOptions);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OSM &copy; CARTO', 
        maxZoom: 19, 
        subdomains: 'abcd'
    }).addTo(map);
    
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.control.scale({ position: 'bottomleft', imperial: false, maxWidth: 120 }).addTo(map);
    
    map.on('mousemove', (e) => updateCoords(e.latlng.lat, e.latlng.lng));
    
    // Enhanced click handling for mobile
    map.on('click', (e) => {
        const lat = e.latlng.lat.toFixed(6);
        const lon = e.latlng.lng.toFixed(6);
        
        if (settingPoint === 'start') {
            routeStartCoord = { lat: parseFloat(lat), lon: parseFloat(lon) };
            document.getElementById('routeStart').value = `${lat}, ${lon}`;
            settingPoint = 'end';
            speak('Start point set. Now tap destination.');
            
            // Mobile: show visual feedback
            if (isMobile || isTablet) {
                showMobileFeedback('Start point set', 'success');
            }
        } else {
            routeEndCoord = { lat: parseFloat(lat), lon: parseFloat(lon) };
            document.getElementById('routeEnd').value = `${lat}, ${lon}`;
            settingPoint = 'start';
            speak('Destination set. Tap Find Route.');
            
            if (isMobile || isTablet) {
                showMobileFeedback('Destination set', 'success');
            }
        }
    });
}

function showMobileFeedback(message, type) {
    // Create temporary mobile feedback
    const feedback = document.createElement('div');
    feedback.style.cssText = `
        position: fixed; top: 20px; left: 50%; transform: translateX(-50%); 
        z-index: 10000; padding: 12px 20px; border-radius: 8px;
        background: ${type === 'success' ? 'rgba(78,204,163,.9)' : 'rgba(233,69,96,.9)'};
        color: white; font-weight: 600; font-size: 14px;
        box-shadow: 0 4px 16px rgba(0,0,0,.3);
        animation: slideIn 0.3s ease-out;
    `;
    feedback.textContent = message;
    document.body.appendChild(feedback);
    
    setTimeout(() => {
        feedback.style.animation = 'slideIn 0.3s ease-out reverse';
        setTimeout(() => document.body.removeChild(feedback), 300);
    }, 2000);
}

function showOnMap(lat, lon, label) {
    initMap(lat, lon);
    if (marker) map.removeLayer(marker);
    marker = L.marker([lat, lon], {icon: makePulseIcon()}).addTo(map).bindPopup(`<b>${label}</b>`).openPopup();
    map.setView([lat, lon], 13, {animate: true});
    updateCoords(lat, lon);
}

function showMapOverlay(text) {
    const o = document.getElementById('mapOverlay');
    document.getElementById('mapLocationText').textContent = text;
    o.classList.add('show');
}

// ========== DISASTER ZONE OVERLAYS ==========
const ZONE_COLORS = {
    flood: '#4ecca3', earthquake: '#e94560', cyclone: '#ffa502',
    tsunami: '#00d2ff', volcano: '#ff4500', wildfire: '#ff6347',
    drought: '#daa520', tornado: '#9333ea', terror: '#dc143c',
    landslide: '#8b4513', nuclear: '#7cfc00', epidemic: '#ff1493'
};

async function loadDisasterZones() {
    if (disasterOverlays.length > 0) return; // already loaded
    try {
        const res = await fetch('/map/disaster-zones');
        const data = await res.json();
        data.zones.forEach(z => {
            const color = ZONE_COLORS[z.type] || '#e94560';
            const opacity = z.severity === 'high' ? 0.25 : 0.15;
            const circle = L.circle([z.lat, z.lon], {
                radius: z.radius * 1000, // km to meters
                color: color, 
                fillColor: color, 
                fillOpacity: opacity,
                weight: 2, 
                dashArray: '8 4'
            }).bindPopup(`<div style="font-size:13px"><b style="color:${color}">${z.name}</b><br><span style="opacity:.7">${z.type.toUpperCase()} | ${z.severity.toUpperCase()}</span><br>${z.desc}<br><small>${z.country}</small></div>`);
            circle.addTo(map);
            disasterOverlays.push(circle);
        });
    } catch(e) { 
        console.error('Disaster zones error:', e); 
    }
}

async function loadConstructionZones() {
    if (constructionOverlays.length > 0) return;
    try {
        const res = await fetch('/map/construction-zones');
        const data = await res.json();
        data.zones.forEach(z => {
            const circle = L.circle([z.lat, z.lon], {
                radius: z.radius * 1000,
                color: '#9333ea', 
                fillColor: '#9333ea', 
                fillOpacity: 0.2,
                weight: 2, 
                dashArray: '4 4'
            }).bindPopup(`<div style="font-size:13px"><b style="color:#9333ea">🏗️ ${z.name}</b><br>${z.desc}<br><span style="color:orange">Status: ${z.status.toUpperCase()}</span>${z.vehicle_restrictions.length ? '<br><small>Restrictions: ' + z.vehicle_restrictions.join(', ') + '</small>' : ''}</div>`);
            circle.addTo(map);
            constructionOverlays.push(circle);
        });
    } catch(e) { 
        console.error('Construction zones error:', e); 
    }
}

function toggleLayer(layer) {
    const btn = document.querySelector(`.layer-btn[onclick="toggleLayer('${layer}')"]`);
    layersVisible[layer] = !layersVisible[layer];
    btn.classList.toggle('active', layersVisible[layer]);
    
    if (layer === 'disaster_zones') {
        disasterOverlays.forEach(o => { 
            layersVisible[layer] ? o.addTo(map) : map.removeLayer(o); 
        });
        if (layersVisible[layer]) loadDisasterZones();
    } else if (layer === 'construction') {
        constructionOverlays.forEach(o => { 
            layersVisible[layer] ? o.addTo(map) : map.removeLayer(o); 
        });
        if (layersVisible[layer]) loadConstructionZones();
    } else if (layer === 'route') {
        if (routeLine) { 
            layersVisible[layer] ? routeLine.addTo(map) : map.removeLayer(routeLine); 
        }
    }
}

// ========== ROUTING ==========
function selectVehicle(v) {
    selectedVehicle = v;
    document.querySelectorAll('.vehicle-btn').forEach(b => b.classList.toggle('active', b.dataset.v === v));
    
    // Mobile: haptic feedback if available
    if (navigator.vibrate) {
        navigator.vibrate(50);
    }
}

async function findRoute() {
    const startInput = document.getElementById('routeStart').value.trim();
    const endInput = document.getElementById('routeEnd').value.trim();

    if (!startInput || !endInput) {
        speak('Set start and destination.');
        showMobileFeedback('Set start and destination', 'error');
        return;
    }

    const btn = document.getElementById('routeBtn');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Resolving…';
    btn.disabled = true;

    try {
        const start = await resolveLocationInput(startInput, 'start');
        const end = await resolveLocationInput(endInput, 'end');
        if (!start || !end) throw new Error('Invalid start or destination');

        document.getElementById('routeStart').value = start.label || `${start.lat}, ${start.lon}`;
        document.getElementById('routeEnd').value = end.label || `${end.lat}, ${end.lon}`;
        routeStartCoord = { lat: start.lat, lon: start.lon };
        routeEndCoord = { lat: end.lat, lon: end.lon };

        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Calculating…';

        const qs = new URLSearchParams({
            start_lat: start.lat,
            start_lon: start.lon,
            end_lat: end.lat,
            end_lon: end.lon,
            vehicle: selectedVehicle,
            use_traffic: useTraffic,
            start_label: start.label || '',
            end_label: end.label || '',
        });
        const res = await fetch(`/route?${qs}`);
        const data = await res.json();
        
        if (data.error) {
            speak('Route not found. Try different points.');
            showMobileFeedback('Route not found', 'error');
            btn.innerHTML = '<i class="fas fa-directions"></i> Find Route';
            btn.disabled = false;
            return;
        }
        
        currentRoute = data;
        
        // Draw route with traffic-aware coloring
        if (routeLine) map.removeLayer(routeLine);
        if (routeMarker) map.removeLayer(routeMarker);
        
        const coords = data.geometry.coordinates.map(c => [c[1], c[0]]);
        
        // Route color based on traffic
        let routeColor = '#00d2ff';
        let routeWeight = isMobile ? 6 : 5;
        if (data.traffic && data.traffic.status === 'heavy') {
            routeColor = '#ff6b6b';
            routeWeight = isMobile ? 8 : 6;
        } else if (data.traffic && data.traffic.status === 'moderate') {
            routeColor = '#ffa502';
            routeWeight = isMobile ? 7 : 5;
        }
        
        // Animated route line
        routeLine = L.polyline([], {
            color: routeColor, 
            weight: routeWeight, 
            opacity: 0.9,
            dashArray: '12 6', 
            lineCap: 'round'
        }).addTo(map);
        
        // Animate route drawing
        let i = 0;
        const animSpeed = Math.max(1, Math.floor(coords.length / (isMobile ? 60 : 80)));
        if (animInterval) clearInterval(animInterval);
        animInterval = setInterval(() => {
            const chunk = coords.slice(i, i + animSpeed);
            routeLine.addLatLngs(chunk);
            i += animSpeed;
            if (i >= coords.length) {
                clearInterval(animInterval);
                // Add glow line underneath
                L.polyline(coords, { 
                    color: routeColor, 
                    weight: isMobile ? 14 : 12, 
                    opacity: 0.15 
                }).addTo(map);
                // Fit bounds with mobile padding
                const padding = isMobile ? 80 : 50;
                map.fitBounds(routeLine.getBounds(), { padding: [padding, padding] });
                // Start vehicle animation
                animateVehicle(coords);
            }
        }, 20);
        
        // Add A/B markers
        L.marker([start.lat, start.lon], {icon: makeStartIcon()}).addTo(map).bindPopup(`<b>Start</b><br>${escapeHtml(data.start?.label || '')}`);
        L.marker([end.lat, end.lon], {icon: makeEndIcon()}).addTo(map).bindPopup(`<b>Destination</b><br>${escapeHtml(data.end?.label || '')}`);
        
        // Show enhanced route result with traffic info
        showRouteResult(data);
        
        // Enhanced voice guidance with traffic info
        let voiceMessage = `Route found. ${data.distance_km} kilometers`;
        if (data.traffic && data.traffic.multiplier > 1.0) {
            voiceMessage += `, with ${data.traffic.status} traffic`;
        }
        voiceMessage += `, approximately ${Math.round(data.duration_min)} minutes by ${selectedVehicle}. ${data.steps.length} directions.`;
        if (data.traffic && data.traffic.incidents && data.traffic.incidents.length > 0) {
            voiceMessage += ` Traffic incidents reported: ${data.traffic.incidents.length}.`;
        }
        voiceMessage += ` First: ${data.steps[0]?.instruction || 'Head out'}.`;
        
        speak(voiceMessage);
        
        layersVisible.route = true;
        document.querySelector('.layer-btn[onclick="toggleLayer(\'route\')"]').classList.add('active');
        
    } catch (e) {
        speak(e.message || 'Routing failed');
        showMobileFeedback(e.message || 'Routing failed', 'error');
        console.error(e);
    } finally {
        btn.innerHTML = '<i class="fas fa-directions"></i> Calculate Route';
        btn.disabled = false;
    }
}

function showRouteResult(data) {
    const rr = document.getElementById('routeResult');
    rr.classList.add('show');

    let summaryHtml = '';
    if (data.start?.label || data.end?.label) {
        summaryHtml = `<div class="route-summary">
            <div><i class="fas fa-circle" style="color:var(--green);font-size:.5rem"></i> <strong>From:</strong> ${escapeHtml(data.start?.label || 'Start')}</div>
            <div><i class="fas fa-circle" style="color:var(--accent);font-size:.5rem"></i> <strong>To:</strong> ${escapeHtml(data.end?.label || 'End')}</div>
            <div style="margin-top:4px;opacity:.8">${escapeHtml(data.accuracy || '')} · ${data.step_count || data.steps?.length || 0} detailed steps</div>
        </div>`;
    }

    let trafficHtml = '';
    if (data.traffic && data.traffic.enabled) {
        const status = data.traffic.status;
        const multiplier = data.traffic.multiplier;
        trafficHtml = `
            <div class="traffic-indicator ${status}">
                <div class="traffic-dot"></div>
                <span>Traffic: ${status.toUpperCase()}</span>
                <span style="font-size:.6rem;opacity:.7">${multiplier > 1.0 ? `+${Math.round((multiplier - 1.0) * 100)}%` : 'Normal'}</span>
            </div>
        `;
    }
    
    // Route stats with traffic adjustment
    let statsHtml = '';
    if (data.base_duration_min && data.duration_min !== data.base_duration_min) {
        const delay = Math.round(data.duration_min - data.base_duration_min);
        statsHtml = `
            <div class="route-stat"><div class="val">${data.distance_km}</div><div class="lbl">KM</div></div>
            <div class="route-stat"><div class="val">${data.duration_min}</div><div class="lbl">MIN</div><div style="color:var(--orange);font-size:.5rem">+${delay}min</div></div>
            <div class="route-stat"><div class="val">${selectedVehicle.toUpperCase()}</div><div class="lbl">MODE</div></div>
        `;
    } else {
        statsHtml = `
            <div class="route-stat"><div class="val">${data.distance_km}</div><div class="lbl">KM</div></div>
            <div class="route-stat"><div class="val">${data.duration_min}</div><div class="lbl">MIN</div></div>
            <div class="route-stat"><div class="val">${selectedVehicle.toUpperCase()}</div><div class="lbl">MODE</div></div>
        `;
    }
    
    // Route steps with traffic indicators
    let stepsHtml = '';
    data.steps.forEach((s, idx) => {
        const dirIcon = getDirectionIcon(s.type, s.modifier);
        const trafficBadge = s.traffic_adjusted ? '<span style="color:var(--orange);font-size:.6rem"> · traffic</span>' : '';
        const roadLine = s.road ? `<span class="step-meta">${escapeHtml(s.road)}</span>` : '';
        const meta = `<span class="step-meta">${s.distance_label || ''} · ${s.duration_label || ''} · total ${s.cumulative_km || 0} km</span>`;
        stepsHtml += `<div class="route-step" onclick="highlightStep(${idx})" data-lat="${s.location?.[1] || ''}" data-lon="${s.location?.[0] || ''}">
            <div class="step-icon"><i class="fas fa-${dirIcon}"></i></div>
            <span><span class="step-num">#${s.step || idx + 1}</span>${escapeHtml(s.instruction || 'Continue')}${trafficBadge}${roadLine}${meta}</span>
        </div>`;
    });
    
    // Construction warnings with impact levels
    let warnHtml = '';
    (data.construction_warnings || []).forEach(w => {
        const impactColor = w.impact === 'high' ? 'var(--accent)' : 'var(--orange)';
        const dist = w.distance_from_route_km != null ? ` (${w.distance_from_route_km} km from route)` : '';
        warnHtml += `<div class="construction-warn" style="border-color:${impactColor}"><i class="fas fa-hard-hat"></i> ${escapeHtml(w.name)}: ${escapeHtml(w.desc)}${dist}${w.restrictions?.length ? ' · Restrictions: ' + w.restrictions.join(', ') : ''}</div>`;
    });

    let hazardHtml = '';
    (data.disaster_hazards || []).forEach(h => {
        hazardHtml += `<div class="hazard-warn"><i class="fas fa-triangle-exclamation"></i> <strong>${escapeHtml(h.type)}</strong> — ${escapeHtml(h.name)} (${h.severity}) · ${h.distance_from_route_km} km from route<br><span style="opacity:.85">${escapeHtml(h.desc)}</span></div>`;
    });

    let destReliefHtml = '';
    const dem = data.destination_relief?.emergency;
    if (dem?.unified) {
        const demSafe = String(dem.unified).replace(/'/g, "\\'");
        destReliefHtml = `<div class="construction-warn" style="border-color:var(--green)"><i class="fas fa-phone"></i> Destination emergency: <strong>${escapeHtml(dem.unified)}</strong>
            <button type="button" class="share-btn" style="margin-top:6px" onclick="instantDial('${demSafe}')"><i class="fas fa-phone"></i> Call</button></div>`;
    }
    
    // Alternatives suggestions
    let alternativesHtml = '';
    if (data.alternatives && data.alternatives.length > 0) {
        alternativesHtml = '<div style="margin-top:8px;padding:8px;background:rgba(147,51,234,.08);border-radius:8px;border:1px solid rgba(147,51,234,.2);font-size:.7rem;color:var(--purple)">';
        data.alternatives.forEach(alt => {
            alternativesHtml += `<div style="margin-bottom:4px"><strong>💡 ${alt.suggestion}</strong><br><span style="opacity:.8">${alt.reason}</span></div>`;
        });
        alternativesHtml += '</div>';
    }
    
    // Sharing section
    const shareBtn = `<button class="share-btn" onclick="shareRoute()"><i class="fas fa-share-alt"></i> Share Route</button>`;
    const exportBtns = `
        <button class="share-btn" onclick="exportRoute('gpx')"><i class="fas fa-download"></i> GPX</button>
        <button class="share-btn" onclick="exportRoute('kml')"><i class="fas fa-download"></i> KML</button>
    `;
    
    rr.innerHTML = `
        ${summaryHtml}
        ${trafficHtml}
        <div class="route-stats">${statsHtml}</div>
        <div class="route-steps">${stepsHtml}</div>
        ${hazardHtml}
        ${warnHtml}
        ${destReliefHtml}
        ${alternativesHtml}
        <div class="share-section">${shareBtn}${exportBtns}</div>
    `;
}

async function shareRoute() {
    if (!currentRoute) {
        showMobileFeedback('No route to share', 'error');
        return;
    }
    
    try {
        const res = await fetch('/route/share', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(currentRoute)
        });
        const data = await res.json();
        
        if (data.success) {
            // Copy share URL to clipboard
            if (navigator.clipboard) {
                await navigator.clipboard.writeText(data.share_url);
                showMobileFeedback('Route link copied!', 'success');
                speak('Route link copied to clipboard.');
            } else {
                // Fallback: show URL
                const shareLink = document.createElement('input');
                shareLink.value = data.share_url;
                shareLink.style.cssText = `
                    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
                    z-index: 10000; padding: 12px 20px; border-radius: 8px;
                    background: rgba(147,51,234,.9); color: white; font-weight: 600;
                    border: 2px solid var(--purple); font-size: 14px;
                    box-shadow: 0 4px 16px rgba(0,0,0,.3);
                `;
                document.body.appendChild(shareLink);
                shareLink.select();
                
                setTimeout(() => {
                    if (confirm('Route link copied! URL: ' + data.share_url)) {
                        document.body.removeChild(shareLink);
                    }
                }, 100);
            }
        }
    } catch(e) {
        showMobileFeedback('Share failed', 'error');
        console.error(e);
    }
}

async function exportRoute(format) {
    if (!currentRoute) {
        showMobileFeedback('No route to export', 'error');
        return;
    }
    
    try {
        const url = `/route/export/${currentRoute.route_id}?format=${format}`;
        const res = await fetch(url);
        
        if (res.ok) {
            const blob = await res.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = downloadUrl;
            a.download = `route_${currentRoute.route_id}.${format}`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(downloadUrl);
            
            showMobileFeedback(`Route exported as ${format.toUpperCase()}`, 'success');
            speak(`Route exported as ${format}`);
        }
    } catch(e) {
        showMobileFeedback('Export failed', 'error');
        console.error(e);
    }
}

function getDirectionIcon(type, modifier) {
    const icons = {
        'turn': modifier === 'left' ? 'arrow-left' : modifier === 'right' ? 'arrow-right' : 'arrow-up',
        'depart': 'arrow-up', 'arrive': 'flag-checkered', 'merge': 'compress-arrows-alt',
        'fork': modifier === 'left' ? 'code-branch' : 'code-branch',
        'roundabout': 'sync', 'rotary': 'sync', 'continue': 'arrow-up',
        'new name': 'arrow-up', 'end of road': 'flag-checkered'
    };
    return icons[type] || 'arrow-up';
}

function animateVehicle(coords) {
    if (routeMarker) map.removeLayer(routeMarker);
    let idx = 0;
    const speed = Math.max(1, Math.floor(coords.length / (isMobile ? 40 : 60)));
    routeMarker = L.marker(coords[0], {icon: makeVehicleIcon()}).addTo(map);
    if (animInterval) clearInterval(animInterval);
    animInterval = setInterval(() => {
        idx += speed;
        if (idx >= coords.length) { idx = 0; } // loop
        routeMarker.setLatLng(coords[idx]);
    }, isMobile ? 60 : 50);
}

function highlightStep(idx) {
    const steps = document.querySelectorAll('.route-step');
    const el = steps[idx];
    if (!el) return;
    const text = el.querySelector('span')?.textContent || '';
    speak(text);
    steps.forEach((s, i) => { s.style.background = i === idx ? 'rgba(0,210,255,.2)' : ''; });
    const lat = parseFloat(el.dataset.lat);
    const lon = parseFloat(el.dataset.lon);
    if (map && !isNaN(lat) && !isNaN(lon)) {
        map.panTo([lat, lon], { animate: true });
    }
}

// ========== VOICE ==========
function toggleVoice() {
    voiceEnabled = !voiceEnabled;
    const btn = document.getElementById('voiceBtn');
    btn.classList.toggle('speaking', voiceEnabled);
    btn.innerHTML = voiceEnabled ? '<i class="fas fa-volume-up"></i> Voice ON' : '<i class="fas fa-volume-mute"></i> Voice';
    if (voiceEnabled) {
        speak('Voice navigation enabled. Tap map to set start and destination.');
    }
}

function speak(text) {
    if (!voiceEnabled || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.0; 
    u.pitch = 1.0; 
    u.volume = 0.9;
    
    // Try to pick a good voice
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(v => v.name.includes('Google') && v.lang.startsWith('en')) || 
                     voices.find(v => v.lang.startsWith('en')) || 
                     voices[0];
    if (preferred) u.voice = preferred;
    
    window.speechSynthesis.speak(u);
}

// Preload voices
if (window.speechSynthesis) {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => window.speechSynthesis.getVoices();
}

// ========== GEOLOCATION ==========
function browserLocate() {
    if (!navigator.geolocation) { 
        alert('Geolocation not supported'); 
        return; 
    }
    
    const btn = event.target.closest('.loc-btn');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Locating...';
    
    navigator.geolocation.getCurrentPosition(
        async (pos) => {
            const lat = pos.coords.latitude, lon = pos.coords.longitude;
            const acc = Math.round(pos.coords.accuracy || 0);
            initMap(lat, lon);
            routeStartCoord = { lat, lon };
            document.getElementById('routeStart').value = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
            settingPoint = 'end';

            try {
                const geo = await (await fetch(`/geocode?lat=${lat}&lon=${lon}`)).json();
                const place = geo.results?.[0] || {};
                setUserLocation({ ...place, lat, lon, accuracy: `${acc}m`, source: 'gps' });
                showMapOverlay(place.display_name || `${lat.toFixed(4)}, ${lon.toFixed(4)}`);
                if (place.country_code) {
                    document.getElementById('countrySelect').value = place.country_code;
                    showRelief(await (await fetch(`/disaster-relief?country=${place.country_code}`)).json(), {
                        city: place.city, country: place.country, lat, lon,
                    });
                }
            } catch (e) {
                setUserLocation({ lat, lon, source: 'gps', accuracy: `${acc}m` });
                showMapOverlay(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
            }
            
            btn.innerHTML = '<i class="fas fa-crosshairs"></i> Locate Me';
            speak(`Located at ${lat.toFixed(2)}, ${lon.toFixed(2)}. Tap map to set your destination.`);
            
            // Mobile haptic feedback
            if (navigator.vibrate) {
                navigator.vibrate([100, 50, 100]);
            }
        },
        (err) => {
            const msgs = {1:'Permission denied',2:'Position unavailable',3:'Timed out'};
            alert(msgs[err.code] || 'Error');
            btn.innerHTML = '<i class="fas fa-crosshairs"></i> Locate Me';
        },
        {enableHighAccuracy: true, timeout: 10000, maximumAge: 0}
    );
}

async function ipLocate() {
    const btn = event.target.closest('.loc-btn');
    try {
        const res = await fetch('/locate-me');
        const data = await res.json();
        const loc = data.location;
        
        if (loc.latitude && loc.longitude) {
            const locationText = `${loc.city}, ${loc.region}, ${loc.country}`;
            setUserLocation({
                lat: loc.latitude,
                lon: loc.longitude,
                city: loc.city,
                region: loc.region,
                country: loc.country,
                country_code: loc.country_code,
                source: 'ip',
                accuracy: data.accuracy || 'city',
            });
            showOnMap(loc.latitude, loc.longitude, locationText);
            showMapOverlay(locationText);
            routeStartCoord = { lat: loc.latitude, lon: loc.longitude };
            document.getElementById('routeStart').value = `${loc.latitude}, ${loc.longitude}`;
            if (loc.country_code) {
                document.getElementById('countrySelect').value = loc.country_code;
            }
            
            // Enhanced feedback with precision info
            const feedbackMsg = `Located: ${loc.city} (${precision})`;
            showMobileFeedback(feedbackMsg, 'success');
            
            // Update map coordinates display with precision
            document.getElementById('mapCoords').textContent = 
                `${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)}`;
            
            // Log enhanced location data
            console.log('Enhanced IP Location:', {
                city: loc.city,
                region: loc.region,
                country: loc.country,
                coordinates: `${loc.latitude}, ${loc.longitude}`,
                method: method,
                accuracy: precision,
                postal_code: loc.postal_code,
                org: loc.org
            });
        }
    } catch(e) {
        console.error('IP locate error:', e);
        showMobileFeedback('IP location failed', 'error');
    } finally {
        if (btn) btn.innerHTML = '<i class="fas fa-globe"></i> IP Detect';
    }
}

// ========== DISASTER RELIEF ==========
let countriesLoaded = false;
function loadCountries() {
    if (countriesLoaded) return;
    countriesLoaded = true;
    fetch('/disaster-relief/countries').then(r => r.json()).then(data => {
        const sel = document.getElementById('countrySelect');
        data.countries.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c.code; 
            opt.textContent = c.name; 
            sel.appendChild(opt);
        });
    }).catch(e => console.error(e));

    const grid = document.getElementById('disasterTypes');
    const types = [
        {k:'flood',i:'<i class="fas fa-water"></i>'},{k:'earthquake',i:'<i class="fas fa-house-crack"></i>'},
        {k:'cyclone',i:'<i class="fas fa-wind"></i>'},{k:'tsunami',i:'<i class="fas fa-water"></i>'},
        {k:'volcano',i:'<i class="fas fa-mountain"></i>'},{k:'wildfire',i:'<i class="fas fa-fire"></i>'},
        {k:'epidemic',i:'<i class="fas fa-virus"></i>'},{k:'terror',i:'<i class="fas fa-exclamation-triangle"></i>'},
        {k:'landslide',i:'<i class="fas fa-hill-rockslide"></i>'},{k:'drought',i:'<i class="fas fa-sun"></i>'},
        {k:'nuclear',i:'<i class="fas fa-radiation"></i>'},{k:'tornado',i:'<i class="fas fa-tornado"></i>'}
    ];
    types.forEach(t => {
        const div = document.createElement('div');
        div.className = 'disaster-type';
        div.innerHTML = `<div class="dt-icon">${t.i}</div>${t.k.charAt(0).toUpperCase()+t.k.slice(1)}`;
        div.onclick = () => {
            selDisaster = t.k;
            document.querySelectorAll('.disaster-type').forEach(d => d.classList.remove('selected'));
            div.classList.add('selected');
            if (selCountry) loadCountryRelief();
        };
        grid.appendChild(div);
    });
}

async function loadCountryRelief() {
    selCountry = document.getElementById('countrySelect').value;
    if (!selCountry) return;
    const rr = document.getElementById('reliefResults');
    rr.classList.add('show');
    rr.innerHTML = '<p style="color:var(--text3);text-align:center;padding:20px"><i class="fas fa-spinner fa-spin"></i> Loading...</p>';
    try {
        let url = `/disaster-relief?country=${selCountry}`;
        if (selDisaster) url += `&disaster_type=${selDisaster}`;
        showRelief(await (await fetch(url)).json());
    } catch(e) { 
        rr.innerHTML = '<p style="color:var(--accent)">Failed to load.</p>'; 
    }
}

function showRelief(data, loc) {
    const rr = document.getElementById('reliefResults');
    rr.classList.add('show');
    let html = '';
    if (loc) {
        const city = loc.city || '';
        const country = loc.country || '';
        html += `<h3><i class="fas fa-map-marker-alt"></i> ${city}, ${country}</h3>`;
    }
    html += `<h3 style="color:var(--green)"><i class="fas fa-shield-alt"></i> ${data.country||'Emergency'} Relief</h3>`;
    if (data.emergency_numbers) {
        const em = data.emergency_numbers;
        html += '<div style="margin-top:8px">';
        if (em.unified) html += `<div class="relief-row"><span class="rlabel"><i class="fas fa-phone-alt"></i> Emergency</span><span class="rvalue">${em.unified}</span></div>`;
        if (em.police) html += `<div class="relief-row"><span class="rlabel"><i class="fas fa-shield-alt"></i> Police</span><span class="rvalue">${em.police}</span></div>`;
        if (em.fire) html += `<div class="relief-row"><span class="rlabel"><i class="fas fa-fire"></i> Fire</span><span class="rvalue">${em.fire}</span></div>`;
        if (em.ambulance) html += `<div class="relief-row"><span class="rlabel"><i class="fas fa-ambulance"></i> Ambulance</span><span class="rvalue">${em.ambulance}</span></div>`;
        html += '</div>';
    }
    if (data.disaster_specific) {
        const ds = data.disaster_specific;
        html += `<div class="disaster-alert"><div class="alert-title"><i class="fas fa-exclamation-circle"></i> ${ds.type.toUpperCase()} Helpline</div>`;
        html += `<div class="relief-row"><span class="rlabel">${ds.agency}</span><span class="rvalue">${ds.helpline}</span></div></div>`;
    }
    if (data.special_helplines) {
        html += '<div style="margin-top:8px">';
        for (const [k,v] of Object.entries(data.special_helplines)) {
            html += `<div class="relief-row"><span class="rlabel">${k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</span><span class="rvalue">${v}</span></div>`;
        }
        html += '</div>';
    }
    if (data.agencies && data.agencies.length) {
        data.agencies.forEach(a => {
            html += `<div class="agency-card"><span class="aname">${a.n}</span> - <span class="aphone">${a.p}</span>`;
            if (a.u) html += ` <a href="https://${a.u}" target="_blank"><i class="fas fa-external-link-alt"></i> ${a.u}</a>`;
            html += '</div>';
        });
    }
    rr.innerHTML = html;
}

// ========== SOS EMERGENCY ==========
function cancelSosCountdown() {
    if (sosCountdownTimer) {
        clearInterval(sosCountdownTimer);
        sosCountdownTimer = null;
    }
    document.getElementById('sosOverlay')?.remove();
}

function renderSosReliefPanel(sosData) {
    const relief = sosData.relief || {};
    const em = sosData.emergency_numbers || relief.emergency_numbers || {};
    const loc = sosData.location || {};
    const rr = document.getElementById('reliefResults');
    rr.classList.add('show');

    const locLabel = [loc.city, loc.region, loc.country || sosData.country_name].filter(Boolean).join(', ') || 'Your area';
    let html = `<h3 style="color:#e94560"><i class="fas fa-triangle-exclamation"></i> SOS — ${escapeHtml(locLabel)}</h3>`;
    html += `<p style="font-size:.8rem;color:var(--text2);margin-bottom:10px">Location source: ${escapeHtml(loc.source || 'network')} · Country: ${escapeHtml(sosData.country_code || '')}</p>`;

    const addDialRow = (label, num) => {
        if (!num) return;
        const safe = String(num).replace(/'/g, "\\'");
        html += `<div class="relief-row"><span class="rlabel">${label}</span>
            <button type="button" class="share-btn" onclick="instantDial('${safe}')"><i class="fas fa-phone"></i> ${escapeHtml(num)}</button></div>`;
    };

    if (em.unified || sosData.primary_display) {
        const primary = sosData.primary_display || em.unified;
        html += `<div style="text-align:center;margin:12px 0">
            <button type="button" class="route-btn" style="width:100%" onclick="instantDial('${String(primary).replace(/'/g, "\\'")}')">
                <i class="fas fa-phone-alt"></i> Call ${escapeHtml(primary)} (local emergency)
            </button></div>`;
    }
    addDialRow('<i class="fas fa-shield-alt"></i> Police', em.police);
    addDialRow('<i class="fas fa-fire"></i> Fire', em.fire);
    addDialRow('<i class="fas fa-ambulance"></i> Ambulance', em.ambulance);

    if (relief.disaster_specific) {
        const ds = relief.disaster_specific;
        html += `<div class="disaster-alert"><div class="alert-title">${escapeHtml(ds.type)} helpline</div>
            <div class="relief-row"><span class="rlabel">${escapeHtml(ds.agency)}</span><span class="rvalue">${escapeHtml(ds.helpline)}</span></div></div>`;
    }
    rr.innerHTML = html;
}

async function triggerSOS() {
    hapticTap();
    speak('SOS activated. Locating you and loading local emergency numbers.');
    showMobileFeedback('SOS — acquiring location', 'error');

    let lat = userLocationContext?.lat;
    let lon = userLocationContext?.lon;

    try {
        const pos = await getCurrentPositionAsync();
        lat = pos.coords.latitude;
        lon = pos.coords.longitude;
        setUserLocation({
            lat, lon,
            accuracy: `${Math.round(pos.coords.accuracy || 0)}m`,
            source: 'gps',
        });
        try {
            const geo = await (await fetch(`/geocode?lat=${lat}&lon=${lon}`)).json();
            if (geo.results?.[0]) setUserLocation({ ...geo.results[0], lat, lon, source: 'gps' });
        } catch (e) { /* ignore */ }
    } catch (e) {
        if (!lat && userLocationContext) {
            lat = userLocationContext.lat;
            lon = userLocationContext.lon;
        }
    }

    let sosData;
    try {
        sosData = await fetchSosEmergency(lat, lon);
    } catch (e) {
        showMobileFeedback('Could not load emergency numbers', 'error');
        return;
    }

    renderSosReliefPanel(sosData);
    switchTab('disaster');

    const primary = sosData.primary_display || sosData.primary_dial || '112';
    const overlay = document.createElement('div');
    overlay.id = 'sosOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.85);display:flex;align-items:center;justify-content:center;padding:20px';
    overlay.innerHTML = `
        <div style="background:#1a1a2e;border:2px solid #e94560;border-radius:16px;padding:28px;max-width:360px;width:100%;text-align:center;color:#fff">
            <div style="font-size:1.4rem;font-weight:800;color:#e94560;margin-bottom:8px"><i class="fas fa-triangle-exclamation"></i> Emergency SOS</div>
            <div style="font-size:.9rem;opacity:.85;margin-bottom:12px">${escapeHtml([sosData.location?.city, sosData.country_name].filter(Boolean).join(', '))}</div>
            <div style="font-size:1.1rem;margin-bottom:8px">Local emergency: <strong>${escapeHtml(primary)}</strong></div>
            <div class="sos-countdown" id="sosCountdownNum">${sosAutoDial ? '5' : '—'}</div>
            <p style="font-size:.8rem;opacity:.75;margin-bottom:16px">${sosAutoDial ? 'Auto-dial unless cancelled' : 'Tap Call Now to dial'}</p>
            <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
                <button type="button" class="route-btn" id="sosCallNowBtn"><i class="fas fa-phone"></i> Call Now</button>
                <button type="button" class="loc-btn" id="sosCancelBtn">Cancel</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    document.getElementById('sosCancelBtn')?.addEventListener('click', cancelSosCountdown);
    document.getElementById('sosCallNowBtn')?.addEventListener('click', () => {
        cancelSosCountdown();
        dialEmergency(primary, 'emergency');
    });

    if (sosAutoDial && primary) {
        let sec = 5;
        const el = document.getElementById('sosCountdownNum');
        sosCountdownTimer = setInterval(() => {
            sec -= 1;
            if (el) el.textContent = String(Math.max(sec, 0));
            if (sec <= 0) {
                cancelSosCountdown();
                dialEmergency(primary, 'emergency');
            }
        }, 1000);
    } else {
        const el = document.getElementById('sosCountdownNum');
        if (el) el.textContent = 'Tap Call';
    }
}

function instantDial(number) {
    dialEmergency(number, 'emergency');
}

function instantDialDesktop(number) {
    try {
        if (isMobile || isTablet) {
            window.location.href = `tel:${normalizePhoneForDial(number)}`;
            speak(`Calling ${number}`);
        } else {
            // Desktop: Create click-to-call interface
            const callDialog = document.createElement('div');
            callDialog.style.cssText = `
                position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);
                z-index:100001;background:linear-gradient(135deg,#0a0a1a,#1a1a2e);
                color:#fff;padding:30px;border-radius:15px;
                border:2px solid #e94560;box-shadow:0 0 30px rgba(233,69,96,.8);
                text-align:center;min-width:300px;
            `;
            callDialog.innerHTML = `
                <div style="font-size:1.5rem;font-weight:800;margin-bottom:15px;color:#e94560">
                    <i class="fas fa-phone-alt"></i> Emergency Call
                </div>
                <div style="font-size:2rem;font-weight:800;margin-bottom:20px">${number}</div>
                <div style="margin-bottom:20px;color:rgba(255,255,255,.7)">Click to call this emergency number</div>
                <button onclick="window.open('tel:${number}', '_self')" style="
                    background:linear-gradient(135deg,#e94560,#ff6b6b);
                    color:white;border:none;padding:15px 30px;
                    font-size:1.2rem;font-weight:800;border-radius:10px;
                    cursor:pointer;box-shadow:0 4px 20px rgba(233,69,96,.4);
                    margin-right:10px;
                "><i class="fas fa-phone"></i> Call Now</button>
                <button onclick="this.parentElement.remove()" style="
                    background:rgba(255,255,255,.1);color:#fff;
                    border:1px solid rgba(255,255,255,.3);padding:15px 25px;
                    font-size:1rem;border-radius:10px;cursor:pointer;
                ">Cancel</button>
            `;
            document.body.appendChild(callDialog);
            speak(`Ready to call ${number}`);
        }
    } catch (e) {
        console.error('Dial error:', e);
        if (navigator.clipboard) {
            navigator.clipboard.writeText(number);
            showMobileFeedback(`Number ${number} copied`, 'success');
        }
    }
}

// ========== PWA ==========
function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(err => {
        console.warn('Service worker registration failed:', err);
    });
}

// ========== INIT ==========
window.addEventListener('load', () => {
    applyAccessibility();
    applyVoiceLanguage();
    document.getElementById('sosAutoDialToggle')?.classList.toggle('on', sosAutoDial);
    initVoiceSearch();
    fetchSystemStatus();
    initApiExplorer();
    initMap(20, 0);
    map.setZoom(2);
    setTimeout(() => loadDisasterZones(), 500);
    registerServiceWorker();
    onResize();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', () => setTimeout(onResize, 200));

    if (isMobile || isTablet) {
        document.body.style.touchAction = 'manipulation';
    }
});

if (!isMobile && !isTablet) {
    userInput.focus();
}
