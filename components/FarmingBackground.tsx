"use client";

export default function FarmingBackground() {
  return (
    <div className="fixed inset-0 pointer-events-none z-0 overflow-hidden">
      {/* Tea garden landscape background image - enhanced brightness and saturation */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-all duration-700 ease-in-out scale-105 brightness-[1.08] saturate-[1.05]"
        style={{ backgroundImage: "url('/background.jpg')" }}
      />
      {/* Soft, modern glass overlay - reduced opacity to make the background image stand out bright and clear */}
      <div className="absolute inset-0 bg-white/40 backdrop-blur-[2px]" />
    </div>
  );
}
