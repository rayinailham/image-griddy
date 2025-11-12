"use client"

import * as React from "react"
import { useState, useRef } from "react"

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

interface ColorCount {
  hex: string;
  rgb: { r: number; g: number; b: number };
  hsl: { h: number; s: number; l: number };
  pixelCount: number;
  percentage: number;
}

interface HslRange {
  h: [number, number];
  s: [number, number];
  l: [number, number];
}

interface HslColorDetectionTabProps {
  imageSrc: string | null;
}

// Convert RGB to HSL
function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  
  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }
  
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  
  let h = 0;
  switch (max) {
    case r:
      h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      break;
    case g:
      h = ((b - r) / d + 2) / 6;
      break;
    case b:
      h = ((r - g) / d + 4) / 6;
      break;
  }
  
  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100)
  };
}

// Convert HSL to RGB
function hslToRgb(h: number, s: number, l: number): { r: number; g: number; b: number } {
  h = h / 360;
  s = s / 100;
  l = l / 100;
  
  let r, g, b;
  
  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  
  return {
    r: Math.round(r * 255),
    g: Math.round(g * 255),
    b: Math.round(b * 255)
  };
}

// Check if HSL value is within range (Hue and Lightness only, ignoring Saturation)
function isHslInRange(hsl: { h: number; s: number; l: number }, range: HslRange): boolean {
  const [hMin, hMax] = range.h;
  const [lMin, lMax] = range.l;
  
  // Handle hue wrapping (0-360)
  let hInRange = false;
  if (hMin <= hMax) {
    hInRange = hsl.h >= hMin && hsl.h <= hMax;
  } else {
    hInRange = hsl.h >= hMin || hsl.h <= hMax;
  }
  
  return (
    hInRange &&
    hsl.l >= lMin && hsl.l <= lMax
  );
}

// RGB to Hex
function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(x => {
    const hex = x.toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  }).join('').toUpperCase();
}

export default function HslColorDetectionTab({ imageSrc }: HslColorDetectionTabProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLImageElement>(null);
  const previewFilteredRef = useRef<HTMLCanvasElement>(null);
  
  const [color1Hsl, setColor1Hsl] = useState<{ h: number; s: number; l: number }>({ h: 0, s: 100, l: 50 });
  const [color2Hsl, setColor2Hsl] = useState<{ h: number; s: number; l: number }>({ h: 120, s: 100, l: 50 });
  
  const [detectionResults, setDetectionResults] = useState<ColorCount[] | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [totalPixels, setTotalPixels] = useState(0);
  const [filteredPreviewUrl, setFilteredPreviewUrl] = useState<string | null>(null);

  const [editingColor1, setEditingColor1] = useState<{ h: boolean; s: boolean; l: boolean }>({ h: false, s: false, l: false });
  const [editingColor2, setEditingColor2] = useState<{ h: boolean; s: boolean; l: boolean }>({ h: false, s: false, l: false });

  const loadImage = (src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = src;
    });
  };

  const detectColors = async () => {
    if (!imageSrc || !canvasRef.current) return;
    
    setIsDetecting(true);
    try {
      const img = await loadImage(imageSrc);
      const canvas = canvasRef.current;
      canvas.width = img.width;
      canvas.height = img.height;
      
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Failed to get canvas context');
      
      ctx.drawImage(img, 0, 0);
      const imageData = ctx.getImageData(0, 0, img.width, img.height);
      const data = imageData.data;
      
      // Create HSL range from the two selected colors
      const hMin = Math.min(color1Hsl.h, color2Hsl.h);
      const hMax = Math.max(color1Hsl.h, color2Hsl.h);
      const sMin = Math.min(color1Hsl.s, color2Hsl.s);
      const sMax = Math.max(color1Hsl.s, color2Hsl.s);
      const lMin = Math.min(color1Hsl.l, color2Hsl.l);
      const lMax = Math.max(color1Hsl.l, color2Hsl.l);
      
      const range: HslRange = {
        h: [hMin, hMax],
        s: [sMin, sMax],
        l: [lMin, lMax]
      };
      
      // Map to store color counts
      const colorMap = new Map<string, ColorCount>();
      let matchedPixels = 0;
      
      // Iterate through each pixel
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const a = data[i + 3];
        
        // Skip transparent pixels
        if (a === 0) continue;
        
        const hsl = rgbToHsl(r, g, b);
        
        if (isHslInRange(hsl, range)) {
          matchedPixels++;
          const hex = rgbToHex(r, g, b);
          
          if (colorMap.has(hex)) {
            const color = colorMap.get(hex)!;
            color.pixelCount += 1;
          } else {
            colorMap.set(hex, {
              hex,
              rgb: { r, g, b },
              hsl,
              pixelCount: 1,
              percentage: 0
            });
          }
        }
      }
      
      // Convert to array and sort by pixel count
      const results = Array.from(colorMap.values()).sort((a, b) => b.pixelCount - a.pixelCount);
      
      // Calculate percentages
      results.forEach(color => {
        color.percentage = (color.pixelCount / matchedPixels) * 100;
      });
      
      setDetectionResults(results);
      setTotalPixels(matchedPixels);
      
      // Generate filtered preview
      generateFilteredPreview(imageData, range);
    } catch (error) {
      console.error('Error detecting colors:', error);
    } finally {
      setIsDetecting(false);
    }
  };

  const generateFilteredPreview = (imageData: ImageData, range: HslRange) => {
    if (!previewFilteredRef.current) return;
    
    const canvas = previewFilteredRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const data = imageData.data;
    const newImageData = new ImageData(new Uint8ClampedArray(data), imageData.width, imageData.height);
    const newData = newImageData.data;
    
    // Process each pixel
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      
      if (a === 0) continue; // Skip transparent pixels
      
      const hsl = rgbToHsl(r, g, b);
      
      if (isHslInRange(hsl, range)) {
        // Keep original color for pixels in range
        newData[i] = r;
        newData[i + 1] = g;
        newData[i + 2] = b;
        newData[i + 3] = a;
      } else {
        // Convert to grayscale for pixels outside range
        const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
        newData[i] = gray;
        newData[i + 1] = gray;
        newData[i + 2] = gray;
        newData[i + 3] = Math.round(a * 0.3); // Make semi-transparent
      }
    }
    
    canvas.width = imageData.width;
    canvas.height = imageData.height;
    ctx.putImageData(newImageData, 0, 0);
    
    // Convert to data URL for display
    const dataUrl = canvas.toDataURL('image/png');
    setFilteredPreviewUrl(dataUrl);
  };

  const handleColor1HChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setColor1Hsl(prev => ({ ...prev, h: parseInt(e.target.value) }));
  };

  const handleColor1SChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setColor1Hsl(prev => ({ ...prev, s: parseInt(e.target.value) }));
  };

  const handleColor1LChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setColor1Hsl(prev => ({ ...prev, l: parseInt(e.target.value) }));
  };

  const handleColor2HChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setColor2Hsl(prev => ({ ...prev, h: parseInt(e.target.value) }));
  };

  const handleColor2SChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setColor2Hsl(prev => ({ ...prev, s: parseInt(e.target.value) }));
  };

  const handleColor2LChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setColor2Hsl(prev => ({ ...prev, l: parseInt(e.target.value) }));
  };

  const handleColor1HNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 0;
    setColor1Hsl(prev => ({ ...prev, h: Math.max(0, Math.min(360, value)) }));
  };

  const handleColor1SNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 0;
    setColor1Hsl(prev => ({ ...prev, s: Math.max(0, Math.min(100, value)) }));
  };

  const handleColor1LNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 0;
    setColor1Hsl(prev => ({ ...prev, l: Math.max(0, Math.min(100, value)) }));
  };

  const handleColor2HNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 0;
    setColor2Hsl(prev => ({ ...prev, h: Math.max(0, Math.min(360, value)) }));
  };

  const handleColor2SNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 0;
    setColor2Hsl(prev => ({ ...prev, s: Math.max(0, Math.min(100, value)) }));
  };

  const handleColor2LNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value) || 0;
    setColor2Hsl(prev => ({ ...prev, l: Math.max(0, Math.min(100, value)) }));
  };

  const handleColor1PickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hex = e.target.value;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const hsl = rgbToHsl(r, g, b);
    setColor1Hsl(hsl);
  };

  const handleColor2PickerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const hex = e.target.value;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const hsl = rgbToHsl(r, g, b);
    setColor2Hsl(hsl);
  };

  const color1Rgb = hslToRgb(color1Hsl.h, color1Hsl.s, color1Hsl.l);
  const color1Hex = rgbToHex(color1Rgb.r, color1Rgb.g, color1Rgb.b);
  
  const color2Rgb = hslToRgb(color2Hsl.h, color2Hsl.s, color2Hsl.l);
  const color2Hex = rgbToHex(color2Rgb.r, color2Rgb.g, color2Rgb.b);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>HSL Color Detection</CardTitle>
          <CardDescription>Select a color range and detect all colors within that range</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Row 1: Image Preview and Color Picker Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Image Preview */}
              {imageSrc && (
                <div className="flex justify-center items-start">
                  <img
                    ref={previewRef}
                    src={imageSrc}
                    alt="Preview"
                    className="max-w-full max-h-96 rounded-lg border"
                  />
                </div>
              )}
              
              {/* Color Picker Section */}
              <div className="space-y-6">
                {/* Color 1 */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm">Color 1 (Start)</h3>
                  <div className="space-y-4">
                    {/* Color Preview */}
                    <div 
                      className="w-full h-16 rounded-lg border-2 border-gray-300"
                      style={{ backgroundColor: `hsl(${color1Hsl.h}, ${color1Hsl.s}%, ${color1Hsl.l}%)` }}
                    />
                    
                    {/* HSL Inputs */}
                    <div className="space-y-3">
                      {/* Color Picker */}
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-gray-700">Color Picker:</label>
                        <input
                          type="color"
                          value={color1Hex}
                          onChange={handleColor1PickerChange}
                          className="w-10 h-8 rounded border cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Hue: 
                          {editingColor1.h ? (
                            <input
                              type="number"
                              min="0"
                              max="360"
                              value={color1Hsl.h}
                              onChange={handleColor1HNumberChange}
                              onBlur={() => setEditingColor1(prev => ({ ...prev, h: false }))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && setEditingColor1(prev => ({ ...prev, h: false }))
                              }
                              className="ml-2 w-16 px-1 py-0.5 text-sm border rounded"
                              autoFocus
                            />
                          ) : (
                            <span 
                              className="ml-2 cursor-pointer hover:bg-gray-100 px-1 rounded"
                              onClick={() => setEditingColor1(prev => ({ ...prev, h: true }))
                              }
                            >
                              {color1Hsl.h}°
                            </span>
                          )}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="360"
                          value={color1Hsl.h}
                          onChange={handleColor1HChange}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Saturation: 
                          {editingColor1.s ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={color1Hsl.s}
                              onChange={handleColor1SNumberChange}
                              onBlur={() => setEditingColor1(prev => ({ ...prev, s: false }))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && setEditingColor1(prev => ({ ...prev, s: false }))
                              }
                              className="ml-2 w-16 px-1 py-0.5 text-sm border rounded"
                              autoFocus
                            />
                          ) : (
                            <span 
                              className="ml-2 cursor-pointer hover:bg-gray-100 px-1 rounded"
                              onClick={() => setEditingColor1(prev => ({ ...prev, s: true }))
                              }
                            >
                              {color1Hsl.s}%
                            </span>
                          )}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={color1Hsl.s}
                          onChange={handleColor1SChange}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Lightness: 
                          {editingColor1.l ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={color1Hsl.l}
                              onChange={handleColor1LNumberChange}
                              onBlur={() => setEditingColor1(prev => ({ ...prev, l: false }))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && setEditingColor1(prev => ({ ...prev, l: false }))
                              }
                              className="ml-2 w-16 px-1 py-0.5 text-sm border rounded"
                              autoFocus
                            />
                          ) : (
                            <span 
                              className="ml-2 cursor-pointer hover:bg-gray-100 px-1 rounded"
                              onClick={() => setEditingColor1(prev => ({ ...prev, l: true }))
                              }
                            >
                              {color1Hsl.l}%
                            </span>
                          )}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={color1Hsl.l}
                          onChange={handleColor1LChange}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                    </div>
                    
                    {/* RGB Display */}
                    <div className="text-xs text-muted-foreground">
                      RGB: {color1Rgb.r}, {color1Rgb.g}, {color1Rgb.b} | HEX: {color1Hex}
                    </div>
                  </div>
                </div>
                
                {/* Color 2 */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm">Color 2 (End)</h3>
                  <div className="space-y-4">
                    {/* Color Preview */}
                    <div 
                      className="w-full h-16 rounded-lg border-2 border-gray-300"
                      style={{ backgroundColor: `hsl(${color2Hsl.h}, ${color2Hsl.s}%, ${color2Hsl.l}%)` }}
                    />
                    
                    {/* HSL Inputs */}
                    <div className="space-y-3">
                      {/* Color Picker */}
                      <div className="flex items-center gap-2">
                        <label className="text-sm font-medium text-gray-700">Color Picker:</label>
                        <input
                          type="color"
                          value={color2Hex}
                          onChange={handleColor2PickerChange}
                          className="w-10 h-8 rounded border cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Hue: 
                          {editingColor2.h ? (
                            <input
                              type="number"
                              min="0"
                              max="360"
                              value={color2Hsl.h}
                              onChange={handleColor2HNumberChange}
                              onBlur={() => setEditingColor2(prev => ({ ...prev, h: false }))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && setEditingColor2(prev => ({ ...prev, h: false }))
                              }
                              className="ml-2 w-16 px-1 py-0.5 text-sm border rounded"
                              autoFocus
                            />
                          ) : (
                            <span 
                              className="ml-2 cursor-pointer hover:bg-gray-100 px-1 rounded"
                              onClick={() => setEditingColor2(prev => ({ ...prev, h: true }))
                              }
                            >
                              {color2Hsl.h}°
                            </span>
                          )}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="360"
                          value={color2Hsl.h}
                          onChange={handleColor2HChange}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Saturation: 
                          {editingColor2.s ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={color2Hsl.s}
                              onChange={handleColor2SNumberChange}
                              onBlur={() => setEditingColor2(prev => ({ ...prev, s: false }))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && setEditingColor2(prev => ({ ...prev, s: false }))
                              }
                              className="ml-2 w-16 px-1 py-0.5 text-sm border rounded"
                              autoFocus
                            />
                          ) : (
                            <span 
                              className="ml-2 cursor-pointer hover:bg-gray-100 px-1 rounded"
                              onClick={() => setEditingColor2(prev => ({ ...prev, s: true }))
                              }
                            >
                              {color2Hsl.s}%
                            </span>
                          )}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={color2Hsl.s}
                          onChange={handleColor2SChange}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                      
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Lightness: 
                          {editingColor2.l ? (
                            <input
                              type="number"
                              min="0"
                              max="100"
                              value={color2Hsl.l}
                              onChange={handleColor2LNumberChange}
                              onBlur={() => setEditingColor2(prev => ({ ...prev, l: false }))
                              }
                              onKeyDown={(e) => e.key === 'Enter' && setEditingColor2(prev => ({ ...prev, l: false }))
                              }
                              className="ml-2 w-16 px-1 py-0.5 text-sm border rounded"
                              autoFocus
                            />
                          ) : (
                            <span 
                              className="ml-2 cursor-pointer hover:bg-gray-100 px-1 rounded"
                              onClick={() => setEditingColor2(prev => ({ ...prev, l: true }))
                              }
                            >
                              {color2Hsl.l}%
                            </span>
                          )}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={color2Hsl.l}
                          onChange={handleColor2LChange}
                          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
                        />
                      </div>
                    </div>
                    
                    {/* RGB Display */}
                    <div className="text-xs text-muted-foreground">
                      RGB: {color2Rgb.r}, {color2Rgb.g}, {color2Rgb.b} | HEX: {color2Hex}
                    </div>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Detection Button */}
            <div>
              <button
                onClick={detectColors}
                disabled={!imageSrc || isDetecting}
                className="w-full px-4 py-2 bg-primary text-primary-foreground rounded-md font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isDetecting ? 'Detecting...' : 'Mulai Deteksi'}
              </button>
            </div>
            
            {/* Row 2: Filtered Preview and Detection Results */}
            {detectionResults && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Filtered Preview Column */}
                {filteredPreviewUrl && (
                  <div className="space-y-2">
                    <h3 className="font-semibold text-sm">Filtered Preview</h3>
                    <div className="flex justify-center items-start">
                      <img
                        src={filteredPreviewUrl}
                        alt="Filtered Preview"
                        className="max-w-full max-h-96 rounded-lg border"
                      />
                    </div>
                  </div>
                )}
                
                {/* Detection Results Column */}
                <div className="space-y-3">
                  <div>
                    <h3 className="font-semibold text-sm">Detected Colors</h3>
                    <p className="text-xs text-muted-foreground">
                      {totalPixels.toLocaleString()} pixels matching HSL range
                    </p>
                  </div>
                  
                  {detectionResults.length > 0 ? (
                    <div className="grid grid-cols-1 gap-3 max-h-96 overflow-y-auto">
                      {detectionResults.map((color) => (
                        <div
                          key={color.hex}
                          className="p-3 rounded-lg border hover:shadow-md transition-shadow"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-12 h-12 rounded border-2 border-gray-300 flex-shrink-0"
                              style={{ backgroundColor: color.hex }}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="font-mono text-sm font-semibold">{color.hex}</div>
                              <div className="text-xs text-muted-foreground">
                                RGB: {color.rgb.r},{color.rgb.g},{color.rgb.b}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                HSL: {color.hsl.h}°,{color.hsl.s}%,{color.hsl.l}%
                              </div>
                              <div className="mt-1">
                                <div className="text-sm font-semibold text-foreground">
                                  {color.pixelCount.toLocaleString()} pixels
                                </div>
                                <div className="text-xs text-muted-foreground">
                                  {color.percentage.toFixed(2)}% of detected
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex justify-center items-center h-40 bg-gray-100 rounded-lg border-2 border-dashed border-gray-300">
                      <span className="text-gray-500 text-sm">No colors found in the selected range</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {/* Hidden canvases for processing */}
            <canvas ref={canvasRef} className="hidden" />
            <canvas ref={previewFilteredRef} className="hidden" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
