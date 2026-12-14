// src/components/HeroPromoVideo.jsx
import { useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export default function HeroPromoVideo() {
  const videoRef = useRef(null);
  const [isMuted, setIsMuted] = useState(true);

  const toggleSound = () => {
    if (!videoRef.current) return;
    videoRef.current.muted = !videoRef.current.muted;
    setIsMuted(videoRef.current.muted);
  };

  return (
    <div className="relative mx-auto w-[270px] sm:w-[300px] aspect-[9/16] rounded-[2.2rem] border-[6px] border-[#370D00] bg-[#F7F5EE] shadow-2xl overflow-hidden shrink-0">
      {/* 頂部聽筒裝飾條，強化手機展示框質感 */}
      <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-10 w-16 h-1.5 rounded-full bg-[#370D00]/20" />

      {/* 9:16 宣傳短片本體 */}
      <video
        ref={videoRef}
        src="/promo.mp4"
        autoPlay
        loop
        muted
        playsInline
        className="w-full h-full object-cover"
      />

      {/* 右下角音效切換膠囊按鈕 */}
      <button
        type="button"
        onClick={toggleSound}
        className="absolute bottom-3.5 right-3.5 z-10 px-3 py-1.5 rounded-full bg-[#370D00]/95 text-[#F7F5EE] border border-[#BD8E62]/60 text-xs font-semibold shadow-md hover:bg-[#A46843] transition flex items-center gap-1.5 cursor-pointer"
      >
        {isMuted ? (
          <>
            <VolumeX className="w-3.5 h-3.5 text-[#BD8E62]" />
            <span>點擊開啟音效</span>
          </>
        ) : (
          <>
            <Volume2 className="w-3.5 h-3.5 text-[#BD8E62]" />
            <span>音效已開啟</span>
          </>
        )}
      </button>
    </div>
  );
}