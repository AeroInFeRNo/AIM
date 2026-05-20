#!/usr/bin/env python3
"""
Test LLM initialization directly
"""

import os
from langchain_openai import ChatOpenAI

# Set API keys from environment variables
os.environ['GROQ_API_KEY'] = os.environ.get('GROQ_API_KEY', '')
os.environ['GEMINI_API_KEY'] = os.environ.get('GEMINI_API_KEY', '')

try:
    from langchain_openai import ChatOpenAI
    print("ChatOpenAI import successful")
    
    # Test Groq initialization
    llm = ChatOpenAI(
        model="llama3-70b-8192",
        openai_api_base="https://api.groq.com/openai/v1",
        openai_api_key=os.environ.get('GROQ_API_KEY', ''),
        temperature=0.7,
        max_tokens=100
    )
    
    # Test LLM call
    result = llm.invoke("What is the capital of France?")
    print("Groq LLM test successful:", result)
    
except Exception as e:
    print("LLM test failed:", str(e))
