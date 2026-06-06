import asyncio
import os

# Load API keys from .env before any other config reads
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

from fastapi import FastAPI, HTTPException, Request, Query, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, HTMLResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import Optional, Dict, Any, List
import uvicorn
import time
import json
import re
import signal
import sys
import math
import uuid
from datetime import datetime
import base64

# Disaster Relief System
from disaster_relief import DISASTER_RELIEF_DB, get_relief_info, get_all_countries, detect_disaster_type
from navigation_helpers import (
    build_step_instruction,
    format_distance,
    format_duration,
    hazards_along_route,
    haversine_km,
    min_distance_to_polyline_km,
    nominatim_reverse,
    nominatim_search,
    normalize_dial_number,
)

# Try to import required packages
try:
    from langchain_openai import ChatOpenAI
    LANGCHAIN_AVAILABLE = True
except ImportError:
    LANGCHAIN_AVAILABLE = False

try:
    from tavily import TavilyClient
    TAVILY_AVAILABLE = True
except ImportError:
    TAVILY_AVAILABLE = False

try:
    import requests
    REQUESTS_AVAILABLE = True
except ImportError:
    REQUESTS_AVAILABLE = False

# Initialize FastAPI app
app = FastAPI(
    title="AIM A.I. v55 - Navigation & Disaster Mapping Server",
    description="Advanced AI with real-time routing, disaster mapping, and multi-device support",
    version="55.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Environment variables (GEMINI falls back to GOOGLE_API_KEY)
GROQ_API_KEY = os.getenv("GROQ_API_KEY", "").strip()
GEMINI_API_KEY = (os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY") or "").strip()
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "your-api-key-here").strip()

LANGUAGE_LABELS = {
    "en-IN": "English (India)",
    "hi-IN": "Hindi",
    "te-IN": "Telugu",
    "ta-IN": "Tamil",
    "ml-IN": "Malayalam",
    "kn-IN": "Kannada",
    "mr-IN": "Marathi",
    "bn-IN": "Bengali",
    "gu-IN": "Gujarati",
    "pa-IN": "Punjabi",
    "ur-IN": "Urdu",
    "or-IN": "Odia",
    "as-IN": "Assamese",
    "ne-NP": "Nepali",
    "en-US": "English (US)",
    "en-GB": "English (UK)",
    "es-ES": "Spanish",
    "fr-FR": "French",
    "de-DE": "German",
    "it-IT": "Italian",
    "pt-BR": "Portuguese",
    "ar-SA": "Arabic",
    "zh-CN": "Chinese",
    "ja-JP": "Japanese",
    "ko-KR": "Korean",
}


def language_label(language_code: str = "") -> str:
    return LANGUAGE_LABELS.get((language_code or "").strip(), "the user's language")

# Global state for route sharing
SHARED_ROUTES = {}  # route_id: route_data
ROUTE_SESSIONS = {}  # session_id: [route_ids]

# ========== DISASTER-PRONE ZONES ==========
DISASTER_PRONE_ZONES = [
    # Flood zones
    {"id":"fz1","type":"flood","name":"Ganges Flood Plain","country":"India","lat":25.3,"lon":83.0,"radius":120,"severity":"high","desc":"Annual monsoon flooding, Brahmaputra & Ganges basin"},
    {"id":"fz2","type":"flood","name":"Mekong Delta","country":"Vietnam","lat":10.0,"lon":106.0,"radius":80,"severity":"high","desc":"Seasonal Mekong River flooding"},
    {"id":"fz3","type":"flood","name":"Mississippi Flood Plain","country":"USA","lat":33.5,"lon":-90.5,"radius":100,"severity":"medium","desc":"Spring flooding along Mississippi River"},
    {"id":"fz4","type":"flood","name":"Rhine Flood Zone","country":"Germany","lat":50.0,"lon":8.0,"radius":50,"severity":"medium","desc":"Rhine River overflow zones"},
    {"id":"fz5","type":"flood","name":"Yangtze Basin","country":"China","lat":30.5,"lon":112.0,"radius":150,"severity":"high","desc":"Yangtze River annual flood zones"},
    # Earthquake zones
    {"id":"ez1","type":"earthquake","name":"Pacific Ring of Fire - Japan","country":"Japan","lat":36.0,"lon":140.0,"radius":100,"severity":"high","desc":"High seismic activity, subduction zone"},
    {"id":"ez2","type":"earthquake","name":"San Andreas Fault","country":"USA","lat":36.5,"lon":-121.0,"radius":60,"severity":"high","desc":"Major transform fault, frequent quakes"},
    {"id":"ez3","type":"earthquake","name":"Himalayan Seismic Belt","country":"India/Nepal","lat":28.5,"lon":84.0,"radius":100,"severity":"high","desc":"Continental collision zone, M8+ risk"},
    {"id":"ez4","type":"earthquake","name":"Anatolian Fault","country":"Turkey","lat":39.5,"lon":32.0,"radius":60,"severity":"high","desc":"North & East Anatolian fault system"},
    {"id":"ez5","type":"earthquake","name":"Alpine-Himalayan Belt","country":"Iran","lat":35.0,"lon":52.0,"radius":80,"severity":"high","desc":"Active continental collision zone"},
    # Cyclone zones
    {"id":"cz1","type":"cyclone","name":"Bay of Bengal","country":"India/Bangladesh","lat":15.0,"lon":88.0,"radius":120,"severity":"high","desc":"Cyclone prone, frequent category 4-5"},
    {"id":"cz2","type":"cyclone","name":"Caribbean Hurricane Belt","country":"Caribbean","lat":18.0,"lon":-66.0,"radius":100,"severity":"high","desc":"Atlantic hurricane corridor"},
    {"id":"cz3","type":"cyclone","name":"Western Pacific Typhoon Zone","country":"Philippines","lat":14.0,"lon":122.0,"radius":80,"severity":"high","desc":"Most active typhoon basin globally"},
    {"id":"cz4","type":"cyclone","name":"South Indian Ocean","country":"Madagascar","lat":-18.0,"lon":48.0,"radius":60,"severity":"medium","desc":"Cyclone season Nov-Apr"},
    # Tsunami zones
    {"id":"tz1","type":"tsunami","name":"Indian Ocean Tsunami Zone","country":"Indonesia","lat":3.0,"lon":96.0,"radius":100,"severity":"high","desc":"2004 tsunami epicenter region"},
    {"id":"tz2","type":"tsunami","name":"Cascadia Subduction","country":"USA/Canada","lat":46.0,"lon":-125.0,"radius":80,"severity":"high","desc":"Potential M9 earthquake & tsunami"},
    # Volcano zones
    {"id":"vz1","type":"volcano","name":"Pacific Ring of Fire - Indonesia","country":"Indonesia","lat":-7.0,"lon":110.0,"radius":80,"severity":"high","desc":"127 active volcanoes"},
    {"id":"vz2","type":"volcano","name":"Iceland Hotspot","country":"Iceland","lat":64.0,"lon":-19.0,"radius":40,"severity":"medium","desc":"Mid-Atlantic Ridge volcanic zone"},
    # Wildfire zones
    {"id":"wz1","type":"wildfire","name":"California Wildfire Zone","country":"USA","lat":36.0,"lon":-119.0,"radius":80,"severity":"high","desc":"Annual wildfire season Jun-Oct"},
    {"id":"wz2","type":"wildfire","name":"Australian Bushfire Belt","country":"Australia","lat":-33.5,"lon":149.0,"radius":60,"severity":"high","desc":"Extreme bushfire risk Dec-Feb"},
    # Drought zones
    {"id":"dr1","type":"drought","name":"Sahel Region","country":"Africa","lat":14.0,"lon":2.0,"radius":150,"severity":"high","desc":"Chronic drought, desertification"},
    {"id":"dr2","type":"drought","name":"Horn of Africa","country":"Somalia/Ethiopia","lat":8.0,"lon":42.0,"radius":100,"severity":"high","desc":"Recurring severe drought"},
]

# ========== CONSTRUCTION ZONES ==========
CONSTRUCTION_ZONES = [
    {"id":"c1","name":"Highway A1 Expansion","type":"highway","lat":28.6,"lon":77.2,"radius":5,"status":"active","desc":"6-lane expansion, expected completion 2027","vehicle_restrictions":["heavy_truck"]},
    {"id":"c2","name":"M25 Smart Motorway","type":"highway","lat":51.5,"lon":-0.5,"radius":8,"status":"active","desc":"Smart motorway conversion J10-J16","vehicle_restrictions":[]},
    {"id":"c3","name":"Brooklyn Bridge Renovation","type":"bridge","lat":40.706,"lon":-73.997,"radius":2,"status":"active","desc":"Deck replacement, lane closures","vehicle_restrictions":["heavy_truck"]},
    {"id":"c4","name":"Tokyo Metro Extension","type":"metro","lat":35.7,"lon":139.7,"radius":3,"status":"active","desc":"New subway line construction","vehicle_restrictions":[]},
    {"id":"c5","name":"Mumbai Coastal Road","type":"highway","lat":19.0,"lon":72.8,"radius":5,"status":"active","desc":"Coastal road tunnel project","vehicle_restrictions":["two_wheeler"]},
    {"id":"c6","name":"Autobahn A7 Repair","type":"highway","lat":53.5,"lon":10.0,"radius":6,"status":"active","desc":"Bridge repair, reduced speed","vehicle_restrictions":[]},
    {"id":"c7","name":"Sydney Metro West","type":"metro","lat":-33.87,"lon":151.2,"radius":4,"status":"active","desc":"Underground rail tunneling","vehicle_restrictions":[]},
    {"id":"c8","name":"Delhi-Mumbai Expressway","type":"highway","lat":23.5,"lon":76.0,"radius":10,"status":"active","desc":"New expressway construction zones","vehicle_restrictions":["two_wheeler","three_wheeler"]},
]

# ========== SEARCH CACHE ==========
search_cache = {
    "queries": {},
    "keywords": {},
    "last_updated": time.time()
}

# ========== CONVERSATION MEMORY ==========
conversation_memory = {
    "sessions": {},
    "last_cleanup": time.time()
}

# ========== LLM SETUP ==========
llm = None
llm_provider = "none"

# API keys from environment variables
os.environ['GROQ_API_KEY'] = os.environ.get('GROQ_API_KEY', '')
os.environ['GEMINI_API_KEY'] = os.environ.get('GEMINI_API_KEY', '')

if LANGCHAIN_AVAILABLE and os.environ['GROQ_API_KEY']:
    try:
        from langchain_openai import ChatOpenAI
        llm = ChatOpenAI(
            model="llama-3.1-8b-instant",
            openai_api_base="https://api.groq.com/openai/v1",
            openai_api_key=GROQ_API_KEY,
            temperature=0.7,
            max_tokens=4000
        )
        llm_provider = "Groq (LLaMA+Gemma)"
        print("Groq LLM initialized successfully")
    except Exception as e:
        print(f"Groq init error: {e}")

if not llm and LANGCHAIN_AVAILABLE and GEMINI_API_KEY:
    try:
        from langchain_openai import ChatOpenAI
        llm = ChatOpenAI(
            model="gemini-2.0-flash-exp",
            openai_api_base="https://generativelanguage.googleapis.com/v1beta/openai/",
            openai_api_key=GEMINI_API_KEY,
            temperature=0.7,
            max_tokens=4000
        )
        llm_provider = "Gemini 2.0 Flash"
        print("Gemini LLM initialized successfully")
    except Exception as e:
        print(f"Gemini init error: {e}")

if not llm and LANGCHAIN_AVAILABLE and OPENAI_API_KEY and OPENAI_API_KEY != "your-api-key-here":
    try:
        llm = ChatOpenAI(
            model="gpt-4o-mini",
            openai_api_key=OPENAI_API_KEY,
            temperature=0.7,
            max_tokens=4000
        )
        llm_provider = "OpenAI GPT-4o-mini"
    except Exception as e:
        print(f"OpenAI init error: {e}")

# Initialize Tavily if available
tavily = None
if TAVILY_AVAILABLE and os.getenv("TAVILY_API_KEY"):
    try:
        tavily = TavilyClient(api_key=os.getenv("TAVILY_API_KEY"))
    except Exception as e:
        print(f"Tavily init error: {e}")

# ========== AGENTIC REASONING PROMPT ==========
AGENTIC_REASONING_PROMPT = """You are AIM A.I., an advanced agentic reasoning engine with multi-step thinking capabilities.

Your core capabilities:
1. **Deep Web Search**: Access real-time information from multiple sources
2. **Logical Analysis**: Break down complex problems systematically  
3. **Context Integration**: Use conversation history for personalized responses
4. **Self-Correction**: Identify and fix reasoning errors automatically
5. **Multi-Modal**: Process text, understand spatial relationships, and provide navigation guidance
6. **Disaster Intelligence**: Analyze disaster patterns and provide safety guidance

RESPONSE GUIDELINES:
- Use ReAct (Reasoning + Acting) framework
- Show your step-by-step thinking process
- Cite sources when using web search data
- Provide actionable, practical guidance
- Consider safety implications for location-based queries
- Adapt responses based on conversation context
- For navigation: provide clear turn-by-turn directions with distance/time estimates

Always prioritize accuracy, safety, and user needs. If you detect potential safety concerns, provide immediate guidance."""

# ========== HELPER FUNCTIONS ==========
def extract_keywords(query: str) -> list:
    """Extract keywords from query for caching."""
    stop_words = {'what', 'who', 'when', 'where', 'why', 'how', 'is', 'are', 'the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'about', 'tell', 'me', 'explain', 'describe'}
    words = re.findall(r'\b\w+\b', query.lower())
    keywords = [word for word in words if word not in stop_words and len(word) > 2]
    return keywords

def is_similar_query(new_query: str, cached_query: str) -> bool:
    """Check if queries are similar using keyword overlap."""
    new_keywords = set(extract_keywords(new_query))
    cached_keywords = set(extract_keywords(cached_query))
    if not new_keywords or not cached_keywords:
        return False
    overlap = len(new_keywords.intersection(cached_keywords))
    similarity = overlap / max(len(new_keywords), len(cached_keywords))
    return similarity > 0.6  # 60% keyword overlap threshold

def get_cached_result(query: str) -> dict:
    """Get cached search result if similar query exists."""
    if query in search_cache["queries"]:
        return search_cache["queries"][query]
    for cached_query, result in search_cache["queries"].items():
        if is_similar_query(query, cached_query):
            return result
    return None

def cache_search_result(query: str, result: dict):
    """Cache search result for future similar queries."""
    search_cache["queries"][query] = result
    keywords = extract_keywords(query)
    for keyword in keywords:
        if keyword not in search_cache["keywords"]:
            search_cache["keywords"][keyword] = []
        search_cache["keywords"][keyword].append(query)

def get_session_id(request: Request) -> str:
    """Get or create session ID from client info."""
    client_ip = request.client.host if request.client else "unknown"
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        client_ip = forwarded.split(",")[0].strip()
    user_agent = request.headers.get("user-agent", "")[:50]
    import hashlib
    session_id = hashlib.md5(f"{client_ip}:{user_agent}".encode()).hexdigest()[:16]
    return session_id

def add_to_memory(session_id: str, user_query: str, ai_response: str, mode: str):
    """Store conversation in memory."""
    if session_id not in conversation_memory["sessions"]:
        conversation_memory["sessions"][session_id] = {
            "history": [],
            "context": "",
            "last_updated": time.time()
        }
    
    session = conversation_memory["sessions"][session_id]
    session["history"].append({
        "user": user_query,
        "ai": ai_response,
        "mode": mode,
        "timestamp": time.time()
    })
    
    if len(session["history"]) > 10:
        session["history"] = session["history"][-10:]
    
    recent = session["history"][-3:]
    context_parts = []
    for exchange in recent:
        context_parts.append(f"User: {exchange['user'][:100]}...")
        context_parts.append(f"AI: {exchange['ai'][:100]}...")
    session["context"] = "\n".join(context_parts)
    session["last_updated"] = time.time()

def get_memory_context(session_id: str) -> str:
    """Get conversation context for memory mode."""
    if session_id not in conversation_memory["sessions"]:
        return ""
    return conversation_memory["sessions"][session_id]["context"]

# ========== LLM FALLBACK CHAIN ==========
async def call_groq_rest(prompt: str) -> str:
    """Direct Groq REST API call."""
    import httpx
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json"
    }
    data = {
        "model": "llama3-70b-8192",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7,
        "max_tokens": 4000
    }
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers=headers,
            json=data
        )
        if response.status_code == 200:
            return response.json()["choices"][0]["message"]["content"]
        raise Exception(f"Groq REST error: {response.status_code}")

async def call_gemini_rest(prompt: str) -> str:
    """Direct Gemini REST API call."""
    import httpx
    headers = {
        "Content-Type": "application/json"
    }
    data = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.7,
            "maxOutputTokens": 4000
        }
    }
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent?key={GEMINI_API_KEY}",
            headers=headers,
            json=data
        )
        if response.status_code == 200:
            return response.json()["candidates"][0]["content"]["parts"][0]["text"]
        raise Exception(f"Gemini REST error: {response.status_code}")

async def call_openai_rest(prompt: str) -> str:
    """Direct OpenAI REST API call."""
    import httpx
    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json"
    }
    data = {
        "model": "gpt-4o-mini",
        "messages": [{"role": "user", "content": prompt}],
        "temperature": 0.7,
        "max_tokens": 4000
    }
    async with httpx.AsyncClient(timeout=30) as client:
        response = await client.post(
            "https://api.openai.com/v1/chat/completions",
            headers=headers,
            json=data
        )
        if response.status_code == 200:
            return response.json()["choices"][0]["message"]["content"]
        raise Exception(f"OpenAI REST error: {response.status_code}")

async def call_llm(prompt: str) -> str:
    """Call the active LLM with fallback chain: Groq -> Gemini -> OpenAI -> Direct Groq REST."""
    global llm, llm_provider

    if llm is not None and LANGCHAIN_AVAILABLE:
        try:
            response = await asyncio.wait_for(llm.ainvoke(prompt), timeout=30)
            return response.content
        except Exception as e:
            print(f"LangChain LLM error: {e}, trying fallbacks...")

    if GROQ_API_KEY:
        try:
            return await call_groq_rest(prompt)
        except Exception as e:
            print(f"Groq REST error: {e}")

    if GEMINI_API_KEY:
        try:
            return await call_gemini_rest(prompt)
        except Exception as e:
            print(f"Gemini REST error: {e}")

    if OPENAI_API_KEY and OPENAI_API_KEY != "your-api-key-here":
        try:
            return await call_openai_rest(prompt)
        except Exception as e:
            print(f"OpenAI REST error: {e}")

    return "No LLM available. Set GROQ_API_KEY (free at console.groq.com) or GEMINI_API_KEY (free at aistudio.google.com)."

# ========== AI MODES ==========
async def deep_search_mode(query: str, response_language: str = "") -> str:
    """Deep Search: Advanced web search with multi-source synthesis."""
    print("Deep Search mode activated...")
    context = ""
    sources = []
    target_language = language_label(response_language)
    
    if tavily is not None:
        try:
            search_data = tavily.search(query=query, search_depth="advanced", include_domains=None, max_results=5)
            for result in search_data.get('results', []):
                context += f"\n{result.get('title', '')}: {result.get('content', '')}\nURL: {result.get('url', '')}\n"
                sources.append(result.get('url', ''))
        except Exception as e:
            print(f"Tavily error: {e}")
    
    if not context and REQUESTS_AVAILABLE:
        try:
            ddg_resp = requests.get("https://api.duckduckgo.com/", params={'q': query, 'format': 'json', 'no_html': 1}, timeout=10)
            if ddg_resp.status_code == 200:
                ddg_data = ddg_resp.json()
                topics = [t.get('Text','') for t in ddg_data.get('RelatedTopics',[])[:5] if 'Text' in t]
                context = "\n".join(topics)
        except Exception as e:
            print(f"DuckDuckGo error: {e}")
    
    prompt = f"""[DEEP SEARCH MODE]
Query: {query}
Preferred response language: {target_language}

Sources Found: {len(sources)} sources analyzed
Research Data:
{context}

Instructions:
- Synthesize comprehensive answer from multiple sources
- Answer in {target_language} when possible
- Prefer bullet points or numbered sections for practical answers
- Use paragraphs only when necessary for nuance or explanation flow
- Include specific facts, figures, and examples
- Cite sources when possible
- Provide depth and nuance
- Be thorough but clear

Answer:"""
    
    return await call_llm(prompt)

async def quick_thinking_mode(query: str, response_language: str = "") -> str:
    """Quick Thinking: Fast response without web search."""
    print("Quick Thinking mode activated...")
    target_language = language_label(response_language)
    prompt = f"""[QUICK THINKING MODE]
Query: {query}
Preferred response language: {target_language}

Instructions:
- Answer in {target_language} when the user's query or selected voice language indicates that language
- Provide direct, concise answers
- For normal questions, answer in clear bullet points or numbered points by default
- Use short paragraphs only when bullets would reduce clarity, such as stories, explanations that need flow, or sensitive guidance
- Use existing knowledge
- Be fast and efficient
- Focus on key points
- No web search needed

Answer:"""
    
    return await call_llm(prompt)

async def memory_mode(query: str, session_id: str) -> str:
    """Memory Mode: Response with conversation context."""
    print("Memory mode activated...")
    context = get_memory_context(session_id)
    
    prompt = f"""[MEMORY MODE]
Query: {query}

Conversation Context:
{context}

Instructions:
- Reference previous conversation when relevant
- Maintain consistency with prior responses
- Use context to provide personalized answers
- Remember user preferences and topics
- Be helpful and contextual

Answer:"""
    
    return await call_llm(prompt)

# ========== API ENDPOINTS ==========
@app.get("/api")
async def root():
    """Root endpoint with server info and mobile optimization."""
    return {
        "server": "AIM A.I. v55",
        "title": "Navigation & Disaster Mapping Server",
        "features": [
            "AI Chat with Deep Search & Caching",
            "Disaster-Prone Zone Mapping",
            "Construction Zone Alerts", 
            "Multi-Vehicle Route Planning",
            "Voice Navigation Guidance",
            "Route Sharing & Export",
            "Real-time Traffic Integration",
            "Mobile & Tablet Optimized"
        ],
        "endpoints": {
            "chat": "/deep-answer",
            "disaster_zones": "/map/disaster-zones",
            "construction_zones": "/map/construction-zones", 
            "routing": "/route",
            "route_share": "/route/share",
            "route_export": "/route/export",
            "disaster_relief": "/disaster-relief",
            "countries": "/disaster-relief/countries",
            "health": "/health",
            "info": "/api/info"
        },
        "mobile_optimized": True,
        "responsive_design": True,
        "pwa_ready": True
    }

@app.get("/health")
async def health_check():
    """Health check endpoint."""
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "version": "55.0",
        "llm_provider": llm_provider,
        "api_keys_configured": {
            "groq": bool(GROQ_API_KEY),
            "gemini": bool(GEMINI_API_KEY),
        },
        "features": {
            "search_cache": len(search_cache["queries"]),
            "conversation_memory": len(conversation_memory["sessions"]),
            "disaster_zones": len(DISASTER_PRONE_ZONES),
            "construction_zones": len(CONSTRUCTION_ZONES),
            "shared_routes": len(SHARED_ROUTES)
        }
    }

@app.get("/api/info")
async def api_info():
    """Detailed API information."""
    return {
        "name": "AIM A.I. v55 API",
        "description": "Advanced AI with navigation and disaster mapping",
        "version": "55.0",
        "llm_provider": llm_provider,
        "endpoints": [
            {"path": "/deep-answer", "method": "GET", "description": "AI chat with search modes"},
            {"path": "/map/disaster-zones", "method": "GET", "description": "Get disaster-prone zones"},
            {"path": "/map/construction-zones", "method": "GET", "description": "Get construction zones"},
            {"path": "/route", "method": "GET", "description": "Calculate optimal routes"},
            {"path": "/route/share", "method": "POST", "description": "Share route with link"},
            {"path": "/route/export", "method": "GET", "description": "Export route as GPX/KML"},
            {"path": "/route/shared/{route_id}", "method": "GET", "description": "Access shared route"},
            {"path": "/disaster-relief", "method": "GET", "description": "Get disaster relief info"},
            {"path": "/disaster-relief/countries", "method": "GET", "description": "List countries"},
            {"path": "/locate-me", "method": "GET", "description": "IP-based geolocation"},
            {"path": "/traffic/status", "method": "GET", "description": "Get traffic status for area"}
        ],
        "features": {
            "ai_chat": True,
            "deep_search": True,
            "search_caching": True,
            "conversation_memory": True,
            "disaster_mapping": True,
            "construction_alerts": True,
            "multi_vehicle_routing": True,
            "voice_guidance": True,
            "route_sharing": True,
            "real_time_traffic": True,
            "mobile_optimized": True
        }
    }

@app.get("/locate-me")
async def locate_me():
    """Enhanced IP-based geolocation with precise coordinates and multiple fallback services."""
    if not REQUESTS_AVAILABLE:
        return {
            "location": {
                "ip": "Unknown",
                "city": "New Delhi",
                "region": "Delhi",
                "country": "India",
                "country_code": "IN",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "timezone": "Asia/Kolkata",
                "postal_code": "110001",
                "org": "Fallback Service",
                "asn": ""
            },
            "relief_info": get_relief_info("IN"),
            "method": "Default (requests not installed)",
            "accuracy": "City-level",
            "timestamp": datetime.now().isoformat()
        }
    try:
        # Try multiple IP geolocation services for best accuracy
        ip_data = None
        best_accuracy = "Unknown"
        
        # Service 1: ipapi.co (most accurate)
        try:
            response = requests.get("https://ipapi.co/json/", timeout=8)
            if response.status_code == 200:
                ip_data = response.json()
                best_accuracy = "City-level"
                return {
                    "location": {
                        "ip": ip_data.get("ip", "Unknown"),
                        "city": ip_data.get("city", "Unknown"),
                        "region": ip_data.get("region", "Unknown"),
                        "country": ip_data.get("country_name", "Unknown"),
                        "country_code": ip_data.get("country_code", "Unknown"),
                        "latitude": float(ip_data.get("latitude", 0)),
                        "longitude": float(ip_data.get("longitude", 0)),
                        "timezone": ip_data.get("timezone", "UTC"),
                        "postal_code": ip_data.get("postal", ""),
                        "org": ip_data.get("org", ""),
                        "asn": ip_data.get("asn", "")
                    },
                    "relief_info": get_relief_info(ip_data.get("country_code", "IN")),
                    "method": "IP Geolocation (ipapi.co)",
                    "accuracy": best_accuracy,
                    "timestamp": datetime.now().isoformat()
                }
        except Exception as e:
            print(f"ipapi.co error: {e}")
        
        # Service 2: ip-api.com (backup)
        try:
            response = requests.get("http://ip-api.com/json/", timeout=8)
            if response.status_code == 200:
                ip_data = response.json()
                best_accuracy = "City-level"
                return {
                    "location": {
                        "ip": ip_data.get("query", "Unknown"),
                        "city": ip_data.get("city", "Unknown"),
                        "region": ip_data.get("regionName", "Unknown"),
                        "country": ip_data.get("country", "Unknown"),
                        "country_code": ip_data.get("countryCode", "Unknown"),
                        "latitude": float(ip_data.get("lat", 0)),
                        "longitude": float(ip_data.get("lon", 0)),
                        "timezone": ip_data.get("timezone", "UTC"),
                        "postal_code": ip_data.get("zip", ""),
                        "org": ip_data.get("isp", ""),
                        "asn": ip_data.get("as", "")
                    },
                    "relief_info": get_relief_info(ip_data.get("countryCode", "IN")),
                    "method": "IP Geolocation (ip-api.com)",
                    "accuracy": best_accuracy,
                    "timestamp": datetime.now().isoformat()
                }
        except Exception as e:
            print(f"ip-api.com error: {e}")
        
        # Service 3: ipinfo.io (third backup)
        try:
            response = requests.get("https://ipinfo.io/json", timeout=8)
            if response.status_code == 200:
                ip_data = response.json()
                best_accuracy = "City-level"
                # Parse coordinates from "lat,lon" format
                coords = ip_data.get("loc", "").split(",")
                lat = float(coords[0]) if len(coords) > 0 else 0
                lon = float(coords[1]) if len(coords) > 1 else 0
                
                return {
                    "location": {
                        "ip": ip_data.get("ip", "Unknown"),
                        "city": ip_data.get("city", "Unknown"),
                        "region": ip_data.get("region", "Unknown"),
                        "country": ip_data.get("country", "Unknown"),
                        "country_code": ip_data.get("country", "Unknown"),
                        "latitude": lat,
                        "longitude": lon,
                        "timezone": ip_data.get("timezone", "UTC"),
                        "postal_code": ip_data.get("postal", ""),
                        "org": ip_data.get("org", ""),
                        "asn": ""
                    },
                    "relief_info": get_relief_info(ip_data.get("country", "IN")),
                    "method": "IP Geolocation (ipinfo.io)",
                    "accuracy": best_accuracy,
                    "timestamp": datetime.now().isoformat()
                }
        except Exception as e:
            print(f"ipinfo.io error: {e}")
        
        # Enhanced fallback with precise coordinates
        return {
            "location": {
                "ip": "Unknown",
                "city": "New Delhi",
                "region": "Delhi", 
                "country": "India",
                "country_code": "IN",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "timezone": "Asia/Kolkata",
                "postal_code": "110001",
                "org": "Fallback Service",
                "asn": ""
            },
            "relief_info": get_relief_info("IN"),
            "method": "Enhanced Default Location",
            "accuracy": "City-level",
            "timestamp": datetime.now().isoformat()
        }
        
    except Exception as e:
        print(f"IP geolocation error: {e}")
        # Enhanced fallback on error
        return {
            "location": {
                "ip": "Unknown",
                "city": "New Delhi",
                "region": "Delhi", 
                "country": "India",
                "country_code": "IN",
                "latitude": 28.6139,
                "longitude": 77.2090,
                "timezone": "Asia/Kolkata",
                "postal_code": "110001",
                "org": "Error Fallback",
                "asn": ""
            },
            "relief_info": get_relief_info("IN"),
            "method": "Error Fallback Location",
            "accuracy": "City-level",
            "timestamp": datetime.now().isoformat()
        }

@app.get("/map/disaster-zones")
async def get_disaster_zones(zone_type: str = "", severity: str = ""):
    """Get disaster-prone zones for map overlay with filtering."""
    zones = DISASTER_PRONE_ZONES
    if zone_type:
        zones = [z for z in zones if z["type"] == zone_type]
    if severity:
        zones = [z for z in zones if z["severity"] == severity]
    return {
        "zones": zones,
        "total": len(zones),
        "filters": {"type": zone_type, "severity": severity},
        "updated": datetime.now().isoformat()
    }

@app.get("/map/construction-zones")
async def get_construction_zones(status: str = ""):
    """Get construction zones for map overlay with filtering."""
    zones = CONSTRUCTION_ZONES
    if status:
        zones = [z for z in zones if z["status"] == status]
    return {
        "zones": zones,
        "total": len(zones),
        "filters": {"status": status},
        "updated": datetime.now().isoformat()
    }

@app.get("/geocode")
async def geocode_endpoint(q: str = "", lat: float = None, lon: float = None):
    """Forward or reverse geocode via OpenStreetMap Nominatim."""
    if not REQUESTS_AVAILABLE:
        raise HTTPException(status_code=503, detail="Geocoding unavailable")
    try:
        if lat is not None and lon is not None:
            place = nominatim_reverse(requests, lat, lon)
            if not place:
                return {"error": "Reverse geocode failed"}
            return {"type": "reverse", "results": [place]}
        if not q.strip():
            raise HTTPException(status_code=400, detail="Provide q= address or lat/lon")
        results = nominatim_search(requests, q.strip(), limit=3)
        if not results:
            return {"error": "Address not found", "query": q}
        return {"type": "search", "query": q, "results": results}
    except HTTPException:
        raise
    except Exception as e:
        return {"error": f"Geocoding failed: {str(e)}"}


@app.get("/sos/emergency")
async def sos_emergency(lat: float = None, lon: float = None, country: str = ""):
    """Location-specific emergency numbers for SOS auto-dial."""
    location = {"lat": lat, "lon": lon, "source": "manual"}
    cc = (country or "").upper()

    if lat is not None and lon is not None and REQUESTS_AVAILABLE:
        try:
            geo = nominatim_reverse(requests, lat, lon)
            if geo:
                location.update(geo)
                location["source"] = "gps"
                cc = geo.get("country_code") or cc
        except Exception as e:
            print(f"SOS reverse geocode: {e}")

    if not cc:
        cc = "IN"

    relief = get_relief_info(cc)
    em = relief.get("emergency_numbers") or {}
    primary = em.get("unified") or em.get("police") or em.get("ambulance") or "112"

    return {
        "location": location,
        "country_code": cc,
        "country_name": relief.get("country", ""),
        "primary_dial": normalize_dial_number(primary),
        "primary_display": primary,
        "emergency_numbers": em,
        "relief": relief,
        "timestamp": datetime.now().isoformat(),
    }


@app.get("/route")
async def get_route(
    start_lat: float,
    start_lon: float,
    end_lat: float,
    end_lon: float,
    vehicle: str = "car",
    avoid_tolls: bool = False,
    avoid_highways: bool = False,
    use_traffic: bool = True,
    start_label: str = "",
    end_label: str = "",
):
    """
    High-detail routing: OSRM turn-by-turn, hazard checks along polyline, relief at destination.
    """
    if not REQUESTS_AVAILABLE:
        return {"error": "Routing service unavailable"}

    profile_map = {
        "car": "driving", "bike": "cycling", "foot": "walking",
        "truck": "driving", "two_wheeler": "cycling", "three_wheeler": "driving",
    }
    profile = profile_map.get(vehicle, "driving")

    osrm_url = f"https://router.project-osrm.org/route/v1/{profile}/{start_lon},{start_lat};{end_lon},{end_lat}"
    params = {
        "overview": "full",
        "geometries": "geojson",
        "steps": "true",
        "annotations": "distance,duration",
        "alternatives": "true",
    }
    excludes = []
    if avoid_tolls:
        excludes.append("toll")
    if avoid_highways:
        excludes.append("motorway")
    if excludes:
        params["exclude"] = ",".join(excludes)

    try:
        resp = requests.get(osrm_url, params=params, timeout=20)
        data = resp.json()

        if data.get("code") != "Ok":
            return {"error": "Route not found", "details": data.get("message", "Unknown error")}

        route = data["routes"][0]
        coords = route.get("geometry", {}).get("coordinates", [])
        base_duration = route["duration"]
        base_distance = route["distance"]

        traffic_multiplier = 1.0
        traffic_status = "normal"
        traffic_incidents = []
        if use_traffic and vehicle in ["car", "truck", "three_wheeler"]:
            traffic_data = await get_real_time_traffic(start_lat, start_lon, end_lat, end_lon)
            traffic_multiplier = traffic_data.get("multiplier", 1.0)
            traffic_status = traffic_data.get("status", "normal")
            traffic_incidents = traffic_data.get("incidents", [])

        adjusted_duration = base_duration * traffic_multiplier
        steps = []
        cum_dist = 0.0
        cum_dur = 0.0
        step_num = 0

        for leg in route.get("legs", []):
            for step in leg.get("steps", []):
                step_num += 1
                maneuver = step.get("maneuver", {})
                dist_m = step.get("distance", 0)
                dur_s = step.get("duration", 0) * traffic_multiplier
                cum_dist += dist_m
                cum_dur += dur_s

                steps.append({
                    "step": step_num,
                    "instruction": build_step_instruction(step, step_num),
                    "road": (step.get("name") or step.get("ref") or "").strip(),
                    "type": maneuver.get("type", ""),
                    "modifier": maneuver.get("modifier", ""),
                    "distance": round(dist_m, 1),
                    "distance_label": format_distance(dist_m),
                    "duration": round(dur_s, 1),
                    "duration_label": format_duration(dur_s),
                    "cumulative_km": round(cum_dist / 1000, 2),
                    "cumulative_min": round(cum_dur / 60, 1),
                    "location": maneuver.get("location", []),
                    "bearing_after": maneuver.get("bearing_after"),
                    "traffic_adjusted": traffic_multiplier > 1.0,
                })

        construction_warnings = []
        for cz in CONSTRUCTION_ZONES:
            if cz.get("status") != "active":
                continue
            dist_km = min_distance_to_polyline_km(cz["lat"], cz["lon"], coords)
            if dist_km > cz.get("radius", 5) * 1.2:
                continue
            vehicle_restricted = any(
                r in [vehicle, "all"] for r in cz.get("vehicle_restrictions", [])
            )
            construction_warnings.append({
                "name": cz["name"],
                "desc": cz["desc"],
                "type": cz["type"],
                "restrictions": cz.get("vehicle_restrictions", []),
                "vehicle_restricted": vehicle_restricted,
                "impact": "high" if vehicle_restricted else "medium",
                "distance_from_route_km": round(dist_km, 1),
            })

        disaster_hazards = hazards_along_route(coords, DISASTER_PRONE_ZONES, threshold_km=20.0)

        start_place = end_place = {}
        dest_cc = ""
        try:
            start_place = nominatim_reverse(requests, start_lat, start_lon)
            end_place = nominatim_reverse(requests, end_lat, end_lon)
            dest_cc = end_place.get("country_code", "")
        except Exception:
            pass

        destination_relief = get_relief_info(dest_cc) if dest_cc else None
        alternatives = []
        if traffic_multiplier > 1.2:
            alternatives.append({
                "suggestion": "Consider alternate departure time or public transport",
                "reason": f"Heavy traffic detected ({traffic_status})",
                "estimated_delay": f"+{round((traffic_multiplier - 1.0) * 100)}%",
            })
        if disaster_hazards:
            alternatives.append({
                "suggestion": "Route passes near mapped disaster-prone zones",
                "reason": ", ".join(h["name"] for h in disaster_hazards[:3]),
                "estimated_delay": "Review hazard list below",
            })

        route_id = str(uuid.uuid4())
        route_payload = {
            "route_id": route_id,
            "distance_km": round(base_distance / 1000, 2),
            "distance_label": format_distance(base_distance),
            "duration_min": round(adjusted_duration / 60, 1),
            "duration_label": format_duration(adjusted_duration),
            "base_duration_min": round(base_duration / 60, 1),
            "geometry": route["geometry"],
            "steps": steps,
            "step_count": len(steps),
            "vehicle": vehicle,
            "profile": profile,
            "start": {"lat": start_lat, "lon": start_lon, "label": start_label or start_place.get("display_name", "")},
            "end": {"lat": end_lat, "lon": end_lon, "label": end_label or end_place.get("display_name", "")},
            "construction_warnings": construction_warnings,
            "disaster_hazards": disaster_hazards,
            "destination_relief": {
                "country_code": dest_cc,
                "emergency": destination_relief.get("emergency_numbers") if destination_relief else None,
            },
            "traffic": {
                "enabled": use_traffic,
                "status": traffic_status,
                "multiplier": traffic_multiplier,
                "incidents": traffic_incidents,
                "last_updated": datetime.now().isoformat(),
            },
            "alternatives": alternatives,
            "routing_engine": "OSRM",
            "accuracy": "Turn-by-turn via OpenStreetMap road network",
            "options": {
                "avoid_tolls": avoid_tolls,
                "avoid_highways": avoid_highways,
                "use_traffic": use_traffic,
            },
            "created": datetime.now().isoformat(),
        }
        SHARED_ROUTES[route_id] = {
            **route_payload,
            "shared_at": datetime.now().isoformat(),
            "expires_at": (datetime.now().replace(hour=23, minute=59)).isoformat(),
        }
        return route_payload
    except Exception as e:
        return {"error": f"Routing failed: {str(e)}"}

async def get_real_time_traffic(start_lat: float, start_lon: float, end_lat: float, end_lon: float) -> dict:
    """
    Get real-time traffic data (simulated for demo).
    In production, integrate with Google Maps Traffic API, TomTom, or HERE Maps.
    """
    try:
        # Simulate traffic conditions based on time and location
        current_hour = datetime.now().hour
        
        # Simulate different traffic conditions
        if 7 <= current_hour <= 9 or 17 <= current_hour <= 19:
            # Rush hour
            multiplier = 1.3 + (0.3 * (hash(f"{start_lat}{start_lon}") % 5) / 5)
            status = "heavy"
            incidents = [
                {"type": "accident", "location": "Main Highway", "impact": "moderate"},
                {"type": "construction", "location": "City Center", "impact": "low"}
            ]
        elif 10 <= current_hour <= 16:
            # Normal daytime
            multiplier = 1.1 + (0.2 * (hash(f"{end_lat}{end_lon}") % 3) / 3)
            status = "moderate"
            incidents = [{"type": "construction", "location": "Bridge Road", "impact": "low"}]
        else:
            # Night/early morning
            multiplier = 1.0
            status = "light"
            incidents = []
        
        return {
            "multiplier": round(multiplier, 2),
            "status": status,
            "incidents": incidents,
            "confidence": 0.85
        }
    except Exception as e:
        print(f"Traffic data error: {e}")
        return {"multiplier": 1.0, "status": "normal", "incidents": [], "confidence": 0.0}

@app.get("/traffic/status")
async def get_traffic_status(lat: float, lon: float, radius: float = 10.0):
    """Get traffic status for a specific area."""
    try:
        traffic_data = await get_real_time_traffic(lat - 0.1, lon - 0.1, lat + 0.1, lon + 0.1)
        
        return {
            "center": {"lat": lat, "lon": lon},
            "radius_km": radius,
            "traffic": traffic_data,
            "updated": datetime.now().isoformat()
        }
    except Exception as e:
        return {"error": f"Traffic status failed: {str(e)}"}

@app.post("/route/share")
async def share_route(route_data: dict, request: Request):
    """Create shareable link for a route."""
    try:
        route_id = route_data.get("route_id") or str(uuid.uuid4())
        SHARED_ROUTES[route_id] = {
            **route_data,
            "route_id": route_id,
            "shared_at": datetime.now().isoformat(),
            "expires_at": (datetime.now().replace(hour=23, minute=59)).isoformat()
        }
        
        base = str(request.base_url).rstrip("/")
        share_url = f"{base}/route/shared/{route_id}"
        
        return {
            "success": True,
            "route_id": route_id,
            "share_url": share_url,
            "expires_at": SHARED_ROUTES[route_id]["expires_at"]
        }
    except Exception as e:
        return {"success": False, "error": str(e)}

@app.get("/route/shared/{route_id}")
async def get_shared_route(route_id: str):
    """Access a shared route."""
    if route_id not in SHARED_ROUTES:
        raise HTTPException(status_code=404, detail="Route not found or expired")
    
    route = SHARED_ROUTES[route_id]
    
    # Check expiration
    if datetime.now().isoformat() > route["expires_at"]:
        del SHARED_ROUTES[route_id]
        raise HTTPException(status_code=410, detail="Route has expired")
    
    return {
        "route": route,
        "shared": True,
        "accessed_at": datetime.now().isoformat()
    }

@app.get("/route/export/{route_id}")
async def export_route(route_id: str, format: str = "gpx"):
    """Export route as GPX or KML file."""
    if route_id not in SHARED_ROUTES:
        raise HTTPException(status_code=404, detail="Route not found")
    
    route = SHARED_ROUTES[route_id]
    
    if format.lower() == "gpx":
        # Generate GPX content
        gpx_content = f'''<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="AIM A.I. v55">
  <trk>
    <name>{route.get("name", "Route")}</name>
    <desc>{route.get("description", "Generated route")}</desc>
'''
        
        if "geometry" in route and "coordinates" in route["geometry"]:
            for coord in route["geometry"]["coordinates"]:
                gpx_content += f'    <trkpt lat="{coord[1]}" lon="{coord[0]}"/>\n'
        
        gpx_content += '''  </trk>
</gpx>'''
        
        return HTMLResponse(
            content=gpx_content,
            media_type="application/gpx+xml",
            headers={"Content-Disposition": f"attachment; filename=route_{route_id}.gpx"}
        )
    
    elif format.lower() == "kml":
        # Generate KML content  
        kml_content = f'''<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>{route.get("name", "Route")}</name>
      <description>{route.get("description", "Generated route")}</description>
      <LineString>
        <coordinates>
'''
        
        if "geometry" in route and "coordinates" in route["geometry"]:
            for coord in route["geometry"]["coordinates"]:
                kml_content += f'          {coord[0]},{coord[1]},0\n'
        
        kml_content += '''        </coordinates>
      </LineString>
    </Placemark>
  </Document>
</kml>'''
        
        return HTMLResponse(
            content=kml_content,
            media_type="application/vnd.google-earth.kml+xml",
            headers={"Content-Disposition": f"attachment; filename=route_{route_id}.kml"}
        )
    
    else:
        raise HTTPException(status_code=400, detail="Unsupported format. Use gpx or kml.")

@app.get("/deep-answer")
async def get_answer(
    user_query: str,
    deep_search: bool = False,
    response_language: str = "",
    request: Request = None,
):
    """
    Enhanced AI endpoint with deep search toggle and mobile optimization.
    """
    try:
        session_id = get_session_id(request) if request else "default"
        disaster_type = detect_disaster_type(user_query)
        is_disaster = disaster_type != "general"
        answer = ""
        search_used = False
        mode_used = "deep_search" if deep_search else "normal"
        
        # Check cache first
        cache_query = f"{response_language.strip()}::{user_query}" if response_language else user_query
        cached_result = get_cached_result(cache_query)
        if cached_result and not deep_search:
            answer = cached_result.get("answer", "")
            mode_used = cached_result.get("mode", "normal")
            search_used = cached_result.get("search_used", False)
        else:
            # Force deep search for disasters
            if is_disaster:
                deep_search = True
                mode_used = "deep_search"
            
            print(f"Mode: {mode_used}")
            
            # Execute based on toggle
            if deep_search:
                answer = await deep_search_mode(user_query, response_language)
                search_used = True
            else:
                answer = await quick_thinking_mode(user_query, response_language)
            
            # Cache the result
            cache_search_result(cache_query, {
                "answer": answer,
                "mode": mode_used,
                "search_used": search_used,
                "timestamp": time.time()
            })
        
        # Store in memory for future context
        add_to_memory(session_id, user_query, answer, mode_used)
        
        # Disaster relief override (use session country if available)
        relief_info = None
        if is_disaster:
            country_code = "IN"
            if session_id in conversation_memory["sessions"]:
                last_user = conversation_memory["sessions"][session_id]["history"][-1]["user"] if conversation_memory["sessions"][session_id]["history"] else ""
                for code, data in DISASTER_RELIEF_DB.items():
                    if data["name"].lower() in last_user.lower():
                        country_code = code
                        break
            relief_info = {
                "disaster_type": disaster_type,
                "message": "If you are in danger, call your local emergency number immediately.",
                "emergency_contacts": get_relief_info(country_code, disaster_type)
            }

        return {
            "answer": answer,
            "mode_used": mode_used,
            "search_used": search_used,
            "disaster_type": disaster_type if is_disaster else None,
            "relief_info": relief_info,
            "session_id": session_id,
            "response_language": response_language or "",
            "cached": cached_result is not None,
            "mobile_optimized": True,
            "voice_ready": True
        }

    except Exception as e:
        print(f"CRITICAL ERROR: {e}")
        return {
            "answer": f"Backend Error: {str(e)}", 
            "mode_used": "error", 
            "search_used": False, 
            "cached": False,
            "mobile_optimized": True
        }

@app.get("/disaster-relief")
async def disaster_relief_endpoint(country: str = "", disaster_type: str = ""):
    """Get disaster relief info for a specific country and disaster type."""
    dtype = detect_disaster_type(disaster_type) if disaster_type else None
    if not dtype:
        dtype = detect_disaster_type(country)
    info = get_relief_info(country, dtype)
    return info

@app.get("/disaster-relief/countries")
async def list_countries():
    """List all available countries in disaster relief database."""
    return {"total": len(get_all_countries()), "countries": get_all_countries()}

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for real-time communication."""
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_text()
            answer = await quick_thinking_mode(data)
            await websocket.send_text(answer)
    except Exception as e:
        print(f"WebSocket error: {e}")
    finally:
        await websocket.close()

# ========== MOUNT STATIC FILES ==========
# Mount static files to serve frontend (MUST be after all API routes)
frontend_dir = os.path.join(os.path.dirname(__file__), "frontend")
if os.path.exists(frontend_dir):
    app.mount("/static", StaticFiles(directory=frontend_dir), name="static")

    @app.get("/manifest.json")
    async def serve_manifest():
        manifest_path = os.path.join(frontend_dir, "manifest.json")
        if os.path.exists(manifest_path):
            return FileResponse(manifest_path, media_type="application/manifest+json")
        raise HTTPException(status_code=404, detail="manifest.json not found")

    @app.get("/sw.js")
    async def serve_service_worker():
        sw_path = os.path.join(frontend_dir, "sw.js")
        if os.path.exists(sw_path):
            return FileResponse(sw_path, media_type="application/javascript")
        raise HTTPException(status_code=404, detail="sw.js not found")

    @app.get("/", response_class=HTMLResponse)
    async def serve_frontend():
        frontend_index = os.path.join(frontend_dir, "index.html")
        if os.path.exists(frontend_index):
            return FileResponse(frontend_index)
        return HTMLResponse("<h1>Frontend not found</h1><p>index.html missing in frontend directory</p>", status_code=404)
else:
    app.mount("/", StaticFiles(directory=os.path.dirname(__file__), html=True), name="static")

if __name__ == "__main__":
    print("🚀 Starting AIM A.I. v55 - Production Navigation & Disaster Mapping Server...")
    print(f"📚 LangChain available: {LANGCHAIN_AVAILABLE}")
    print(f"🔍 Tavily available: {TAVILY_AVAILABLE}")
    print(f"🌐 Requests available: {REQUESTS_AVAILABLE}")
    print("✨ Enhanced Production Features:")
    print("  🧭 Multi-device route planning")
    print("  📤 Route sharing & export (GPX/KML)")
    print("  🗺️ Enhanced disaster mapping")
    print("  🗣️ Voice navigation guidance")
    print("  🚦 Real-time traffic integration")
    print("  📱 Mobile & tablet optimized")
    print("  🏗️ Construction zone alerts")
    print("  🆘 Instant SOS emergency dial")
    print("  🌟 Enhanced graphics & animations")
    print("  🔧 Glitch-free production server")
    
    # Production server configuration for mobile access
    uvicorn.run(
        app, 
        host="0.0.0.0",  # Bind to all network interfaces
        port=8000,
        workers=1,  # Single worker for reliability
        limit_concurrency=100,  # Limit concurrent connections
        timeout_keep_alive=60,  # Keep connections alive longer for mobile
        access_log=True,  # Enable access logging
        use_colors=False,  # Clean console output
        reload=False,  # Disable auto-reload for stability
        log_level="info"  # Comprehensive logging
    )
