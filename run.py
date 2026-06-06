#!/usr/bin/env python3
"""Launch the AIM A.I. disaster relief & navigation web app."""

import os
import sys

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

def main():
    port = int(os.getenv("PORT", "8000"))
    host = os.getenv("HOST", "0.0.0.0")

    print("=" * 50)
    print("  AIM A.I. — Disaster Relief & Navigation App")
    print("=" * 50)
    print(f"  Open in browser: http://127.0.0.1:{port}")
    print("  Press Ctrl+C to stop")
    print("=" * 50)

    try:
        import uvicorn
        from agentic_reasoning_engine import app
    except ImportError as e:
        print(f"Missing dependency: {e}")
        print("Run: pip install -r requirements.txt")
        sys.exit(1)

    uvicorn.run(app, host=host, port=port, log_level="info")


if __name__ == "__main__":
    main()
