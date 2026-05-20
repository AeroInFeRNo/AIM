#!/usr/bin/env python3
"""
Debug LLM initialization step by step
"""

import os
import sys

# Set API keys from environment variables
os.environ['GROQ_API_KEY'] = os.environ.get('GROQ_API_KEY', '')
os.environ['GEMINI_API_KEY'] = os.environ.get('GEMINI_API_KEY', '')

print("=== LLM DEBUG START ===")
print(f"GROQ_API_KEY set: {bool(os.environ.get('GROQ_API_KEY'))}")
print(f"GEMINI_API_KEY set: {bool(os.environ.get('GEMINI_API_KEY'))}")

# Check LangChain
try:
    import langchain
    print(f"LangChain version: {langchain.__version__}")
    LANGCHAIN_AVAILABLE = True
except ImportError as e:
    print(f"LangChain import failed: {e}")
    LANGCHAIN_AVAILABLE = False

# Check langchain_openai
try:
    from langchain_openai import ChatOpenAI
    print("ChatOpenAI import successful")
except ImportError as e:
    print(f"ChatOpenAI import failed: {e}")
    sys.exit(1)

# Initialize LLM variables
llm = None
llm_provider = "none"

# Try Groq
if LANGCHAIN_AVAILABLE and os.environ.get('GROQ_API_KEY'):
    try:
        print("Attempting Groq initialization...")
        llm = ChatOpenAI(
            model="llama-3.1-70b-versatile",
            openai_api_base="https://api.groq.com/openai/v1",
            openai_api_key=os.environ.get('GROQ_API_KEY'),
            temperature=0.7,
            max_tokens=4000
        )
        llm_provider = "Groq (LLaMA+Gemma)"
        print("Groq LLM initialized successfully")
        
        # Test the LLM
        result = llm.invoke("What is the capital of France?")
        print(f"Groq test result: {result}")
        
    except Exception as e:
        print(f"Groq init error: {e}")

print(f"Final LLM Provider: {llm_provider}")
print(f"Final LLM Object: {llm}")
print("=== LLM DEBUG END ===")
