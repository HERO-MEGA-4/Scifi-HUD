import React, { useState, useEffect, useCallback, useRef } from 'react';
import Webcam from 'react-webcam';
import { Camera, AlertTriangle, Crosshair, Cpu, Wifi, Zap, Power, RefreshCw, AlertOctagon, SwitchCamera, Eye, EyeOff, Target, Maximize, Minimize } from 'lucide-react';
import { CameraView } from './components/CameraView';
import { CornerBracket, TargetReticle, CompassBar } from './components/SciFiElements';
import { LocationMap } from './components/LocationMap';
import { DetectionBox, HUDState, LogEntry } from './types';
import { analyzeScene } from './services/geminiService';

const App = () => {
  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [hudState, setHudState] = useState<HUDState>(HUDState.BOOTING);
  const [detections, setDetections] = useState<DetectionBox[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [aiAnalysis, setAiAnalysis] = useState<string>("");
  const [heading, setHeading] = useState<number>(0);
  
  // Camera & Detection Controls
  const [facingMode, setFacingMode] = useState<"user" | "environment">("environment");
  const [isDetectionEnabled, setIsDetectionEnabled] = useState<boolean>(true);
  
  // Target Locking Controls
  const [manualLocks, setManualLocks] = useState<Set<string>>(new Set());
  const [isSelectionMode, setIsSelectionMode] = useState<boolean>(false);

  // Stats State
  const [memoryStatus, setMemoryStatus] = useState<string>("CALCULATING...");
  const [cpuUsage, setCpuUsage] = useState<number>(0);
  const [systemTime, setSystemTime] = useState<string>("--:--:--");
  const [location, setLocation] = useState<string>("LOCATING...");
  const [networkSpeed, setNetworkSpeed] = useState<number>(0);
  
  // Power/Battery State
  const [batteryLevel, setBatteryLevel] = useState<number>(100);
  const [isCharging, setIsCharging] = useState<boolean>(false);

  // Fullscreen State
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const webcamRef = useRef<Webcam | null>(null);

  // Initial Permission Check
  useEffect(() => {
    const checkPermission = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true });
        // Stop stream immediately, just wanted to check permission
        stream.getTracks().forEach(track => track.stop());
        setHasPermission(true);
      } catch (err) {
        console.error("Camera permission denied", err);
        setHasPermission(false);
      }
    };
    checkPermission();
  }, []);

  // Compass Logic (Device Orientation ONLY)
  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      if (event.alpha !== null) {
        // Alpha is 0-360 degrees. 
        // iOS sometimes uses webkitCompassHeading
        // @ts-ignore
        const compass = event.webkitCompassHeading || Math.abs(event.alpha - 360);
        setHeading(compass);
      }
    };

    if (window.DeviceOrientationEvent) {
      window.addEventListener("deviceorientation", handleOrientation, true);
    }
    
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation, true);
    };
  }, []);

  // Battery Status API
  useEffect(() => {
    // @ts-ignore - navigator.getBattery is not in standard TS lib yet
    if (navigator.getBattery) {
      // @ts-ignore
      navigator.getBattery().then((battery) => {
        const updateBattery = () => {
          setBatteryLevel(Math.floor(battery.level * 100));
          setIsCharging(battery.charging);
        };
        
        updateBattery();
        battery.addEventListener('levelchange', updateBattery);
        battery.addEventListener('chargingchange', updateBattery);
      });
    }
  }, []);

  const addLog = useCallback((message: string, type: LogEntry['type'] = 'info') => {
    setLogs(prev => [{
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      message,
      type
    }, ...prev.slice(0, 7)]); // Keep last 8 logs
  }, []);

  // Low Battery Automatic Shutdown of Features
  useEffect(() => {
    if (batteryLevel < 10) {
      if (isDetectionEnabled) {
        setIsDetectionEnabled(false);
        addLog("CRITICAL POWER: SENSORS OFFLINE", "alert");
      }
      if (isSelectionMode) {
        setIsSelectionMode(false);
        addLog("CRITICAL POWER: TARGETING OFFLINE", "alert");
      }
    }
  }, [batteryLevel, isDetectionEnabled, isSelectionMode, addLog]);

  // System Stats (CPU & Memory) - Update every 2 seconds
  useEffect(() => {
    const updateStats = () => {
      // Simulate CPU fluctuation
      setCpuUsage(Math.floor(Math.random() * 30) + 15); // 15% - 45%

      // Real Memory Monitoring
      // @ts-ignore - performance.memory is Chrome specific but very cool for this
      const perfMemory = window.performance && window.performance.memory;
      
      if (perfMemory) {
        const usedMB = (perfMemory.usedJSHeapSize / 1048576).toFixed(1);
        const limitMB = (perfMemory.jsHeapSizeLimit / 1048576).toFixed(0);
        setMemoryStatus(`${usedMB} MB / ${limitMB} MB`);
      } else {
        // Fallback simulation if API not supported
        const simulated = (Math.random() * 50 + 100).toFixed(1);
        setMemoryStatus(`${simulated} MB ACTIVE`);
      }
    };

    updateStats(); // Initial call
    const interval = setInterval(updateStats, 2000);
    return () => clearInterval(interval);
  }, []);

  // Network Speed Update (Every 25s)
  useEffect(() => {
    const updateNetworkSpeed = () => {
        // @ts-ignore - Navigator Network Information API
        const connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
        
        if (connection && connection.downlink) {
            // connection.downlink is effective bandwidth estimate in Mbps
            setNetworkSpeed(connection.downlink);
        } else {
            // Fallback: Simulate a random speed between 15 and 85 Mbps if API unavailable
            setNetworkSpeed(Math.floor(Math.random() * 70) + 15);
        }
    };

    updateNetworkSpeed(); // Initial check
    const interval = setInterval(updateNetworkSpeed, 25000);
    return () => clearInterval(interval);
  }, []);

  // Time & Location
  useEffect(() => {
    // Clock Loop (Every 1s)
    const timeInterval = setInterval(() => {
      const now = new Date();
      setSystemTime(now.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);

    // Location Fetch (Once)
    const fetchLocation = async () => {
      try {
        const res = await fetch('https://ipapi.co/json/');
        const data = await res.json();
        if (data && data.country_name) {
          setLocation(data.country_name.toUpperCase());
        } else {
          throw new Error("No country data");
        }
      } catch (err) {
        // Fallback to time zone if fetch fails (e.g. adblocker)
        try {
           const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
           const region = tz.split('/')[0] || "UNKNOWN SECTOR";
           setLocation(region.toUpperCase());
        } catch (e) {
           setLocation("UNKNOWN SECTOR");
        }
      }
    };
    fetchLocation();

    return () => clearInterval(timeInterval);
  }, []);

  // Fullscreen Listener
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleFullScreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.error("Error toggling fullscreen:", err);
      addLog("FULLSCREEN ACCESS DENIED", "alert");
    }
  };

  const handleSystemReady = useCallback(() => {
    setTimeout(() => {
      setHudState(HUDState.ACTIVE);
      addLog("NEURAL ENGINE ONLINE", "system");
      addLog("OPTICAL SENSORS CALIBRATED", "info");
    }, 2000); // Fake boot sequence delay
  }, [addLog]);

  const handleAnalyze = async () => {
    if (batteryLevel < 10) {
      addLog("INSUFFICIENT POWER: SCAN CANCELLED", "alert");
      return;
    }

    if (webcamRef.current) {
      setHudState(HUDState.ANALYZING);
      addLog("CAPTURING VISUAL DATA...", "warning");
      
      const imageSrc = webcamRef.current.getScreenshot();
      
      if (imageSrc) {
        addLog("SENDING TO MAINFRAME...", "system");
        const analysis = await analyzeScene(imageSrc);
        setAiAnalysis(analysis);
        addLog("ANALYSIS COMPLETE", "info");
      } else {
        addLog("CAPTURE FAILED", "alert");
      }
      setHudState(HUDState.ACTIVE);
    }
  };

  const handleShutdown = () => {
    addLog("INITIATING SHUTDOWN SEQUENCE...", "alert");
    setTimeout(() => {
      setHudState(HUDState.SHUTDOWN);
      setDetections([]);
      setAiAnalysis("");
    }, 1000);
  };

  const handleReactivate = () => {
    setHudState(HUDState.BOOTING);
    setLogs([]); // Clear logs for fresh start
  };

  const toggleCamera = () => {
    setFacingMode(prev => prev === "user" ? "environment" : "user");
    addLog("SWITCHING OPTICAL SENSOR...", "system");
  };

  const toggleDetection = () => {
    if (batteryLevel < 10) {
      addLog("INSUFFICIENT POWER: SENSORS OFFLINE", "alert");
      return;
    }

    const nextState = !isDetectionEnabled;
    setIsDetectionEnabled(nextState);
    
    if (!nextState && isSelectionMode) {
      setIsSelectionMode(false);
      addLog("MANUAL TARGETING ABORTED", "warning");
    }
    
    addLog(nextState ? "TARGETING SYSTEM ONLINE" : "TARGETING SYSTEM OFFLINE", nextState ? "system" : "warning");
  };

  const toggleSelectionMode = () => {
    if (batteryLevel < 10) {
        addLog("INSUFFICIENT POWER: TARGETING OFFLINE", "alert");
        return;
    }

    // Fail-safe check, though button should be disabled
    if (!isDetectionEnabled) {
        addLog("SENSORS OFFLINE. TARGETING UNAVAILABLE.", "alert");
        return;
    }

    setIsSelectionMode(prev => {
        const newState = !prev;
        if (newState) {
            addLog("MANUAL TARGETING ENGAGED. SELECT HOSTILE.", "system");
        } else {
            addLog("TARGETING DISENGAGED.", "info");
        }
        return newState;
    });
  };

  const handleObjectClick = (label: string) => {
    if (!isSelectionMode) return;
    
    setManualLocks(prev => {
        const next = new Set(prev);
        if (next.has(label)) {
            next.delete(label);
            addLog(`TARGET UNLOCKED: ${label}`, "info");
        } else {
            next.add(label);
            addLog(`TARGET LOCKED: ${label}`, "alert");
        }
        return next;
    });
  };

  // Helper variables for UI styling based on battery
  const isBatteryLow = batteryLevel <= 20;
  const isBatteryCritical = batteryLevel < 10;
  
  // Power Cell Colors Logic
  let batteryColorClass = 'text-yellow-400';
  let batteryBgClass = 'bg-yellow-400';
  let batteryShadowClass = 'shadow-[0_0_10px_orange]';

  if (isCharging) {
      batteryColorClass = 'text-green-500';
      batteryBgClass = 'bg-green-500';
      batteryShadowClass = 'shadow-[0_0_10px_#22c55e]';
  } else if (isBatteryLow) {
      batteryColorClass = 'text-red-500';
      batteryBgClass = 'bg-red-500';
      batteryShadowClass = 'shadow-[0_0_10px_red]';
  }

  const batteryIconClass = isCharging ? `${batteryColorClass} animate-pulse` : batteryColorClass;

  // Network Speed Colors
  const isLowSpeed = networkSpeed <= 20;
  const netColorClass = isLowSpeed ? 'text-orange-500' : 'text-cyan-400';
  const netBgClass = isLowSpeed ? 'bg-orange-500' : 'bg-cyan-500';
  const netShadowClass = isLowSpeed ? 'shadow-[0_0_10px_orange]' : 'shadow-[0_0_10px_cyan]';

  // If permission is denied or unknown yet
  if (hasPermission === false) {
    return (
      <div className="w-full h-screen bg-black flex flex-col items-center justify-center text-red-600 font-mono">
        <AlertTriangle size={64} className="mb-4 animate-pulse" />
        <h1 className="text-4xl font-bold tracking-widest border-2 border-red-600 p-4">ACCESS DENIED</h1>
        <p className="mt-8 text-xl animate-bounce">RELOAD THE PAGE</p>
        <p className="mt-2 text-sm text-red-800">CAMERA PERMISSION REQUIRED FOR HUD INITIALIZATION</p>
      </div>
    );
  }

  // Shutdown Screen with Sci-Fi Aesthetics
  if (hudState === HUDState.SHUTDOWN) {
    return (
      <div className="w-full h-screen bg-black flex flex-col items-center justify-center font-mono select-none overflow-hidden relative">
        <div className="scanline pointer-events-none"></div>
        
        {/* Central Error Box */}
        <div className="z-10 flex flex-col items-center p-12 border-2 border-red-900/50 bg-black/90 relative max-w-2xl w-full">
           <CornerBracket className="absolute -top-2 -left-2 w-16 h-16 text-red-600" />
           <CornerBracket className="absolute -top-2 -right-2 w-16 h-16 text-red-600" rotate={90} />
           <CornerBracket className="absolute -bottom-2 -left-2 w-16 h-16 text-red-600" rotate={-90} />
           <CornerBracket className="absolute -bottom-2 -right-2 w-16 h-16 text-red-600" rotate={180} />

           <AlertOctagon size={80} className="text-red-600 mb-6 animate-pulse" />
           
           <h1 className="text-6xl md:text-8xl font-black text-red-600 tracking-widest mb-2 glitch glow-text-red" data-text="HUD SHUTDOWN">
             HUD SHUTDOWN
           </h1>
           
           <div className="w-full h-px bg-red-900 my-6"></div>

           <div className="grid grid-cols-2 gap-8 text-red-800/80 font-mono text-sm mb-8 w-full">
              <div className="flex flex-col gap-1">
                <span>ERROR_CODE: 0x992_FATAL</span>
                <span>MODULE_CAMERA: <span className="text-red-900">OFFLINE</span></span>
                <span>MODULE_AI: <span className="text-red-900">DISCONNECTED</span></span>
              </div>
              <div className="flex flex-col gap-1 text-right">
                <span>SYSTEM_STATUS: <span className="text-red-500 animate-pulse">HALTED</span></span>
                <span>UPTIME: 00:00:00</span>
                <span>SAFE_MODE: ENABLED</span>
              </div>
           </div>

           <button 
             onClick={handleReactivate}
             className="group relative px-12 py-4 bg-red-950/20 overflow-hidden transition-all border border-red-500/50 hover:border-red-400 cursor-pointer mt-4"
           >
              <div className="absolute inset-0 w-full h-full bg-red-900/10 group-hover:bg-red-500/10 transition-colors"></div>
              <div className="absolute bottom-0 left-0 w-full h-1 bg-red-600 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"></div>
              <span className="relative flex items-center gap-3 font-bold text-red-500 tracking-[0.2em] group-hover:text-red-300 transition-colors">
                 <RefreshCw size={20} className="group-hover:rotate-180 transition-transform duration-700" /> 
                 INITIATE_REBOOT
              </span>
           </button>
        </div>

        {/* Background Scrolling Code */}
        <div className="absolute inset-0 opacity-10 pointer-events-none overflow-hidden flex flex-col text-[10px] text-red-700 font-mono leading-tight p-4">
           {Array.from({length: 40}).map((_, i) => (
             <div key={i} className="whitespace-nowrap">
               0x{Math.floor(Math.random()*16777215).toString(16).toUpperCase()} // MEM_DUMP_SEGMENT_{i} // CORE_FAILURE_DETECTED // ABORT
             </div>
           ))}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden select-none">
      
      {/* Background Camera Layer - Only mount if not shutdown */}
      {hasPermission && (
        <CameraView 
          onDetectionsUpdate={setDetections}
          onSystemReady={handleSystemReady}
          isAnalyzing={hudState === HUDState.ANALYZING}
          setWebcamRef={(ref) => webcamRef.current = ref}
          facingMode={facingMode}
          isDetectionEnabled={isDetectionEnabled}
        />
      )}

      {/* Boot Sequence Overlay */}
      {hudState === HUDState.BOOTING && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-black text-cyan-500">
          <div className="w-64 h-1 bg-gray-900 rounded overflow-hidden mb-4">
            <div className="h-full bg-cyan-500 animate-[width_2s_ease-out_forwards]" style={{width: '100%'}}></div>
          </div>
          <p className="font-mono text-lg animate-pulse">INITIALIZING SCI-FI HUD PROTOCOL...</p>
          <div className="grid grid-cols-2 gap-2 mt-4 text-xs font-mono text-cyan-800">
            <span>LOADING TENSORFLOW...</span><span>[OK]</span>
            <span>CHECKING BIOMETRICS...</span><span>[OK]</span>
            <span>CONNECTING GEMINI API...</span><span>[OK]</span>
          </div>
        </div>
      )}

      {/* Main HUD Interface */}
      <div className={`absolute inset-0 z-40 pointer-events-none transition-opacity duration-1000 ${hudState === HUDState.BOOTING ? 'opacity-0' : 'opacity-100'}`}>
        
        {/* Top Section - Tighter padding for mobile landscape */}
        <div className="absolute top-0 w-full p-2 md:p-4 flex justify-between items-start bg-gradient-to-b from-black/80 to-transparent">
          <div className="flex items-center space-x-2 md:space-x-4">
            <div className="border border-cyan-500/50 p-1 md:p-2 bg-cyan-900/20">
              <span className="text-xl md:text-2xl font-bold text-cyan-400">SOL. 01</span>
            </div>
            <div className="hidden md:block text-xs text-cyan-600 font-mono space-y-1">
              <p>CPU: <span className="text-cyan-300">{cpuUsage}%</span></p>
              <p>MEM: <span className="text-cyan-300">{memoryStatus}</span></p>
            </div>
          </div>
          
          <CompassBar heading={heading} />

          <div className="flex flex-col items-end justify-center">
            <div className="text-right">
              <p className="text-cyan-400 font-bold text-lg md:text-xl tracking-wider glow-text">{systemTime}</p>
              <p className="text-[10px] md:text-xs text-cyan-600 font-bold tracking-widest uppercase">{location}</p>
            </div>
          </div>
        </div>

        {/* Center Reticle (Static decorative) */}
        <div className="absolute inset-0 flex items-center justify-center opacity-50 scale-75 md:scale-100">
           <TargetReticle />
        </div>

        {/* Bounding Boxes (Dynamic) */}
        {detections.map((det, idx) => {
          // Combine automatic lock (time based) and manual lock
          const isLocked = det.locked || manualLocks.has(det.label);
          
          return (
            <div
              key={`${det.label}-${idx}`}
              onClick={() => handleObjectClick(det.label)}
              className={`absolute border-2 transition-all duration-200 ease-out
                ${isLocked 
                  ? 'border-red-600 shadow-[0_0_0_1px_rgba(220,38,38,0.4)]' // Static red
                  : 'shadow-pulse-cyan' // Pulsing cyan
                }
                ${isSelectionMode ? 'cursor-crosshair pointer-events-auto hover:bg-cyan-500/10' : ''}
              `}
              style={{
                left: det.x,
                top: det.y,
                width: det.width,
                height: det.height,
              }}
            >
              <div 
                className={`absolute -top-6 left-0 px-2 py-0.5 text-xs font-bold uppercase flex items-center gap-1 transition-colors duration-300
                  ${isLocked ? 'bg-red-600 text-white' : 'bg-cyan-400/80 text-black'}
                `}
              >
                {isLocked ? <Crosshair size={10} className="animate-spin" /> : <div className="w-2 h-2 rounded-full bg-black/50 animate-ping" />}
                {det.label} {Math.round(det.score * 100)}%
                {isLocked && <span className="ml-1 text-[8px] animate-pulse">LOCKED</span>}
              </div>
              
              {/* Corner decorations for locked targets */}
              {isLocked && (
                <>
                  <div className="absolute -top-1 -left-1 w-3 h-3 border-t-2 border-l-2 border-red-500"></div>
                  <div className="absolute -top-1 -right-1 w-3 h-3 border-t-2 border-r-2 border-red-500"></div>
                  <div className="absolute -bottom-1 -left-1 w-3 h-3 border-b-2 border-l-2 border-red-500"></div>
                  <div className="absolute -bottom-1 -right-1 w-3 h-3 border-b-2 border-r-2 border-red-500"></div>
                </>
              )}
            </div>
          );
        })}

        {/* Left Panel - Armor/Status */}
        <div className="absolute left-4 md:left-8 top-16 md:top-20 w-32 md:w-72 flex flex-col">
           <CornerBracket className="absolute -top-4 -left-4 w-12 h-12 md:w-24 md:h-24" />
           <CornerBracket className="absolute -bottom-4 -left-4 w-12 h-12 md:w-24 md:h-24" rotate={-90} />

           {/* Status Block - Fixed at Top */}
           <div className="space-y-4 md:space-y-6 flex-shrink-0 py-2">
              <div>
                <h3 className="text-cyan-600 text-[10px] md:text-xs border-b border-cyan-800 mb-2">NETWORK SPEED</h3>
                <div className="flex items-center space-x-1 md:space-x-2">
                  <Wifi className={`w-4 h-4 md:w-5 md:h-5 transition-colors duration-1000 ${netColorClass}`} />
                  <div className="flex-1 h-1 md:h-2 bg-gray-800 relative overflow-hidden">
                    <div className={`absolute inset-0 ${netBgClass} ${netShadowClass} transition-all duration-1000 ease-in-out`} style={{width: `${Math.min(networkSpeed, 100)}%`}}></div>
                  </div>
                  <span className={`${netColorClass} text-[10px] md:text-xs min-w-[3ch] transition-colors duration-1000`}>{networkSpeed} Mbps</span>
                </div>
              </div>

              <div>
                <h3 className="text-cyan-600 text-[10px] md:text-xs border-b border-cyan-800 mb-2">POWER CELL</h3>
                <div className="flex items-center space-x-1 md:space-x-2">
                  <Zap className={`w-4 h-4 md:w-5 md:h-5 transition-colors ${batteryIconClass}`} />
                  <div className="flex-1 h-1 md:h-2 bg-gray-800 relative overflow-hidden">
                    <div 
                      className={`absolute inset-0 ${batteryBgClass} ${batteryShadowClass} transition-all duration-1000 ease-in-out`} 
                      style={{ width: `${batteryLevel}%` }}
                    ></div>
                  </div>
                  <span className={`${batteryColorClass} text-[10px] md:text-xs min-w-[3ch]`}>{batteryLevel}%</span>
                </div>
              </div>

              {/* GPS Map Feature */}
              <div>
                <h3 className="text-cyan-600 text-[10px] md:text-xs border-b border-cyan-800 mb-2">GPS TRACKING</h3>
                <div className="flex justify-center pt-2">
                   <LocationMap className="w-28 h-28 md:w-48 md:h-48 opacity-80 rounded-full border-2 border-cyan-900 shadow-[0_0_20px_rgba(0,0,0,0.5)]" />
                </div>
              </div>
           </div>
        </div>

        {/* Tactical Analysis Output - Separate from Left Panel, positioned at bottom */}
        {aiAnalysis && (
            <div className="absolute left-4 md:left-8 bottom-20 md:bottom-28 w-40 md:w-72 border border-cyan-500/30 bg-black/80 p-2 md:p-4 rounded backdrop-blur-md max-h-[30vh] overflow-y-auto pointer-events-auto shadow-[0_0_15px_rgba(6,182,212,0.1)] z-50">
                <h3 className="text-cyan-400 font-bold text-[10px] md:text-sm mb-1 md:mb-2 flex items-center gap-2 sticky top-0 bg-black/80 backdrop-blur-sm pb-1 z-10">
                   <Cpu size={12} /> TACTICAL ANALYSIS
                 </h3>
                 <div className="text-[10px] md:text-xs text-cyan-200 font-mono leading-relaxed whitespace-pre-wrap">
                   {aiAnalysis}
                 </div>
            </div>
        )}

        {/* Right Panel - Detection Log - Adjusted for Landscape Mobile */}
        <div className="absolute right-4 md:right-8 top-16 bottom-24 md:top-20 md:bottom-28 w-32 md:w-72 flex flex-col justify-end text-right">
            <CornerBracket className="absolute -top-4 -right-4 w-12 h-12 md:w-24 md:h-24" rotate={90} />
            <CornerBracket className="absolute -bottom-4 -right-4 w-12 h-12 md:w-24 md:h-24" rotate={180} />
            
            <div className="overflow-hidden">
              <h3 className="text-cyan-600 text-[10px] md:text-xs border-b border-cyan-800 mb-2">SYSTEM LOG</h3>
              <div className="flex flex-col space-y-1">
                {logs.map(log => (
                  <div key={log.id} className={`text-[10px] md:text-xs font-mono truncate
                    ${log.type === 'alert' ? 'text-red-500 font-bold' : 
                      log.type === 'system' ? 'text-yellow-500' : 'text-cyan-400/80'}
                  `}>
                    <span className="hidden md:inline opacity-50">[{log.timestamp}]</span> {log.message}
                  </div>
                ))}
              </div>
            </div>
        </div>

        {/* Bottom Bar - Controls - Adjusted for Touch */}
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center space-x-2 md:space-x-4 pointer-events-auto">
           {/* Fullscreen Toggle Button */}
           <button 
             onClick={toggleFullScreen}
             className="group relative px-4 py-2 md:px-4 md:py-3 bg-cyan-900/20 overflow-hidden rounded-sm hover:bg-cyan-500/20 transition-all border border-cyan-500/50 hover:border-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed"
             title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
           >
              <div className="absolute inset-0 w-full h-full bg-cyan-400/10 group-hover:bg-cyan-400/20 transform skew-x-12"></div>
              <span className="relative flex items-center gap-2 font-bold text-cyan-400 group-hover:text-white transition-colors">
                 {isFullscreen ? <Minimize className="w-4 h-4 md:w-5 md:h-5" /> : <Maximize className="w-4 h-4 md:w-5 md:h-5" />}
              </span>
           </button>

           {/* Camera Switch Button */}
           <button 
             onClick={toggleCamera}
             disabled={hudState !== HUDState.ACTIVE}
             className="group relative px-4 py-2 md:px-4 md:py-3 bg-cyan-900/20 overflow-hidden rounded-sm hover:bg-cyan-500/20 transition-all border border-cyan-500/50 hover:border-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed"
             title="Switch Camera"
           >
              <div className="absolute inset-0 w-full h-full bg-cyan-400/10 group-hover:bg-cyan-400/20 transform skew-x-12"></div>
              <span className="relative flex items-center gap-2 font-bold text-cyan-400 group-hover:text-white transition-colors">
                 <SwitchCamera className="w-4 h-4 md:w-5 md:h-5" />
              </span>
           </button>

           {/* Scan Button */}
           <button 
             onClick={handleAnalyze}
             disabled={hudState !== HUDState.ACTIVE || isBatteryCritical}
             className="group relative px-6 py-2 md:px-8 md:py-3 bg-cyan-900/20 overflow-hidden rounded-sm hover:bg-cyan-500/20 transition-all border border-cyan-500/50 hover:border-cyan-400 disabled:opacity-50 disabled:cursor-not-allowed"
           >
              <div className="absolute inset-0 w-full h-full bg-cyan-400/10 group-hover:bg-cyan-400/20 transform skew-x-12"></div>
              <span className="relative flex items-center gap-2 font-bold text-cyan-400 tracking-widest group-hover:text-white transition-colors text-xs md:text-base">
                 {hudState === HUDState.ANALYZING ? (
                   <>
                    <RefreshCw className="animate-spin w-4 h-4" /> PROCESSING
                   </>
                 ) : (
                   <>
                    <Camera className="w-4 h-4 md:w-5 md:h-5" /> <span className="hidden md:inline">SCAN SECTOR</span><span className="md:hidden">SCAN</span>
                   </>
                 )}
              </span>
           </button>
           
           {/* Target Lock Selection Toggle */}
           <button 
             onClick={toggleSelectionMode}
             disabled={hudState !== HUDState.ACTIVE || !isDetectionEnabled || isBatteryCritical}
             className={`group relative px-4 py-2 md:px-6 md:py-3 overflow-hidden rounded-sm transition-all border disabled:opacity-50 disabled:cursor-not-allowed
               ${isSelectionMode 
                 ? 'bg-red-900/40 border-red-500 hover:bg-red-500/40' 
                 : 'bg-cyan-900/20 border-cyan-500/50 hover:bg-cyan-500/20 hover:border-cyan-400'}
             `}
             title="Toggle Manual Targeting"
           >
              <div className={`absolute inset-0 w-full h-full transform skew-x-12 ${isSelectionMode ? 'bg-red-500/20 animate-pulse' : 'bg-cyan-400/10 group-hover:bg-cyan-400/20'}`}></div>
              <span className={`relative flex items-center gap-2 font-bold transition-colors ${isSelectionMode ? 'text-red-400 group-hover:text-white' : 'text-cyan-400 group-hover:text-white'}`}>
                 <Target className={`w-4 h-4 md:w-5 md:h-5 ${isSelectionMode ? 'animate-ping-slow' : ''}`} /> 
                 <span className="hidden md:inline">{isSelectionMode ? 'SELECT TARGET' : 'ADD TARGET'}</span>
                 <span className="md:hidden">LOCK</span>
              </span>
           </button>

           {/* Object Detection Toggle Button */}
           <button 
             onClick={toggleDetection}
             disabled={hudState !== HUDState.ACTIVE || isBatteryCritical}
             className={`group relative px-4 py-2 md:px-4 md:py-3 overflow-hidden rounded-sm transition-all border disabled:opacity-50 disabled:cursor-not-allowed
               ${isDetectionEnabled 
                 ? 'bg-cyan-900/20 border-cyan-500/50 hover:bg-cyan-500/20 hover:border-cyan-400' 
                 : 'bg-yellow-900/20 border-yellow-500/50 hover:bg-yellow-500/20 hover:border-yellow-400'}
             `}
             title={isDetectionEnabled ? "Disable Auto-Targeting" : "Enable Auto-Targeting"}
           >
              <div className={`absolute inset-0 w-full h-full transform skew-x-12 ${isDetectionEnabled ? 'bg-cyan-400/10 group-hover:bg-cyan-400/20' : 'bg-yellow-400/10 group-hover:bg-yellow-400/20'}`}></div>
              <span className={`relative flex items-center gap-2 font-bold transition-colors ${isDetectionEnabled ? 'text-cyan-400 group-hover:text-white' : 'text-yellow-400 group-hover:text-white'}`}>
                 {isDetectionEnabled ? <Eye className="w-4 h-4 md:w-5 md:h-5" /> : <EyeOff className="w-4 h-4 md:w-5 md:h-5" />}
              </span>
           </button>

           {/* Shutdown Button */}
           <button 
             onClick={handleShutdown}
             disabled={hudState !== HUDState.ACTIVE}
             className="group relative px-4 py-2 md:px-4 md:py-3 bg-red-900/20 overflow-hidden rounded-sm hover:bg-red-500/20 transition-all border border-red-500/50 hover:border-red-400 disabled:opacity-50 disabled:cursor-not-allowed"
             title="System Shutdown"
           >
              <div className="absolute inset-0 w-full h-full bg-red-400/10 group-hover:bg-red-400/20 transform skew-x-12"></div>
              <span className="relative flex items-center gap-2 font-bold text-red-400 tracking-widest group-hover:text-white transition-colors">
                 <Power className="w-4 h-4 md:w-5 md:h-5" />
              </span>
           </button>
        </div>
      </div>
      
      {/* Global Scanline Overlay */}
      <div className="scanline pointer-events-none"></div>
    </div>
  );
};

export default App;