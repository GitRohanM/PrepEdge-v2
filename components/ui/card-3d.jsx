"use client";

import { useRef, useState } from "react";

export function Card3D({ children, className = "", style = {}, ...props }) {
  const cardRef = useRef(null);
  const [coords, setCoords] = useState({ x: 0, y: 0, pxX: 0, pxY: 0 });
  const [isHovered, setIsHovered] = useState(false);

  const handleMouseMove = (e) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    
    // Position of cursor relative to card
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    // Normalize coordinates from -0.5 to 0.5
    const normalizedX = (x / rect.width) - 0.5;
    const normalizedY = (y / rect.height) - 0.5;
    
    setCoords({
      x: normalizedX,
      y: normalizedY,
      pxX: x,
      pxY: y,
    });
  };

  const handleMouseEnter = () => {
    setIsHovered(true);
  };

  const handleMouseLeave = () => {
    setIsHovered(false);
    setCoords({ x: 0, y: 0, pxX: 0, pxY: 0 });
  };

  // Calculate rotation based on coordinates
  // Max rotation of 12 degrees for premium subtle feel
  const rotateX = isHovered ? -coords.y * 12 : 0;
  const rotateY = isHovered ? coords.x * 12 : 0;

  // Add 3D transform styles
  const transformStyle = {
    transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale3d(${isHovered ? 1.02 : 1}, ${isHovered ? 1.02 : 1}, 1)`,
    transition: isHovered 
      ? "transform 150ms cubic-bezier(0.25, 0.46, 0.45, 0.94), box-shadow 500ms ease" 
      : "transform 500ms cubic-bezier(0.25, 0.46, 0.45, 0.94), box-shadow 500ms ease",
    ...style,
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={`relative overflow-hidden group ${className}`}
      style={transformStyle}
      {...props}
    >
      {/* Dynamic Cursor Spotlight / Glare Overlay */}
      <div
        className="pointer-events-none absolute -inset-px rounded-[inherit] opacity-0 transition-opacity duration-300 group-hover:opacity-100 dark:bg-[radial-gradient(350px_circle_at_var(--x)_var(--y),rgba(255,255,255,0.06),transparent_80%)] bg-[radial-gradient(350px_circle_at_var(--x)_var(--y),rgba(59,130,246,0.08),transparent_80%)]"
        style={{
          "--x": `${coords.pxX}px`,
          "--y": `${coords.pxY}px`,
          opacity: isHovered ? 1 : 0,
        }}
      />
      {children}
    </div>
  );
}
