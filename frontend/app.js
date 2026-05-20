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

// ========== MOBILE DETECTION ==========
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
const isTablet = /iPad|Android(?!.*Mobile)|Tablet/i.test(navigator.userAgent);

// ========== TOGGLE ==========
function toggleDeep() {
    deepSearch = !deepSearch;
    document.getElementById('toggleSwitch').classList.toggle('on', deepSearch);
}

// ========== TAB SWITCH ==========
function switchTab(tab) {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    if (tab === 'chat') {
        document.querySelector('.tab').classList.add('active');
        document.getElementById('chatPanel').classList.add('active');
    } else {
        document.querySelectorAll('.tab')[1].classList.add('active');
        document.getElementById('disasterPanel').classList.add('active');
        loadCountries();
        if (map) setTimeout(() => map.invalidateSize({animate: true}), 50);
    }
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
            <div class="search-suggestion" onclick="selectSuggestion('${s.text}')">
                <i class="fas ${s.icon}"></i>
                <span>${s.text}</span>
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
        navigation: 'How do I get directions to my destination?',
        emergency: 'What are the emergency numbers in my area?',
        weather: 'What is the current weather forecast?',
        traffic: 'What are the current traffic conditions?'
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
function quickAsk(el) { 
    userInput.value = el.textContent; 
    if (isMobile || isTablet) {
        // Mobile: hide keyboard after selection
        userInput.blur();
    }
    sendQuery(); 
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
    const input = userInput.value.trim();
    if (!input) return;
    addMsg(input, 'user'); 
    userInput.value = '';
    sendBtn.disabled = true; 
    sendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    addTyping();
    try {
        const res = await fetch(`/deep-answer?user_query=${encodeURIComponent(input)}&deep_search=${deepSearch}`);
        if (!res.ok) throw new Error(`Server error: ${res.status}`);
        const data = await res.json();
        removeTyping();
        addMsg(data.answer, 'ai', { 
            mode_used: data.mode_used, 
            cached: data.cached, 
            search: data.search_used, 
            disaster: data.disaster_type 
        });
        updateHistory(input, data.mode_used, data.cached);
    } catch (err) {
        removeTyping();
        addMsg('Connection failed. ' + (err.message.includes('Failed to fetch') ? 'Server not running.' : err.message), 'ai');
    } finally {
        sendBtn.disabled = false; 
        sendBtn.innerHTML = '<i class="fas fa-paper-plane"></i> Ask';
        if (!isMobile) userInput.focus();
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
    // Parse coordinates from inputs
    const startInput = document.getElementById('routeStart').value.trim();
    const endInput = document.getElementById('routeEnd').value.trim();
    
    if (!startInput || !endInput) {
        speak('Please set start and destination points.');
        showMobileFeedback('Set start and destination', 'error');
        return;
    }
    
    const parseCoord = (s) => {
        const parts = s.split(',').map(p => parseFloat(p.trim()));
        return { lat: parts[0], lon: parts[1] };
    };
    
    const start = parseCoord(startInput);
    const end = parseCoord(endInput);
    
    const btn = document.getElementById('routeBtn');
    btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Calculating...';
    btn.disabled = true;
    
    try {
        const res = await fetch(`/route?start_lat=${start.lat}&start_lon=${start.lon}&end_lat=${end.lat}&end_lon=${end.lon}&vehicle=${selectedVehicle}&use_traffic=true`);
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
        L.marker([start.lat, start.lon], {icon: makeStartIcon()}).addTo(map).bindPopup('<b>Start</b>');
        L.marker([end.lat, end.lon], {icon: makeEndIcon()}).addTo(map).bindPopup('<b>Destination</b>');
        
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
        
    } catch(e) {
        speak('Routing failed. Check your coordinates.');
        showMobileFeedback('Routing failed', 'error');
        console.error(e);
    } finally {
        btn.innerHTML = '<i class="fas fa-directions"></i> Find Route';
        btn.disabled = false;
    }
}

function showRouteResult(data) {
    const rr = document.getElementById('routeResult');
    rr.classList.add('show');
    
    // Traffic indicator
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
        const trafficBadge = s.traffic_adjusted ? '<span style="color:var(--orange);font-size:.6rem">⚠️</span>' : '';
        stepsHtml += `<div class="route-step" onclick="highlightStep(${idx})"><div class="step-icon"><i class="fas fa-${dirIcon}"></i></div><span>${s.instruction || 'Continue'} ${trafficBadge}</span><span class="step-dist">${s.distance > 1000 ? (s.distance/1000).toFixed(1)+'km' : s.distance+'m'}</span></div>`;
    });
    
    // Construction warnings with impact levels
    let warnHtml = '';
    data.construction_warnings.forEach(w => {
        const impactColor = w.impact === 'high' ? 'var(--accent)' : 'var(--orange)';
        warnHtml += `<div class="construction-warn" style="border-color:${impactColor}"><i class="fas fa-hard-hat"></i> ${w.name}: ${w.desc}${w.restrictions.length ? ' (Restrictions: '+w.restrictions.join(', ')+')' : ''}</div>`;
    });
    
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
        ${trafficHtml}
        <div class="route-stats">
            ${statsHtml}
        </div>
        <div class="route-steps">${stepsHtml}</div>
        ${warnHtml}
        ${alternativesHtml}
        <div class="share-section">
            ${shareBtn}
            ${exportBtns}
        </div>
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
    // Voice: step
    const steps = document.querySelectorAll('.route-step');
    if (steps[idx]) {
        const text = steps[idx].querySelector('span')?.textContent || '';
        speak(text);
        
        // Mobile: highlight current step
        steps.forEach((s, i) => {
            s.style.background = i === idx ? 'rgba(0,210,255,.2)' : '';
        });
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
            initMap(lat, lon);
            showMapOverlay(`${lat.toFixed(4)}, ${lon.toFixed(4)}`);
            
            // Set as route start
            routeStartCoord = { lat, lon };
            document.getElementById('routeStart').value = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
            settingPoint = 'end';
            
            try {
                const rg = await fetch(`https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`);
                const rd = await rg.json();
                const cc = rd.address?.country_code?.toUpperCase() || '';
                const city = rd.address?.city || rd.address?.town || rd.address?.village || '';
                const country = rd.address?.country || '';
                showMapOverlay(`${city}, ${country}`);
                if (cc) {
                    selCountry = cc;
                    document.getElementById('countrySelect').value = cc;
                    const rr = await fetch(`/disaster-relief?country=${cc}`);
                    showRelief(await rr.json(), {city, country, lat, lon, timezone: rd.address?.state || ''});
                }
            } catch(e) { 
                showMapOverlay('Reverse geocoding failed'); 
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
            // Enhanced location display with precision
            const locationText = `${loc.city}, ${loc.region}, ${loc.country}`;
            const precision = data.accuracy || 'Unknown';
            const method = data.method || 'IP Detection';
            
            showOnMap(loc.latitude, loc.longitude, locationText);
            showMapOverlay(locationText);
            routeStartCoord = { lat: loc.latitude, lon: loc.longitude };
            document.getElementById('routeStart').value = `${loc.latitude}, ${loc.longitude}`;
            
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
        btn.innerHTML = '<i class="fas fa-globe"></i> IP Detect'; 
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
async function triggerSOS() {
    showMobileFeedback('SOS ACTIVATED', 'error');
    speak('Emergency SOS activated. Getting emergency contacts.');
    
    // Enhanced SOS visual effects
    const flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;background:rgba(233,69,96,.15);z-index:99999;pointer-events:none;animation:pulse 1s infinite';
    document.body.appendChild(flash);
    
    // Add SOS overlay with countdown
    const sosOverlay = document.createElement('div');
    sosOverlay.style.cssText = 'position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:100000;background:rgba(0,0,0,.9);color:#fff;padding:30px;border-radius:20px;text-align:center;border:3px solid #e94560;box-shadow:0 0 30px rgba(233,69,96,.8)';
    sosOverlay.innerHTML = '<div style="font-size:2rem;font-weight:800;margin-bottom:10px"><i class="fas fa-exclamation-triangle"></i> SOS</div><div style="font-size:1.2rem">Emergency Mode Active</div>';
    document.body.appendChild(sosOverlay);
    
    // Auto-dial after 3 seconds
    let countdown = 3;
    const countdownInterval = setInterval(() => {
        countdown--;
        if (countdown <= 0) {
            clearInterval(countdownInterval);
            if (sosOverlay.parentNode) document.body.removeChild(sosOverlay);
        }
    }, 1000);
    
    setTimeout(() => { if (flash.parentNode) document.body.removeChild(flash); }, 8000);
    
    try {
        let locData = null;
        try { locData = await (await fetch('/locate-me')).json(); } catch(e) {}
        const loc = locData?.location;
        const cc = loc?.country_code || selCountry || 'IN';
        const data = await (await fetch(`/disaster-relief?country=${cc}`)).json();
        const rr = document.getElementById('reliefResults');
        rr.classList.add('show');
        
        let html = `<h3 style="color:#e94560;font-size:1.3rem;text-align:center;margin-bottom:15px"><i class="fas fa-exclamation-triangle"></i> EMERGENCY - ${loc?.city||'Unknown'}, ${loc?.country||'Unknown'}</h3>`;
        
        if (data.emergency_numbers) {
            const em = data.emergency_numbers;
            html += '<div style="background:linear-gradient(135deg,rgba(233,69,96,.1),rgba(233,69,96,.05));border:2px solid rgba(233,69,96,.3);border-radius:15px;padding:20px;margin:8px 0;box-shadow:0 4px 20px rgba(233,69,96,.2)">';
            html += '<div style="color:#e94560;font-weight:800;font-size:1rem;margin-bottom:12px;text-align:center">🚨 EMERGENCY CONTACTS 🚨</div>';
            
            // Primary emergency number with instant dial
            if (em.unified) {
                html += `
                    <div style="text-align:center;margin-bottom:15px">
                        <button onclick="instantDial('${em.unified}')" style="
                            background:linear-gradient(135deg,#e94560,#ff6b6b);
                            color:white;
                            border:none;
                            padding:20px 40px;
                            font-size:1.5rem;
                            font-weight:800;
                            border-radius:15px;
                            cursor:pointer;
                            box-shadow:0 4px 20px rgba(233,69,96,.4);
                            animation:emergencyPulse 1s infinite;
                            margin-bottom:10px;
                        "><i class="fas fa-phone-alt"></i> CALL ${em.unified}</button>
                        <div style="color:rgba(255,255,255,.7);font-size:.9rem">⚡ ONE-TAP EMERGENCY ⚡</div>
                    </div>
                `;
            }
            
            // Secondary emergency numbers
            if (em.police) html += `
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                    <span style="color:#fff;font-weight:600"><i class="fas fa-shield-alt"></i> Police</span>
                    <button onclick="instantDial('${em.police}')" style="
                        background:rgba(78,204,163,.2);
                        color:#4ecca3;
                        border:1px solid #4ecca3;
                        padding:8px 16px;
                        border-radius:8px;
                        cursor:pointer;
                        font-weight:600;
                    "><i class="fas fa-phone"></i> ${em.police}</button>
                </div>
            `;
            if (em.fire) html += `
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                    <span style="color:#fff;font-weight:600"><i class="fas fa-fire"></i> Fire</span>
                    <button onclick="instantDial('${em.fire}')" style="
                        background:rgba(255,165,0,.2);
                        color:#ffa502;
                        border:1px solid #ffa502;
                        padding:8px 16px;
                        border-radius:8px;
                        cursor:pointer;
                        font-weight:600;
                    "><i class="fas fa-phone"></i> ${em.fire}</button>
                </div>
            `;
            if (em.ambulance) html += `
                <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                    <span style="color:#fff;font-weight:600"><i class="fas fa-ambulance"></i> Ambulance</span>
                    <button onclick="instantDial('${em.ambulance}')" style="
                        background:rgba(255,255,255,.1);
                        color:#fff;
                        border:1px solid rgba(255,255,255,.3);
                        padding:8px 16px;
                        border-radius:8px;
                        cursor:pointer;
                        font-weight:600;
                    "><i class="fas fa-phone"></i> ${em.ambulance}</button>
                </div>
            `;
            html += '</div>';
            
            // Voice announcement with countdown
            setTimeout(() => {
                speak(`Emergency! Calling ${em.unified} in 3 seconds. Police: ${em.police}. Fire: ${em.fire}. Ambulance: ${em.ambulance}.`);
            }, 1000);
        }
        
        // Special helplines with instant dial
        if (data.special_helplines) {
            html += '<div style="margin-top:15px;background:rgba(147,51,234,.1);border:1px solid rgba(147,51,234,.3);border-radius:12px;padding:15px">';
            html += '<div style="color:#9333ea;font-weight:700;font-size:.9rem;margin-bottom:10px;text-align:center">🆘 SPECIAL HELPLINES 🆘</div>';
            for (const [k,v] of Object.entries(data.special_helplines)) {
                const label = k.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
                html += `
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
                        <span style="color:#fff;font-weight:600">${label}</span>
                        <button onclick="instantDial('${v}')" style="
                            background:rgba(147,51,234,.2);
                            color:#9333ea;
                            border:1px solid #9333ea;
                            padding:6px 12px;
                            border-radius:6px;
                            cursor:pointer;
                            font-weight:600;
                            font-size:.8rem;
                        "><i class="fas fa-phone"></i> ${v}</button>
                    </div>
                `;
            }
            html += '</div>';
        }
        
        // Agencies with instant dial
        if (data.agencies) {
            html += '<div style="margin-top:15px">';
            html += '<div style="color:#00d2ff;font-weight:700;font-size:.9rem;margin-bottom:10px;text-align:center">🏢 EMERGENCY AGENCIES 🏢</div>';
            data.agencies.slice(0,4).forEach(a => {
                html += `
                    <div style="background:rgba(0,210,255,.05);border:1px solid rgba(0,210,255,.2);border-radius:10px;padding:12px;margin-bottom:8px;display:flex;align-items:center;justify-content:space-between">
                        <div>
                            <span style="color:#00d2ff;font-weight:700">${a.n}</span>
                            <span style="color:rgba(255,255,255,.7);font-size:.8rem;margin-left:8px">${a.p}</span>
                        </div>
                        <div>
                            <button onclick="instantDial('${a.p}')" style="
                                background:rgba(0,210,255,.2);
                                color:#00d2ff;
                                border:1px solid #00d2ff;
                                padding:6px 12px;
                                border-radius:6px;
                                cursor:pointer;
                                font-weight:600;
                                font-size:.8rem;
                                margin-right:5px;
                            "><i class="fas fa-phone"></i></button>
                            ${a.u ? `<a href="https://${a.u}" target="_blank" style="
                                color:#00d2ff;
                                text-decoration:none;
                                padding:6px 8px;
                                border-radius:6px;
                                font-size:.8rem;
                            "><i class="fas fa-external-link-alt"></i></a>` : ''}
                        </div>
                    </div>
                `;
            });
            html += '</div>';
        }
        
        rr.innerHTML = html;
        
        // Auto-dial primary emergency after 3 seconds
        setTimeout(() => {
            if (data.emergency_numbers?.unified) {
                instantDial(data.emergency_numbers.unified);
            }
        }, 3000);
        
    } catch(e) { 
        console.error('SOS error:', e);
        speak('Call your local emergency number immediately.'); 
    }
}

// Instant dial function
function instantDial(number) {
    try {
        // Mobile: Use tel: protocol
        if (isMobile || isTablet) {
            window.location.href = `tel:${number}`;
            speak(`Calling emergency number ${number}`);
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
            speak(`Ready to call emergency number ${number}`);
        }
    } catch(e) {
        console.error('Dial error:', e);
        // Fallback: copy to clipboard
        navigator.clipboard.writeText(number);
        showMobileFeedback(`Emergency number ${number} copied to clipboard`, 'success');
        speak(`Emergency number ${number} copied to clipboard`);
    }
}

// ========== INIT ==========
window.addEventListener('load', () => {
    initMap(20, 0);
    map.setZoom(2);
    // Auto-load disaster zones
    setTimeout(() => loadDisasterZones(), 500);
    
    // Mobile optimizations
    if (isMobile || isTablet) {
        // Add touch gestures
        document.body.style.touchAction = 'manipulation';
        
        // Optimize for mobile performance
        document.documentElement.style.setProperty('--radius', '12px');
        
        // Add PWA manifest
        const manifest = {
            name: "AIM A.I. Navigation",
            short_name: "AIM Nav",
            description: "AI-powered navigation with disaster mapping",
            start_url: window.location.origin,
            display: "standalone",
            background_color: "#0a0a1a",
            theme_color: "#e94560",
            icons: [{
                src: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🧭</text></svg>",
                sizes: "192x192",
                type: "image/svg+xml"
            }]
        };
        
        const manifestStr = JSON.stringify(manifest);
        const manifestBlob = new Blob([manifestStr], { type: 'application/json' });
        const manifestUrl = URL.createObjectURL(manifestBlob);
        
        const link = document.createElement('link');
        link.rel = 'manifest';
        link.href = manifestUrl;
        document.head.appendChild(link);
    }
});

if (!isMobile) {
    userInput.focus();
}
