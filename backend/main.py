import os
import shutil
import stat
import subprocess
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from urllib.parse import urlparse

# NEW: Import the AI tools and Vault key
from dotenv import load_dotenv
from google import genai

load_dotenv()
# The new client is smart enough to automatically find the GEMINI_API_KEY in your .env file!
client = genai.Client()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class RepoRequest(BaseModel):
    url: str

def remove_readonly(func, path, excinfo):
    os.chmod(path, stat.S_IWRITE)
    func(path)

def parse_codebase(target_dir: str):
    IGNORED_FOLDERS = {'.git', 'venv', 'node_modules', '__pycache__', '.next'}
    VALID_EXTENSIONS = {'.py', '.js', '.jsx', '.ts', '.tsx', '.md', '.html', '.css'}
    analyzed_data = {}
    
    for root, dirs, files in os.walk(target_dir):
        dirs[:] = [d for d in dirs if d not in IGNORED_FOLDERS]
        for file in files:
            file_path = os.path.join(root, file)
            filename, extension = os.path.splitext(file)
            
            if extension in VALID_EXTENSIONS:
                relative_path = os.path.relpath(file_path, target_dir)
                try:
                    with open(file_path, 'r', encoding='utf-8') as f:
                        analyzed_data[relative_path] = f.read()
                except Exception as e:
                    print(f"Skipping {relative_path}: {e}")
                
    return analyzed_data

def clone_github_repo(repo_url: str) -> str:
    parsed_url = urlparse(repo_url)
    path_parts = parsed_url.path.strip('/').split('/')
    if len(path_parts) < 2:
        raise ValueError("Invalid URL.")
    repo_name = path_parts[-1]
    if repo_name.endswith('.git'): repo_name = repo_name[:-4] 
        
    base_dir = "downloaded_repos"
    os.makedirs(base_dir, exist_ok=True)
    clone_dir = os.path.join(base_dir, repo_name)
    
    if os.path.exists(clone_dir):
        shutil.rmtree(clone_dir, onerror=remove_readonly)
        
    try:
        subprocess.run(["git", "clone", repo_url, clone_dir], capture_output=True, text=True, check=True)
        return clone_dir
    except subprocess.CalledProcessError as e:
        raise Exception(f"Git clone failed: {e.stderr}")

@app.post("/analyze")
async def analyze_repo(request: RepoRequest):
    print(f"--> NEW JOB: {request.url}")
    try:
        # 1. Download
        saved_folder_path = clone_github_repo(request.url)
        
        # 2. Extract
        analyzed_data = parse_codebase(saved_folder_path)
        combined_prompt_context = ""
        for filepath, code in analyzed_data.items():
            combined_prompt_context += f"\n\n--- FILE: {filepath} ---\n{code}"
            
        # 3. THE AI BRAIN: Ask Gemini to draw the architecture
        print("--> Sending data to Gemini AI...")
        
       # The High-Level System Architect Prompt
        ai_prompt = f"""
        You are an Expert Software Architect. Analyze the following codebase and generate a HIGH-LEVEL system architecture diagram using Mermaid.js syntax.
        Start your response exactly with 'graph LR;' and only provide the valid Mermaid code. Do not use markdown blocks.
        
        CRITICAL ABSTRACTION RULES (PREVENTING SPIDERWEBS):
        1. DO NOT map every single file. You MUST abstract and group low-level files to keep the diagram readable.
        2. Combine all basic UI components (buttons, inputs, cards) into a single, high-level node representing the UI Library.
           Example: ui_lib["🧩 UI Component Library"]
        3. Ignore basic configuration files (tailwind.config, .eslintrc, package.json) unless they dictate core data infrastructure.
        4. Focus strictly on the major Data Flow: Entry Points (🟢) -> Pages/Routes -> Core Logic/APIs (⚙️) -> Databases/External Services (💾).
        5. HARD LIMIT: Try to keep the diagram under 35 highly critical nodes. Force abstraction if the codebase is larger.
        
        CRITICAL SYNTAX RULES:
        1. Every single node MUST use a simple alphanumeric identifier followed by its display text enclosed in DOUBLE QUOTES inside SQUARE BRACKETS.
           Example FORMAT: node1["🟢 app/page.tsx"]
        2. Emojis MUST be inside the double quotes. NEVER put emojis floating outside or in subgraph titles.
        3. NEVER use parentheses (), curly braces {{}}, or any other shape modifiers. ONLY use square brackets [].
        4. NEVER add text labels to the connection arrows. 
        5. NEVER use Mermaid comments (%%).
        
        CODEBASE TO ANALYZE:
        {combined_prompt_context}
        """
        
        # We use Gemini 1.5 Flash because it is insanely fast and has a huge memory window
        response = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=ai_prompt
        )
        
        # Clean up the AI's response to ensure it's just raw code
        mermaid_code = response.text.strip().replace("```mermaid", "").replace("```", "")
        
        print("--> AI successfully generated the diagram!")
        
        return {
            "status": "success", 
            "message": "AI successfully generated the system architecture!",
            "files": list(analyzed_data.keys()),
            "diagram": mermaid_code # Send the AI's diagram text back to Next.js!
        }
    except Exception as e:
        print(f"CRASH: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/")
async def welcome_message():
    return {"message": "Hello Sayon! The bridge is connected!"}