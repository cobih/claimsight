import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Square,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ClaimImage, DamageLine } from "@/lib/types";

interface ImageLightboxModalProps {
  isOpen: boolean;
  onClose: () => void;
  images: ClaimImage[];
  selectedImageId: string;
  onSelectImage: (id: string) => void;
  damageLines?: DamageLine[];
}

export function ImageLightboxModal({
  isOpen,
  onClose,
  images,
  selectedImageId,
  onSelectImage,
  damageLines = [],
}: ImageLightboxModalProps) {
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [showBoundingBoxes, setShowBoundingBoxes] = useState<boolean>(true);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  if (!isOpen) return null;

  const currentIndex = images.findIndex((img) => img.id === selectedImageId);
  const activeImage = images[currentIndex] || images[0];

  if (!activeImage) return null;

  const handleNext = () => {
    if (currentIndex < images.length - 1) {
      onSelectImage(images[currentIndex + 1].id);
      resetZoom();
    }
  };

  const handlePrev = () => {
    if (currentIndex > 0) {
      onSelectImage(images[currentIndex - 1].id);
      resetZoom();
    }
  };

  const handleZoomIn = () => {
    setZoomLevel((prev) => Math.min(prev + 0.5, 4));
  };

  const handleZoomOut = () => {
    setZoomLevel((prev) => {
      const next = Math.max(prev - 0.5, 1);
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  const resetZoom = () => {
    setZoomLevel(1);
    setPan({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoomLevel > 1) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging && zoomLevel > 1) {
      setPan({
        x: e.clientX - dragStart.x,
        y: e.clientY - dragStart.y,
      });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Find damage lines supported by this image
  const linkedDamageLines = damageLines.filter((dl) =>
    dl.evidenceImageIds.includes(activeImage.id),
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink/95 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Lightbox Header */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/10 px-6 text-white">
        <div className="flex items-center gap-3">
          <span className="eyebrow text-teal-300">HD Image Viewer</span>
          <span className="text-sm font-medium text-white/90">{activeImage.view}</span>
          <span className="eyebrow-mute text-white/50 font-mono">
            {activeImage.fileName} ({activeImage.dimensions} · {activeImage.sizeKb} KB)
          </span>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="flex items-center rounded-md border border-white/15 bg-white/5 px-1 py-0.5">
            <button
              onClick={handleZoomOut}
              disabled={zoomLevel <= 1}
              className="p-1.5 text-white/70 hover:text-white disabled:opacity-30 transition-colors"
              title="Zoom out"
            >
              <ZoomOut className="size-4" />
            </button>
            <span className="px-2 font-mono text-xs font-semibold text-white/90 min-w-[50px] text-center">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={handleZoomIn}
              disabled={zoomLevel >= 4}
              className="p-1.5 text-white/70 hover:text-white disabled:opacity-30 transition-colors"
              title="Zoom in"
            >
              <ZoomIn className="size-4" />
            </button>
            <button
              onClick={resetZoom}
              className="p-1.5 text-white/70 hover:text-white transition-colors border-l border-white/10 ml-1"
              title="Reset Zoom"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>

          {/* Bounding box toggle */}
          {linkedDamageLines.length > 0 && (
            <button
              onClick={() => setShowBoundingBoxes(!showBoundingBoxes)}
              className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium border transition-colors ${
                showBoundingBoxes
                  ? "bg-teal/20 text-teal-300 border-teal-500/40"
                  : "bg-white/5 text-white/60 border-white/10 hover:text-white"
              }`}
            >
              <Square className="size-3.5" />
              <span>AI Overlay ({linkedDamageLines.length})</span>
            </button>
          )}

          <button
            onClick={onClose}
            className="ml-4 rounded-md p-2 text-white/70 hover:bg-white/10 hover:text-white transition-colors"
          >
            <X className="size-5" />
          </button>
        </div>
      </header>

      {/* Main Image Stage */}
      <div
        className="relative flex-1 overflow-hidden flex items-center justify-center cursor-grab active:cursor-grabbing select-none"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Navigation arrows */}
        {currentIndex > 0 && (
          <button
            onClick={handlePrev}
            className="absolute left-6 z-20 flex size-12 items-center justify-center rounded-full bg-black/60 text-white/80 border border-white/10 backdrop-blur-md hover:bg-black/90 hover:text-white transition-all shadow-lg"
          >
            <ChevronLeft className="size-6" />
          </button>
        )}

        {currentIndex < images.length - 1 && (
          <button
            onClick={handleNext}
            className="absolute right-6 z-20 flex size-12 items-center justify-center rounded-full bg-black/60 text-white/80 border border-white/10 backdrop-blur-md hover:bg-black/90 hover:text-white transition-all shadow-lg"
          >
            <ChevronRight className="size-6" />
          </button>
        )}

        {/* Display Image Container */}
        <div
          className="relative transition-transform duration-75 ease-out max-h-full max-w-full flex items-center justify-center"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoomLevel})`,
            transformOrigin: "center center",
          }}
        >
          <img
            src={activeImage.url}
            alt={activeImage.view}
            className="max-h-[calc(100vh-180px)] max-w-[calc(100vw-120px)] object-contain rounded border border-white/10 shadow-2xl"
          />

          {/* Simulated AI Damage Bounding Box Overlay */}
          {showBoundingBoxes && linkedDamageLines.length > 0 && (
            <div className="absolute inset-0 pointer-events-none">
              {linkedDamageLines.map((dl, idx) => (
                <div
                  key={dl.id}
                  className="absolute border-2 border-teal-400 bg-teal-500/10 rounded shadow-sm"
                  style={{
                    left: `${20 + idx * 25}%`,
                    top: `${30 + idx * 15}%`,
                    width: `${35 - idx * 5}%`,
                    height: `${30 - idx * 5}%`,
                  }}
                >
                  <span className="absolute -top-6 left-0 eyebrow bg-teal-900/90 text-teal-200 px-2 py-0.5 rounded border border-teal-400/40 text-[11px]">
                    {dl.panel} — {dl.damage} ({Math.round(dl.confidence * 100)}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Footer thumbnail bar & Quality Indicators */}
      <footer className="flex h-20 shrink-0 items-center justify-between border-t border-white/10 bg-black/60 px-6 backdrop-blur-md">
        {/* Quality Badges */}
        <div className="flex items-center gap-3">
          <span className="eyebrow text-white/50">Quality Checks:</span>
          <div className="flex items-center gap-2">
            <span
              className={`eyebrow px-2 py-0.5 rounded border text-[11px] ${
                activeImage.quality.lighting === "pass"
                  ? "bg-emerald-950/60 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-950/60 text-amber-300 border-amber-500/30"
              }`}
            >
              Lighting: {activeImage.quality.lighting}
            </span>
            <span
              className={`eyebrow px-2 py-0.5 rounded border text-[11px] ${
                activeImage.quality.blur === "pass"
                  ? "bg-emerald-950/60 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-950/60 text-amber-300 border-amber-500/30"
              }`}
            >
              Blur: {activeImage.quality.blur}
            </span>
            <span
              className={`eyebrow px-2 py-0.5 rounded border text-[11px] ${
                activeImage.quality.resolution === "pass"
                  ? "bg-emerald-950/60 text-emerald-300 border-emerald-500/30"
                  : "bg-amber-950/60 text-amber-300 border-amber-500/30"
              }`}
            >
              Resolution: {activeImage.quality.resolution}
            </span>
          </div>
        </div>

        {/* Thumbnail carousel */}
        <div className="flex items-center gap-2">
          {images.map((img, idx) => (
            <button
              key={img.id}
              onClick={() => {
                onSelectImage(img.id);
                resetZoom();
              }}
              className={`relative h-14 w-20 overflow-hidden rounded border transition-all ${
                img.id === selectedImageId
                  ? "border-teal-400 ring-2 ring-teal-400/40 opacity-100 scale-105"
                  : "border-white/20 opacity-60 hover:opacity-100"
              }`}
            >
              <img src={img.url} alt={img.view} className="h-full w-full object-cover" />
              <span className="absolute bottom-0 inset-x-0 bg-black/70 font-mono text-[9px] text-white/80 truncate text-center py-0.5 px-1">
                View {idx + 1}
              </span>
            </button>
          ))}
        </div>
      </footer>
    </div>
  );
}
