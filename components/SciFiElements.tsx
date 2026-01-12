import React from 'react';

export const CornerBracket = ({ className, rotate = 0 }: { className?: string; rotate?: number }) => (
  <svg 
    className={className} 
    style={{ transform: `rotate(${rotate}deg)` }}
    width="100" 
    height="100" 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M2 100V20C2 10.0589 10.0589 2 20 2H100" stroke="#06b6d4" strokeWidth="2" strokeLinecap="square"/>
    <circle cx="15" cy="15" r="3" fill="#06b6d4" className="animate-pulse"/>
  </svg>
);

export const TargetReticle = () => (
  <div className="relative w-64 h-64 flex items-center justify-center opacity-80">
    <div className="absolute w-full h-full border border-cyan-500/30 rounded-full animate-spin-slow" style={{ animationDuration: '10s' }}></div>
    <div className="absolute w-4/5 h-4/5 border-2 border-dashed border-cyan-500/50 rounded-full animate-spin-reverse-slow" style={{ animationDuration: '15s' }}></div>
    <div className="absolute w-full h-1 bg-cyan-500/20"></div>
    <div className="absolute h-full w-1 bg-cyan-500/20"></div>
    <div className="absolute w-2 h-2 bg-red-500 rounded-full shadow-[0_0_10px_#f00] animate-pulse"></div>
    
    {/* Dynamic arcs */}
    <svg className="absolute w-full h-full animate-spin" style={{ animationDuration: '3s' }}>
      <circle cx="128" cy="128" r="120" stroke="cyan" strokeWidth="1" strokeDasharray="60 180" fill="none" opacity="0.5" />
    </svg>
  </div>
);

export const CompassBar = ({ heading = 0 }: { heading?: number }) => {
  // Create a repeating strip of directions for smooth infinite scrolling
  const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  
  // Calculate offset. 360 degrees = 1 full cycle.
  // We want the center of the viewport to match the heading.
  // If heading is 0 (N), N should be center.
  // We create a long strip: N | NE | E ... | N | NE | E ...
  
  // Simplified implementation:
  // Render a wide container. Translate it based on heading.
  // 1 degree = X pixels.
  const pixelsPerDegree = 2; 
  const displayWidth = 300; // visible width
  
  // We offset by negative heading * pixelsPerDegree
  // plus half display width to center it
  const offset = -(heading * pixelsPerDegree) + (displayWidth / 2);

  // We generate markers for -180 to 540 degrees to cover wrap around comfortably
  const markers = [];
  for (let i = -180; i <= 540; i+=15) {
    let label = '';
    // Normalize degree to 0-360 for label lookup
    const norm = (i + 360 * 2) % 360;
    
    if (norm === 0) label = 'N';
    else if (norm === 45) label = 'NE';
    else if (norm === 90) label = 'E';
    else if (norm === 135) label = 'SE';
    else if (norm === 180) label = 'S';
    else if (norm === 225) label = 'SW';
    else if (norm === 270) label = 'W';
    else if (norm === 315) label = 'NW';
    else label = '|'; // Tic mark

    markers.push({ deg: i, label });
  }

  return (
    <div className="flex flex-col items-center justify-center opacity-80" style={{ width: displayWidth }}>
      {/* Triangle Indicator */}
      <div className="w-0 h-0 border-l-[5px] border-l-transparent border-r-[5px] border-r-transparent border-b-[8px] border-b-cyan-500 mb-1 z-10"></div>
      
      {/* Scroll Container */}
      <div className="relative w-full h-8 overflow-hidden border-x border-cyan-900/50 bg-cyan-900/10 mask-linear-fade">
        <div 
          className="absolute top-0 h-full flex items-center transition-transform duration-75 ease-linear will-change-transform"
          style={{ transform: `translateX(${offset}px)` }}
        >
          {markers.map((m) => (
            <div 
              key={m.deg} 
              className="absolute flex flex-col items-center justify-end h-full w-8"
              style={{ left: m.deg * pixelsPerDegree }}
            >
              <span className={`text-[10px] ${m.label === '|' ? 'text-cyan-800 font-light -mt-1' : 'text-cyan-400 font-bold glow-text'}`}>
                {m.label}
              </span>
              {m.label === '|' && <div className="h-1 w-px bg-cyan-800"></div>}
            </div>
          ))}
        </div>
      </div>
      
      {/* Numeric Readout */}
      <div className="flex items-baseline space-x-2 mt-1">
        <span className="text-xl font-bold text-cyan-400 glow-text font-mono leading-none">
          {Math.round(heading).toString().padStart(3, '0')}
        </span>
        <span className="text-[10px] text-cyan-600">DEG</span>
      </div>
    </div>
  );
};