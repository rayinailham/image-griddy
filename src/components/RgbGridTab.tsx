"use client"

import * as React from "react"
import { useState, useRef, useCallback } from "react"
import { FixedSizeGrid } from 'react-window';
import { useDebounce } from '@/hooks/useDebounce';

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

interface CellProps {
  columnIndex: number;
  rowIndex: number;
  style: React.CSSProperties;
  data: { 
    grid: number[][][], 
    highlighted: {x: number, y: number} | null, 
    setHighlightedCell: (cell: {x: number, y: number}) => void, 
    setSearchTerm: (term: string) => void, 
    handleSearch: () => void 
  };
}

const Cell = React.memo<CellProps>(({ columnIndex, rowIndex, style, data }) => {
  const rgb = data.grid[rowIndex][columnIndex];
  const brightness = (rgb[0] + rgb[1] + rgb[2]) / 3;
  const textColor = brightness > 128 ? 'black' : 'white';
  const isHighlighted = data.highlighted && data.highlighted.x === columnIndex && data.highlighted.y === rowIndex;
  return (
    <div
      style={{
        ...style,
        backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
        color: textColor,
        border: isHighlighted ? '2px solid red' : '1px solid #ccc',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '10px',
        textAlign: 'center',
        padding: '2px',
        cursor: 'pointer',
      }}
      onClick={() => {
        data.setSearchTerm(`${columnIndex},${rowIndex}`);
        data.handleSearch();
      }}
    >
      ({rgb[0]}, {rgb[1]}, {rgb[2]})
    </div>
  );
});
Cell.displayName = 'Cell';

interface RgbGridTabProps {
  rgbGrid: number[][][] | null;
  updateCellColor: (x: number, y: number, newRgb: number[]) => void;
}

export default function RgbGridTab({
  rgbGrid,
  updateCellColor
}: RgbGridTabProps) {
  const [zoom, setZoom] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [highlightedCell, setHighlightedCell] = useState<{x: number, y: number} | null>(null)
  const [gridComponentLoaded, setGridComponentLoaded] = useState(false)
  const gridRef = useRef<FixedSizeGrid>(null)
  
  
  // Debounced search to prevent excessive re-renders
  const debouncedSetSearchTerm = useDebounce(setSearchTerm, 300);

  // Optimized handleSearch with throttling
  const handleSearch = useCallback(() => {
    if (!rgbGrid) return;
    const term = searchTerm.trim();
    const coordMatch = term.match(/^(\d+),(\d+)$/);
    const colorMatch = term.match(/^(\d+),(\d+),(\d+)$/);
    setHighlightedCell(null);
    if (coordMatch) {
      const x = parseInt(coordMatch[1]);
      const y = parseInt(coordMatch[2]);
      if (x >= 0 && x < 500 && y >= 0 && y < 500) {
        setHighlightedCell({x, y});
        // Scroll to the cell
        setTimeout(() => {
          gridRef.current?.scrollToItem({ rowIndex: y, columnIndex: x, align: 'center' });
        }, 100);
      } else {
        alert('Invalid coordinates. Must be between 0 and 499.');
      }
    } else if (colorMatch) {
      const r = parseInt(colorMatch[1]);
      const g = parseInt(colorMatch[2]);
      const b = parseInt(colorMatch[3]);
      if (r < 0 || r > 255 || g < 0 || g > 255 || b < 0 || b > 255) {
        alert('Invalid RGB values. Must be between 0 and 255.');
        return;
      }
      let found = false;
      for (let yy = 0; yy < 500; yy++) {
        for (let xx = 0; xx < 500; xx++) {
          const cellRgb = rgbGrid[yy][xx];
          if (cellRgb[0] === r && cellRgb[1] === g && cellRgb[2] === b) {
            setHighlightedCell({x: xx, y: yy});
            setTimeout(() => {
              gridRef.current?.scrollToItem({ rowIndex: yy, columnIndex: xx, align: 'center' });
            }, 100);
            found = true;
            break;
          }
        }
        if (found) break;
      }
      if (!found) {
        alert('Color not found in the grid.');
      }
    } else {
      alert('Invalid format. Use x,y for coordinates or r,g,b for color.');
    }
  }, [rgbGrid, searchTerm])

  // Lazy load grid component
  React.useEffect(() => {
    if (rgbGrid && !gridComponentLoaded) {
      // Small delay to ensure smooth transition
      const timer = setTimeout(() => {
        setGridComponentLoaded(true)
      }, 100)
      return () => clearTimeout(timer)
    }
  }, [rgbGrid, gridComponentLoaded])

  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 3))
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.1))

  if (!rgbGrid) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>RGB Grid Table</CardTitle>
          <CardDescription>
            Upload an image first to extract RGB values
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground py-8">
            No image data available. Please upload an image to see the RGB grid.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div>
      <div className={`transition-opacity duration-500 ${gridComponentLoaded ? 'opacity-100' : 'opacity-0'}`}>
          <Card>
            <CardHeader>
              <CardTitle>RGB Grid Table</CardTitle>
              <CardDescription className="flex items-center justify-between">
                Each cell shows RGB values (R, G, B) for pixel at (x, y)
                <div className="flex gap-2">
                  <button onClick={handleZoomOut} className="px-2 py-1 bg-gray-200 rounded">-</button>
                  <span className="text-sm">{zoom.toFixed(1)}x</span>
                  <button onClick={handleZoomIn} className="px-2 py-1 bg-gray-200 rounded">+</button>
                </div>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4 mb-4">
                {highlightedCell && rgbGrid && (
                  <div className="flex-1 p-4 bg-gray-100 rounded flex items-center gap-4">
                    <span className="inline-block w-6 h-6 border border-gray-300" 
                          style={{ backgroundColor: `rgb(${rgbGrid[highlightedCell.y][highlightedCell.x][0]}, ${rgbGrid[highlightedCell.y][highlightedCell.x][1]}, ${rgbGrid[highlightedCell.y][highlightedCell.x][2]})` }}></span>
                    <span>Position: ({highlightedCell.x}, {highlightedCell.y}) - RGB: ({rgbGrid[highlightedCell.y][highlightedCell.x][0]}, {rgbGrid[highlightedCell.y][highlightedCell.x][1]}, {rgbGrid[highlightedCell.y][highlightedCell.x][2]})</span>
                    <input
                      type="color"
                      defaultValue={`#${rgbGrid[highlightedCell.y][highlightedCell.x][0].toString(16).padStart(2,'0')}${rgbGrid[highlightedCell.y][highlightedCell.x][1].toString(16).padStart(2,'0')}${rgbGrid[highlightedCell.y][highlightedCell.x][2].toString(16).padStart(2,'0')}`}
                      onChange={(e) => {
                        const hex = e.target.value;
                        const r = parseInt(hex.slice(1,3), 16);
                        const g = parseInt(hex.slice(3,5), 16);
                        const b = parseInt(hex.slice(5,7), 16);
                        updateCellColor(highlightedCell.x, highlightedCell.y, [r, g, b]);
                      }}
                      className="w-8 h-8 border-none cursor-pointer"
                    />
                  </div>
                )}
                <div className="flex-1">
                  <div className="mb-4">
                    <input
                      type="text"
                      value={searchTerm}
                      onChange={(e) => debouncedSetSearchTerm(e.target.value)}
                      placeholder="e.g., 100,200 or 255,0,0"
                      className="border rounded px-2 py-1 w-full"
                    />
                    <button onClick={handleSearch} className="mt-2 px-4 py-2 bg-blue-500 text-white rounded">Search</button>
                  </div>
                </div>
              </div>
              <div className="flex justify-center">
                <FixedSizeGrid
                  ref={gridRef}
                  columnCount={500}
                  rowCount={500}
                  columnWidth={50 * zoom}
                  rowHeight={50 * zoom}
                  height={1500}
                  width={1500}
                  itemData={{
                    grid: rgbGrid,
                    highlighted: highlightedCell,
                    setHighlightedCell,
                    setSearchTerm: debouncedSetSearchTerm,
                    handleSearch
                  }}
                >
                  {Cell}
                </FixedSizeGrid>
              </div>
            </CardContent>
          </Card>
      </div>
    </div>
  )
}