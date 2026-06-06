"""AIM A.I. Disaster Relief System - Emergency contacts for every country."""

DISASTER_RELIEF_DB = {
    "IN": {"name": "India", "flag": "IN", "emergency": {"police": "100", "fire": "101", "ambulance": "108", "unified": "112"},
     "disasters": {"flood": ("1440", "NDMA"), "earthquake": ("011-24363277", "NDMA"), "cyclone": ("1800-180-1101", "IMD"),
       "tsunami": ("044-24740050", "INCOIS"), "epidemic": ("1075", "MoHFW"), "terror": ("112", "NIA")},
     "special": {"child": "1098", "women": "1091", "senior": "14567", "mental": "9152987821"},
     "agencies": [{"n": "NDMA", "p": "011-24363277", "u": "ndma.gov.in"}, {"n": "NDRF", "p": "011-24363260", "u": "ndrf.gov.in"}, {"n": "Red Cross", "p": "011-23716441", "u": "indianredcross.org"}]},
    "US": {"name": "United States", "flag": "US", "emergency": {"police": "911", "fire": "911", "ambulance": "911", "unified": "911"},
     "disasters": {"flood": ("1-800-621-3362", "FEMA"), "earthquake": ("1-800-621-3362", "FEMA"), "hurricane": ("1-800-621-3362", "FEMA"),
       "tornado": ("1-800-621-3362", "FEMA"), "wildfire": ("1-800-621-3362", "FEMA"), "epidemic": ("1-800-232-4636", "CDC"), "terror": ("1-866-784-0009", "DHS")},
     "special": {"poison": "1-800-222-1222", "suicide": "988", "mental": "1-800-662-4357"},
     "agencies": [{"n": "FEMA", "p": "1-800-621-3362", "u": "fema.gov"}, {"n": "Red Cross", "p": "1-800-733-2767", "u": "redcross.org"}, {"n": "CDC", "p": "1-800-232-4636", "u": "cdc.gov"}]},
    "GB": {"name": "United Kingdom", "flag": "GB", "emergency": {"police": "999", "fire": "999", "ambulance": "999", "unified": "999", "non_emergency": "101"},
     "disasters": {"flood": ("0345-988-1188", "Environment Agency"), "storm": ("0800-404-0505", "Met Office"), "epidemic": ("111", "NHS"), "terror": ("999", "Anti-Terrorism")},
     "special": {"mental": "116-123", "gas": "0800-111-999"},
     "agencies": [{"n": "Red Cross", "p": "0344-871-1111", "u": "redcross.org.uk"}]},
    "AU": {"name": "Australia", "flag": "AU", "emergency": {"police": "000", "fire": "000", "ambulance": "000", "unified": "000", "non_emergency": "131-444"},
     "disasters": {"flood": ("132-500", "SES"), "bushfire": ("000", "RFS"), "cyclone": ("132-500", "SES"), "epidemic": ("1800-020-080", "Healthdirect")},
     "special": {"mental": "131-114", "poison": "131-126"},
     "agencies": [{"n": "SES", "p": "132-500", "u": "ses.nsw.gov.au"}, {"n": "Red Cross", "p": "1800-733-276", "u": "redcross.org.au"}]},
    "CA": {"name": "Canada", "flag": "CA", "emergency": {"police": "911", "fire": "911", "ambulance": "911", "unified": "911"},
     "disasters": {"flood": ("1-888-821-4988", "ECCC"), "earthquake": ("1-888-821-4988", "ECCC"), "wildfire": ("1-888-821-4988", "ECCC"), "epidemic": ("1-833-784-4397", "PHAC")},
     "special": {"mental": "1-833-456-4566", "poison": "1-800-567-8911"},
     "agencies": [{"n": "Red Cross", "p": "1-800-418-1111", "u": "redcross.ca"}]},
    "JP": {"name": "Japan", "flag": "JP", "emergency": {"police": "110", "fire": "119", "ambulance": "119", "unified": "110"},
     "disasters": {"earthquake": ("03-3503-8111", "JMA"), "tsunami": ("03-3503-8111", "JMA"), "typhoon": ("03-3503-8111", "JMA"), "nuclear": ("03-3503-8111", "NRA")},
     "special": {"epidemic": "0120-565-656"},
     "agencies": [{"n": "JMA", "p": "03-3503-8111", "u": "jma.go.jp"}, {"n": "Red Cross", "p": "03-3437-7111", "u": "jrc.or.jp"}]},
    "CN": {"name": "China", "flag": "CN", "emergency": {"police": "110", "fire": "119", "ambulance": "120", "unified": "110"},
     "disasters": {"earthquake": ("010-59959999", "CEA"), "flood": ("12379", "CMA"), "typhoon": ("12379", "CMA"), "epidemic": ("12320", "NHC")},
     "agencies": [{"n": "CMA", "p": "12379", "u": "cma.gov.cn"}, {"n": "Red Cross", "p": "010-65139999", "u": "redcross.org.cn"}]},
    "BR": {"name": "Brazil", "flag": "BR", "emergency": {"police": "190", "fire": "193", "ambulance": "192", "unified": "192"},
     "disasters": {"flood": ("199", "Civil Defense"), "landslide": ("199", "Civil Defense"), "epidemic": ("136", "SUS")},
     "special": {"mental": "188"},
     "agencies": [{"n": "Red Cross", "p": "0800-770-5335", "u": "cvb.org.br"}]},
    "RU": {"name": "Russia", "flag": "RU", "emergency": {"police": "102", "fire": "101", "ambulance": "103", "unified": "112"},
     "disasters": {"earthquake": ("112", "EMERCOM"), "flood": ("112", "EMERCOM"), "nuclear": ("112", "EMERCOM"), "epidemic": ("8-800-2000-112", "Rospotrebnadzor")},
     "agencies": [{"n": "EMERCOM", "p": "112", "u": "mchs.gov.ru"}]},
    "DE": {"name": "Germany", "flag": "DE", "emergency": {"police": "110", "fire": "112", "ambulance": "112", "unified": "112"},
     "disasters": {"flood": ("0800-688-688-0", "THW"), "earthquake": ("112", "THW"), "epidemic": ("116-117", "KBV"), "nuclear": ("0800-688-688-0", "BBK")},
     "special": {"mental": "0800-111-0111"},
     "agencies": [{"n": "THW", "p": "0800-688-688-0", "u": "thw.de"}, {"n": "Red Cross", "p": "030-400-410", "u": "drk.de"}]},
    "FR": {"name": "France", "flag": "FR", "emergency": {"police": "17", "fire": "18", "ambulance": "15", "unified": "112"},
     "disasters": {"flood": ("115", "ORSEC"), "earthquake": ("112", "ORSEC"), "epidemic": ("15", "SAMU"), "nuclear": ("112", "ASN")},
     "special": {"mental": "3114"},
     "agencies": [{"n": "Red Cross", "p": "01-44-43-11-00", "u": "croix-rouge.fr"}]},
    "PK": {"name": "Pakistan", "flag": "PK", "emergency": {"police": "15", "fire": "16", "ambulance": "115", "unified": "1122"},
     "disasters": {"flood": ("111-157-157", "NDMA"), "earthquake": ("111-157-157", "NDMA"), "epidemic": ("1166", "Ministry of Health")},
     "agencies": [{"n": "NDMA", "p": "111-157-157", "u": "ndma.gov.pk"}, {"n": "Red Cross", "p": "051-925-0304", "u": "prcs.org.pk"}]},
    "BD": {"name": "Bangladesh", "flag": "BD", "emergency": {"police": "999", "fire": "999", "ambulance": "999", "unified": "999"},
     "disasters": {"flood": ("0255-663-6363", "DDM"), "cyclone": ("0255-663-6363", "DDM"), "epidemic": ("16263", "DGHS")},
     "agencies": [{"n": "Red Cross", "p": "02-955-8233", "u": "bdrcs.org"}]},
    "NP": {"name": "Nepal", "flag": "NP", "emergency": {"police": "100", "fire": "101", "ambulance": "102", "unified": "100"},
     "disasters": {"earthquake": ("1155", "NEOC"), "flood": ("1155", "NEOC"), "landslide": ("1155", "NEOC")},
     "agencies": [{"n": "Red Cross", "p": "01-427-0651", "u": "nrcs.org"}]},
    "LK": {"name": "Sri Lanka", "flag": "LK", "emergency": {"police": "119", "fire": "110", "ambulance": "110", "unified": "119"},
     "disasters": {"flood": ("011-307-1073", "DMC"), "tsunami": ("011-307-1073", "DMC"), "landslide": ("011-258-8491", "NBRO")},
     "agencies": [{"n": "Red Cross", "p": "011-269-3555", "u": "redcross.lk"}]},
    "NG": {"name": "Nigeria", "flag": "NG", "emergency": {"police": "112", "fire": "112", "ambulance": "112", "unified": "112"},
     "disasters": {"flood": ("0807-011-2211", "NEMA"), "epidemic": ("0800-970-000-10", "NCDC"), "terror": ("0803-302-4664", "NPF")},
     "agencies": [{"n": "NEMA", "p": "0807-011-2211", "u": "nema.gov.ng"}]},
    "ZA": {"name": "South Africa", "flag": "ZA", "emergency": {"police": "10111", "fire": "10177", "ambulance": "10177", "unified": "112"},
     "disasters": {"flood": ("0800-333-771", "NDMC"), "drought": ("0800-333-771", "NDMC"), "epidemic": ("0800-029-999", "NICD")},
     "special": {"mental": "0800-567-567"},
     "agencies": [{"n": "Red Cross", "p": "021-797-5364", "u": "redcross.org.za"}]},
    "MX": {"name": "Mexico", "flag": "MX", "emergency": {"police": "911", "fire": "911", "ambulance": "911", "unified": "911"},
     "disasters": {"earthquake": ("911", "CENAPRED"), "hurricane": ("911", "CENAPRED"), "flood": ("911", "CENAPRED"), "epidemic": ("800-888-6640", "SSA")},
     "agencies": [{"n": "Red Cross", "p": "800-719-2105", "u": "cruzrojamexicana.org.mx"}]},
    "KR": {"name": "South Korea", "flag": "KR", "emergency": {"police": "112", "fire": "119", "ambulance": "119", "unified": "112"},
     "disasters": {"earthquake": ("02-3210-0404", "KMA"), "flood": ("02-3210-0404", "KMA"), "typhoon": ("02-3210-0404", "KMA"), "epidemic": ("1339", "KDCA")},
     "agencies": [{"n": "Red Cross", "p": "02-3705-3114", "u": "redcross.or.kr"}]},
    "IT": {"name": "Italy", "flag": "IT", "emergency": {"police": "113", "fire": "115", "ambulance": "118", "unified": "112"},
     "disasters": {"earthquake": ("112", "Protezione Civile"), "flood": ("112", "Protezione Civile"), "volcano": ("112", "Protezione Civile"), "epidemic": ("1500", "Ministry of Health")},
     "agencies": [{"n": "Red Cross", "p": "06-84391", "u": "cri.it"}]},
    "ES": {"name": "Spain", "flag": "ES", "emergency": {"police": "091", "fire": "080", "ambulance": "061", "unified": "112"},
     "disasters": {"flood": ("112", "Proteccion Civil"), "earthquake": ("112", "Proteccion Civil"), "wildfire": ("112", "Proteccion Civil"), "epidemic": ("900-111-061", "Ministry of Health")},
     "agencies": [{"n": "Red Cross", "p": "91-336-7700", "u": "cruzroja.es"}]},
    "SA": {"name": "Saudi Arabia", "flag": "SA", "emergency": {"police": "999", "fire": "998", "ambulance": "997", "unified": "911"},
     "disasters": {"flood": ("911", "Civil Defense"), "sandstorm": ("911", "Civil Defense"), "epidemic": ("937", "MOH")},
     "agencies": [{"n": "Red Cross", "p": "011-458-0000", "u": "saudiredcrescent.com"}]},
    "AE": {"name": "UAE", "flag": "AE", "emergency": {"police": "999", "fire": "997", "ambulance": "998", "unified": "999"},
     "disasters": {"flood": ("997", "Civil Defense"), "sandstorm": ("997", "Civil Defense"), "epidemic": ("800-358", "MOH")},
     "agencies": [{"n": "Red Crescent", "p": "800-63323", "u": "rcuae.ae"}]},
    "EG": {"name": "Egypt", "flag": "EG", "emergency": {"police": "122", "fire": "180", "ambulance": "123", "unified": "122"},
     "disasters": {"flood": ("19662", "Civil Protection"), "earthquake": ("19662", "Civil Protection"), "epidemic": ("105", "MOH")},
     "agencies": [{"n": "Red Crescent", "p": "02-2741-2512", "u": "ercs.org.eg"}]},
    "KE": {"name": "Kenya", "flag": "KE", "emergency": {"police": "999", "fire": "999", "ambulance": "999", "unified": "999"},
     "disasters": {"flood": ("020-266-8039", "NDOC"), "drought": ("020-266-8039", "NDOC"), "epidemic": ("0800-721-636", "MOH")},
     "agencies": [{"n": "Red Cross", "p": "020-271-5320", "u": "redcross.or.ke"}]},
    "ID": {"name": "Indonesia", "flag": "ID", "emergency": {"police": "110", "fire": "113", "ambulance": "118", "unified": "112"},
     "disasters": {"earthquake": ("112", "BNPB"), "tsunami": ("112", "BNPB"), "volcano": ("112", "BNPB"), "flood": ("112", "BNPB")},
     "agencies": [{"n": "BNPB", "p": "112", "u": "bnpb.go.id"}, {"n": "Red Cross", "p": "021-799-2325", "u": "pmi.or.id"}]},
    "PH": {"name": "Philippines", "flag": "PH", "emergency": {"police": "117", "fire": "160", "ambulance": "161", "unified": "911"},
     "disasters": {"typhoon": ("911", "NDRRMC"), "earthquake": ("911", "NDRRMC"), "flood": ("911", "NDRRMC"), "volcano": ("911", "PHIVOLCS")},
     "agencies": [{"n": "Red Cross", "p": "02-527-0000", "u": "redcross.org.ph"}]},
    "TH": {"name": "Thailand", "flag": "TH", "emergency": {"police": "191", "fire": "199", "ambulance": "1669", "unified": "1669"},
     "disasters": {"flood": ("1784", "DDPM"), "earthquake": ("1784", "DDPM"), "tsunami": ("1784", "DDPM")},
     "agencies": [{"n": "Red Cross", "p": "02-251-7191", "u": "redcross.or.th"}]},
    "TR": {"name": "Turkey", "flag": "TR", "emergency": {"police": "155", "fire": "110", "ambulance": "112", "unified": "112"},
     "disasters": {"earthquake": ("112", "AFAD"), "flood": ("112", "AFAD"), "epidemic": ("184", "MOH")},
     "agencies": [{"n": "AFAD", "p": "112", "u": "afad.gov.tr"}, {"n": "Red Crescent", "p": "0312-310-1111", "u": "kizilay.org.tr"}]},
    "IL": {"name": "Israel", "flag": "IL", "emergency": {"police": "100", "fire": "102", "ambulance": "101", "unified": "100"},
     "disasters": {"earthquake": ("101", "MDA"), "terror": ("100", "Police"), "epidemic": ("5400-0000", "MOH")},
     "agencies": [{"n": "MDA", "p": "101", "u": "mdais.org"}]},
    "IR": {"name": "Iran", "flag": "IR", "emergency": {"police": "110", "fire": "125", "ambulance": "115", "unified": "110"},
     "disasters": {"earthquake": ("125", "Red Crescent"), "flood": ("125", "Red Crescent"), "epidemic": ("1490", "MOH")},
     "agencies": [{"n": "Red Crescent", "p": "021-8863-1111", "u": "rcs.ir"}]},
    "MY": {"name": "Malaysia", "flag": "MY", "emergency": {"police": "999", "fire": "994", "ambulance": "999", "unified": "999"},
     "disasters": {"flood": ("03-2142-6228", "NADMA"), "landslide": ("03-2142-6228", "NADMA"), "epidemic": ("03-8883-4999", "MOH")},
     "agencies": [{"n": "Red Crescent", "p": "03-4257-8122", "u": "redcrescent.org.my"}]},
    "SG": {"name": "Singapore", "flag": "SG", "emergency": {"police": "999", "fire": "995", "ambulance": "995", "unified": "995"},
     "disasters": {"flood": "1800-284-6600", "epidemic": "1800-333-7777"},
     "agencies": [{"n": "Red Cross", "p": "6664-0500", "u": "redcross.sg"}]},
    "AR": {"name": "Argentina", "flag": "AR", "emergency": {"police": "911", "fire": "100", "ambulance": "107", "unified": "911"},
     "disasters": {"flood": "911", "earthquake": "911", "epidemic": "0800-222-1002"},
     "agencies": [{"n": "Red Cross", "p": "011-4382-5555", "u": "cruzroja.org.ar"}]},
    "CO": {"name": "Colombia", "flag": "CO", "emergency": {"police": "123", "fire": "119", "ambulance": "125", "unified": "123"},
     "disasters": {"flood": "123", "earthquake": "123", "volcano": "123", "epidemic": "192"},
     "agencies": [{"n": "Red Cross", "p": "01-800-911-1111", "u": "cruzrojacolombiana.org"}]},
    "CL": {"name": "Chile", "flag": "CL", "emergency": {"police": "133", "fire": "132", "ambulance": "131", "unified": "131"},
     "disasters": {"earthquake": "131", "tsunami": "131", "volcano": "131", "flood": "131"},
     "agencies": [{"n": "Red Cross", "p": "02-2777-1500", "u": "cruzroja.cl"}]},
    "PE": {"name": "Peru", "flag": "PE", "emergency": {"police": "105", "fire": "116", "ambulance": "117", "unified": "105"},
     "disasters": {"earthquake": "115", "flood": "115", "volcano": "115"},
     "agencies": [{"n": "Red Cross", "p": "01-266-0111", "u": "cruzroja.org.pe"}]},
    "VN": {"name": "Vietnam", "flag": "VN", "emergency": {"police": "113", "fire": "114", "ambulance": "115", "unified": "113"},
     "disasters": {"flood": "114", "typhoon": "114", "epidemic": "1900-9095"},
     "agencies": [{"n": "Red Cross", "p": "04-3822-1302", "u": "redcross.org.vn"}]},
    "UA": {"name": "Ukraine", "flag": "UA", "emergency": {"police": "102", "fire": "101", "ambulance": "103", "unified": "112"},
     "disasters": {"flood": "112", "earthquake": "112", "nuclear": "112", "epidemic": "1558"},
     "agencies": [{"n": "Red Cross", "p": "044-235-0035", "u": "redcross.org.ua"}]},
    "PL": {"name": "Poland", "flag": "PL", "emergency": {"police": "997", "fire": "998", "ambulance": "999", "unified": "112"},
     "disasters": {"flood": "112", "earthquake": "112", "epidemic": "112"},
     "agencies": [{"n": "Red Cross", "p": "22-335-70-00", "u": "pck.pl"}]},
    "NL": {"name": "Netherlands", "flag": "NL", "emergency": {"police": "112", "fire": "112", "ambulance": "112", "unified": "112", "non_emergency": "0900-8844"},
     "disasters": {"flood": "112", "epidemic": "0800-1351"},
     "agencies": [{"n": "Red Cross", "p": "070-445-5555", "u": "rodekruis.nl"}]},
    "SE": {"name": "Sweden", "flag": "SE", "emergency": {"police": "112", "fire": "112", "ambulance": "112", "unified": "112", "non_emergency": "114-14"},
     "disasters": {"flood": "112", "storm": "112", "epidemic": "113-13"},
     "agencies": [{"n": "Red Cross", "p": "08-452-42-00", "u": "redcross.se"}]},
    "CH": {"name": "Switzerland", "flag": "CH", "emergency": {"police": "117", "fire": "118", "ambulance": "144", "unified": "112"},
     "disasters": {"flood": "112", "earthquake": "112", "epidemic": "058-463-00-00"},
     "agencies": [{"n": "Red Cross", "p": "031-320-20-20", "u": "redcross.ch"}]},
    "NZ": {"name": "New Zealand", "flag": "NZ", "emergency": {"police": "111", "fire": "111", "ambulance": "111", "unified": "111"},
     "disasters": {"earthquake": "111", "flood": "111", "volcano": "111", "tsunami": "111"},
     "agencies": [{"n": "Red Cross", "p": "0800-733-276", "u": "redcross.org.nz"}]},
}

# ISO country name mapping for geolocation
COUNTRY_NAME_TO_CODE = {v["name"].lower(): k for k, v in DISASTER_RELIEF_DB.items()}

def _normalize_disaster_entry(entry) -> tuple:
    """Normalize disaster helpline entries to (phone, agency) tuples."""
    if isinstance(entry, tuple):
        if len(entry) >= 2:
            return str(entry[0]), str(entry[1])
        if len(entry) == 1:
            return str(entry[0]), "Emergency Services"
    if isinstance(entry, (list, set)):
        parts = list(entry)
        if len(parts) >= 2:
            return str(parts[0]), str(parts[1])
        if len(parts) == 1:
            return str(parts[0]), "Emergency Services"
    if isinstance(entry, dict):
        return str(entry.get("helpline", entry.get("phone", "112"))), str(
            entry.get("agency", entry.get("name", "Emergency Services"))
        )
    if isinstance(entry, str):
        return entry, "Emergency Services"
    return "112", "Emergency Services"


def get_relief_info(country_code: str, disaster_type: str = None) -> dict:
    """Get disaster relief info for a country."""
    if not country_code:
        return {"error": "Country code required", "available": list(DISASTER_RELIEF_DB.keys())}

    code = country_code.upper()
    if code not in DISASTER_RELIEF_DB:
        # Try name lookup
        code = COUNTRY_NAME_TO_CODE.get(country_code.lower())
        if not code:
            return {"error": f"No data for country: {country_code}", "available": list(DISASTER_RELIEF_DB.keys())}
    
    data = DISASTER_RELIEF_DB[code]
    result = {
        "country": data["name"],
        "country_code": code,
        "emergency_numbers": data["emergency"],
        "agencies": data.get("agencies", []),
    }
    
    disasters = data.get("disasters", {})
    dtype_key = disaster_type.lower() if disaster_type else None
    if dtype_key and dtype_key in disasters:
        helpline, agency = _normalize_disaster_entry(disasters[dtype_key])
        result["disaster_specific"] = {
            "type": disaster_type,
            "helpline": helpline,
            "agency": agency
        }
    elif disaster_type:
        result["disaster_specific"] = {"type": disaster_type, "helpline": data["emergency"].get("unified", "112"), "agency": "General Emergency"}
    
    if "special" in data:
        result["special_helplines"] = data["special"]
    
    return result

def get_all_countries() -> list:
    """Get list of all available countries."""
    return [{"code": k, "name": v["name"]} for k, v in DISASTER_RELIEF_DB.items()]

def detect_disaster_type(query: str) -> str:
    """Detect disaster type from user query."""
    q = query.lower()
    mapping = {
        "flood": ["flood", "flooding", "water", "barrage", "toofan", "jal"],
        "earthquake": ["earthquake", "tremor", "seismic", "bhukamp", "zelzala"],
        "cyclone": ["cyclone", "hurricane", "typhoon", "toofan", "storm"],
        "tsunami": ["tsunami", "tidal wave"],
        "volcano": ["volcano", "volcanic", "eruption"],
        "tornado": ["tornado", "twister"],
        "wildfire": ["wildfire", "forest fire", "bushfire", "aag"],
        "landslide": ["landslide", "mudslide", "avalanche"],
        "drought": ["drought", "water shortage", "sukha"],
        "epidemic": ["epidemic", "pandemic", "virus", "disease", "covid", "dengue", "malaria", "plague"],
        "terror": ["terror", "attack", "bomb", "shooting"],
        "nuclear": ["nuclear", "radiation", "meltdown"],
    }
    for dtype, keywords in mapping.items():
        for kw in keywords:
            if kw in q:
                return dtype
    return "general"
