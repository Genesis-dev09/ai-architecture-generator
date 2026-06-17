"use client";

import { useState, useEffect, useRef } from "react";
import mermaid from "mermaid";
// Notice we removed the top-level svg-pan-zoom import!

export default function Home() {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("Waiting for input...");
  const [fileList, setFileList] = useState<string[]>([]);
  
  // State to hold the AI's diagram code
  const [diagramCode, setDiagramCode] = useState<string>("");
  
  // References for rendering and zooming
  const mermaidRef = useRef<HTMLDivElement>(null);
  const panZoomRef = useRef<any>(null); // Holds the zoom engine instance
  const [zoomPercent, setZoomPercent] = useState<number>(100); // Tracks the slider value

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("Cloning repository and consulting the AI... (This may take 10-15 seconds)");
    setFileList([]);
    setDiagramCode(""); // Clear old diagrams

    try {
      const response = await fetch("http://localhost:8000/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url }),
      });
      
      const data = await response.json();
      
      if (response.ok) {
        setStatus(data.message);
        setFileList(data.files || []);
        // Save the AI's text to our state!
        setDiagramCode(data.diagram || "");
      } else {
        setStatus(`Error: ${data.detail || "Something went wrong"}`);
      }
    } catch (error) {
      setStatus("Error: Could not reach the backend.");
    }
  };

  // Bulletproof Rendering Engine with Dynamic Browser Import
  useEffect(() => {
    if (diagramCode && mermaidRef.current) {
      // 1. Force adjust layout rules before rendering
      const adjustedCode = diagramCode.replace(/^graph\s+TD/i, 'graph LR');

      mermaid.initialize({ 
        theme: 'dark',
        maxTextSize: 90000, 
        flowchart: {
          useMaxWidth: false, 
          htmlLabels: true
        }
      });
      
      // Notice the 'async' added here so we can await the import
      mermaid.render('generated-diagram', adjustedCode)
        .then(async (result) => {
          if (mermaidRef.current) {
             mermaidRef.current.innerHTML = result.svg;
             
             const svgElement = mermaidRef.current.querySelector('svg');
             
             if (svgElement) {
               svgElement.style.width = '100%';
               svgElement.style.height = '650px'; 
               svgElement.style.maxWidth = 'none';
               svgElement.removeAttribute('height');

               // NEW SAFEGARD: Dynamically import the zoom library ONLY inside the browser!
               const svgPanZoom = (await import("svg-pan-zoom")).default;

               // 2. Attach the Pan & Zoom engine and save it to our reference
               const panZoomInstance = svgPanZoom(svgElement, {
                 zoomEnabled: true,
                 controlIconsEnabled: false, 
                 fit: true,
                 center: true,
                 minZoom: 0.1,    // Changed to 10%
                 maxZoom: 15,     // Dropped from 50 down to 15 (1500%)
                 zoomScaleSensitivity: 0.2,
                 onZoom: (newScale: number) => {
                   setZoomPercent(Math.round(newScale * 100));
                 }
               });

               panZoomRef.current = panZoomInstance;

               setTimeout(() => {
                 panZoomInstance.resize();
                 panZoomInstance.fit();
                 panZoomInstance.center();
                 setZoomPercent(Math.round(panZoomInstance.getZoom() * 100));
               }, 100);
             }
          }
        })
        .catch(err => {
           console.error("Mermaid failed to draw:", err);
           setStatus("Error: The AI generated an invalid diagram format.");
        });
    }
  }, [diagramCode]);

  // Handler for when the user drags the slider
  const handleSliderZoom = (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetZoom = parseFloat(e.target.value) / 100;
    setZoomPercent(parseInt(e.target.value));
    
    if (panZoomRef.current) {
      panZoomRef.current.zoom(targetZoom);
    }
  };

  return (
    <main className="flex min-h-screen flex-col items-center p-12 bg-gray-950 text-white">
      <div className="max-w-6xl w-full text-center">
        
        <h1 className="text-4xl font-bold mb-4 text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-purple-500">
          AI Architecture Generator
        </h1>
        <p className="text-gray-400 mb-8">Paste a GitHub repository URL to scan its system architecture.</p>

        <form onSubmit={handleAnalyze} className="flex gap-4 w-full max-w-4xl mx-auto mb-8">
          <input
            type="url"
            placeholder="https://github.com/user/repo"
            className="flex-1 px-4 py-3 rounded-lg bg-gray-900 border border-gray-700 focus:outline-none focus:border-blue-500 text-white font-mono text-sm"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
          <button
            type="submit"
            className="px-6 py-3 rounded-lg bg-blue-600 hover:bg-blue-500 font-semibold transition-colors shrink-0"
          >
            Analyze Code
          </button>
        </form>

        <div className="p-4 bg-gray-900 border border-gray-800 rounded-lg text-left mb-6 max-w-4xl mx-auto">
          <p className="text-xs text-gray-500 font-mono mb-1">Console Status:</p>
          <p className="font-mono text-sm text-green-400">{status}</p>
        </div>

        {/* The Split Layout: Files on the left, Diagram on the right */}
        {(fileList.length > 0 || diagramCode) && (
          <div className="flex flex-col lg:flex-row gap-6 items-start mt-8 w-full">
            
            {/* Left Sidebar: Discovered Files */}
            {fileList.length > 0 && (
              <div className="w-full lg:w-1/3 p-6 bg-gray-900 border border-gray-800 rounded-lg text-left animate-fadeIn">
                <h3 className="text-lg font-semibold mb-3 text-blue-400 flex items-center gap-2">
                  📂 Tracked Files ({fileList.length})
                </h3>
                <ul className="max-h-[500px] overflow-y-auto space-y-1.5 font-mono text-xs text-gray-300 bg-gray-950 p-4 rounded border border-gray-800 custom-scrollbar">
                  {fileList.map((filePath, index) => (
                    <li key={index} className="flex items-center gap-2 hover:text-white transition-colors">
                      <span className="text-blue-500">📄</span>
                      {filePath}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Right Main Panel: The Diagram Canvas */}
            {diagramCode && (
              <div className="w-full lg:w-2/3 p-6 bg-gray-900 border border-gray-800 rounded-lg text-left animate-fadeIn min-h-[500px] flex flex-col relative">
                
                {/* Header and Controls Flexbox */}
                <div className="flex justify-between items-center mb-3">
                  <h3 className="text-lg font-semibold text-purple-400 flex items-center gap-2">
                    🧠 System Architecture
                  </h3>

                  {/* Zoom Control Panel */}
                  <div className="flex items-center gap-3 bg-gray-950 border border-gray-800 px-3 py-1.5 rounded-md">
                    <label className="text-xs text-gray-400 font-mono">Zoom: {zoomPercent}%</label>
                    <input 
                      type="range" 
                      min="10" 
                      max="1500" 
                      step="5" // NEW: This forces the slider to glide smoothly!
                      value={zoomPercent} 
                      onChange={handleSliderZoom}
                      className="cursor-pointer w-24 md:w-32 accent-purple-500"
                    />
                    <button 
                      onClick={() => {
                        if (panZoomRef.current) {
                          panZoomRef.current.reset();
                          setZoomPercent(Math.round(panZoomRef.current.getZoom() * 100));
                        }
                      }}
                      className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-300 px-2 py-1 rounded transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                <div className="flex-1 bg-gray-950 rounded border border-gray-800 p-4 flex items-center justify-center overflow-auto">
                  {/* THIS IS THE CANVAS WHERE THE DIAGRAM IS PAINTED */}
                  <div ref={mermaidRef} className="mermaid-canvas w-full flex justify-center" />
                </div>
              </div>
            )}

          </div>
        )}

      </div>
    </main>
  );
}