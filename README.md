# 🧠 AI Architecture Generator

An AI-powered, full-stack application that dynamically analyzes GitHub repositories and generates highly interactive, explorable system architecture diagrams. 

Instead of reading through hundreds of files to understand a new codebase, this tool clones the repository, uses Google's Gemini AI to parse the logic flow, and renders a visually structured map using Mermaid.js with custom zoom and pan controls.

## ✨ Features

- **Automated Repository Cloning:** Securely downloads and extracts file structures from any public GitHub repository.
- **Smart Abstraction Parsing:** Uses Gemini AI to intelligently group UI components and isolate critical data paths (Entry Points 🟢, Logic ⚙️, Databases 💾).
- **Interactive Visualization:** Renders massive architectures cleanly with infinite-canvas panning and precision slider-zoom up to 1500%.
- **Syntax Auto-Correction:** Bulletproof prompting prevents strict visualization parsers (Mermaid.js) from crashing on complex data structures.

## 🛠️ Tech Stack

**Frontend:**
- [Next.js](https://nextjs.org/) (React Framework)
- Tailwind CSS (Styling)
- Mermaid.js (Diagram Rendering engine)
- svg-pan-zoom (Canvas interactivity)

**Backend:**
- [FastAPI](https://fastapi.tiangolo.com/) (High-performance Python web framework)
- Python `git` & `os` modules (File system crawling)
- Google Gemini API (LLM Codebase Analysis)

## 🚀 Getting Started

### 1. Backend Setup (Python/FastAPI)
Navigate to the backend directory, install the dependencies, and start the server:
```bash
cd backend
python -m venv venv
source venv/Scripts/activate  # On Windows
pip install fastapi uvicorn google-generativeai gitpython pydantic
uvicorn main:app --reload