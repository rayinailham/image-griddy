"use client"

import * as React from "react"
import { useState, useRef, useEffect, useCallback, useMemo } from "react"
import { FixedSizeGrid } from 'react-window';
import { useImageProcessor } from '@/hooks/useImageProcessor';
import { useDebounce, useThrottle } from '@/hooks/useDebounce';
import { useProgressiveGrid } from '@/hooks/useProgressiveGrid';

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
  data: { grid: number[][][], highlighted: {x: number, y: number} | null, setHighlightedCell: (cell: {x: number, y: number}) => void, setSearchTerm: (term: string) => void, handleSearch: () => void };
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

export default function Home() {
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [filteredImageSrc, setFilteredImageSrc] = useState<string | null>(null)
  const [rgbGrid, setRgbGrid] = useState<number[][][] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [zoom, setZoom] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [highlightedCell, setHighlightedCell] = useState<{x: number, y: number} | null>(null)
  const [imageMode, setImageMode] = useState<'normal' | 'greyscale' | 'binary'>('normal')
  const [brightness, setBrightness] = useState(100)
  const [rotation, setRotation] = useState(0) // 0, 90, 180, 270 degrees
  const [flip, setFlip] = useState({ horizontal: false, vertical: false })
  const [showRgbGrid, setShowRgbGrid] = useState(false) // Changed to false
  const [gridComponentLoaded, setGridComponentLoaded] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const gridRef = useRef<FixedSizeGrid>(null)

  // States for second image
  const [imageSrc2, setImageSrc2] = useState<string | null>(null)
  const [filteredImageSrc2, setFilteredImageSrc2] = useState<string | null>(null)
  const [imageMode2, setImageMode2] = useState<'normal' | 'greyscale' | 'binary'>('normal')
  const [brightness2, setBrightness2] = useState(100)
  const [rotation2, setRotation2] = useState(0)
  const [flip2, setFlip2] = useState({ horizontal: false, vertical: false })

  // States for arithmetic operations
  const [operation, setOperation] = useState<'none' | 'and' | 'or' | 'xor' | 'nor' | 'add' | 'subtract' | 'multiply' | 'divide' | 'difference' | 'min' | 'max' | 'average' | 'screen' | 'overlay'>('none')
  const [operationResult, setOperationResult] = useState<string | null>(null)
  const [operationLoading, setOperationLoading] = useState(false)

  const fileInputRef2 = useRef<HTMLInputElement>(null)

  // Use optimized image processing hooks
  const { applyFilter: applyFilterWorker, combineImages: combineImagesWorker, extractRgbGrid, cleanup } = useImageProcessor();
  const { visibleChunks, loadingProgress: gridLoadingProgress, isFullyLoaded, getCellData, updateCellData } = useProgressiveGrid(rgbGrid);
  
  // Debounced search to prevent excessive re-renders
  const debouncedSetSearchTerm = useDebounce(setSearchTerm, 300);

  // Helper function to get operation description
  const getOperationDescription = useCallback((op: string) => {
    const descriptions: Record<string, string> = {
      'none': 'No operation selected',
      'and': 'Bitwise AND operation on RGB values',
      'or': 'Bitwise OR operation on RGB values',
      'xor': 'Bitwise XOR operation on RGB values',
      'nor': 'Bitwise NOR operation on RGB values',
      'add': 'Adds RGB values (with clamping to 255)',
      'subtract': 'Subtracts RGB values (Image 2 from Image 1)',
      'multiply': 'Multiplies RGB values (normalized to 0-1)',
      'divide': 'Divides RGB values (Image 1 by Image 2)',
      'difference': 'Absolute difference between RGB values',
      'min': 'Minimum of RGB values',
      'max': 'Maximum of RGB values',
      'average': 'Average of RGB values',
      'screen': 'Screen blend mode (inverted multiply)',
      'overlay': 'Overlay blend mode (combine multiply and screen)'
    };
    return descriptions[op] || 'Unknown operation';
  }, []);

  // Helper function to calculate new dimensions after rotation
  const getRotatedDimensions = useCallback((width: number, height: number, rotation: number) => {
    const normalizedRotation = ((rotation % 360) + 360) % 360;
    const is90or270 = normalizedRotation === 90 || normalizedRotation === 270;
    return is90or270 ? { width: height, height: width } : { width, height };
  }, [])

  const applyGeometricTransform = useCallback((ctx: CanvasRenderingContext2D, width: number, height: number, canvasWidth: number, canvasHeight: number, rotation: number, flip: {horizontal: boolean, vertical: boolean}) => {
    // Translate to center of the canvas
    ctx.translate(canvasWidth / 2, canvasHeight / 2)
    // Apply rotation first
    ctx.rotate((rotation * Math.PI) / 180)
    // Then apply flip
    if (flip.horizontal) ctx.scale(-1, 1)
    if (flip.vertical) ctx.scale(1, -1)
    // Translate to draw image centered
    ctx.translate(-width / 2, -height / 2)
  }, [])

  // Helper functions for optimized image processing
  const loadImage = useCallback((src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    })
  }, [])

  const createImageCanvas = useCallback(async (img: HTMLImageElement, width: number, height: number): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    canvas.width = width
    canvas.height = height
    ctx.drawImage(img, 0, 0, width, height)
    return canvas
  }, [])

  // Optimized applyFilter using Web Worker
  const applyFilter = useCallback(async (src: string, imageIndex: 1 | 2) => {
    try {
      const img = await loadImage(src)

      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      // Set canvas to rotated dimensions to accommodate rotation
      const currentRotation = imageIndex === 1 ? rotation : rotation2
      const currentFlip = imageIndex === 1 ? flip : flip2
      const { width: rotatedWidth, height: rotatedHeight } = getRotatedDimensions(img.width, img.height, currentRotation)
      canvas.width = rotatedWidth
      canvas.height = rotatedHeight
      ctx.save()
      // Apply geometric transform with rotated dimensions
      applyGeometricTransform(ctx, img.width, img.height, rotatedWidth, rotatedHeight, currentRotation, currentFlip)
      ctx.drawImage(img, 0, 0)
      ctx.restore()

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      const currentBrightness = imageIndex === 1 ? brightness : brightness2
      const currentImageMode = imageIndex === 1 ? imageMode : imageMode2

      // Use Web Worker for processing
      const processedImageData = await applyFilterWorker(imageData, {
        brightness: currentBrightness,
        imageMode: currentImageMode
      })

      ctx.putImageData(processedImageData, 0, 0)
      const resultSrc = canvas.toDataURL()
      
      if (imageIndex === 1) {
        setFilteredImageSrc(resultSrc)
      } else {
        setFilteredImageSrc2(resultSrc)
      }
    } catch (error) {
      console.error('Error applying filter:', error)
      setError('Failed to process image')
    }
  }, [brightness, imageMode, brightness2, imageMode2, rotation, rotation2, flip, flip2, applyGeometricTransform, getRotatedDimensions, applyFilterWorker, loadImage])

  // Optimized combineImages using Web Worker
  const combineImages = useCallback(async (src1: string, src2: string, op: 'and' | 'or' | 'xor' | 'nor' | 'add' | 'subtract' | 'multiply' | 'divide' | 'difference' | 'min' | 'max' | 'average' | 'screen' | 'overlay') => {
    try {
      const [img1, img2] = await Promise.all([
        loadImage(src1),
        loadImage(src2)
      ])

      const width = Math.min(img1.width, img2.width)
      const height = Math.min(img1.height, img2.height)

      // Create canvases for both images
      const [canvas1, canvas2] = await Promise.all([
        createImageCanvas(img1, width, height),
        createImageCanvas(img2, width, height)
      ])

      const ctx1 = canvas1.getContext('2d')!
      const ctx2 = canvas2.getContext('2d')!
      
      const data1 = ctx1.getImageData(0, 0, width, height)
      const data2 = ctx2.getImageData(0, 0, width, height)

      // Use Web Worker for combining images
      const resultImageData = await combineImagesWorker(data1, data2, op)

      const resultCanvas = document.createElement('canvas')
      const resultCtx = resultCanvas.getContext('2d')!
      resultCanvas.width = width
      resultCanvas.height = height
      resultCtx.putImageData(resultImageData, 0, 0)
      
      return resultCanvas.toDataURL()
    } catch (error) {
      console.error('Error combining images:', error)
      setError('Failed to combine images')
      return ''
    }
  }, [combineImagesWorker, loadImage, createImageCanvas])

  // Optimized updateRgbGrid using Web Worker
  const updateRgbGrid = useCallback(async () => {
    if (!imageSrc) return
    
    try {
      const img = await loadImage(imageSrc)
      const canvas = document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      canvas.width = 500
      canvas.height = 500
      ctx.save()
      // For grid, we need to fit the transformed image into 500x500
      // Calculate scale to fit the rotated image
      const { width: rotatedWidth, height: rotatedHeight } = getRotatedDimensions(img.width, img.height, rotation)
      const scaleX = 500 / rotatedWidth
      const scaleY = 500 / rotatedHeight
      const scale = Math.min(scaleX, scaleY)

      // Center the scaled image
      const offsetX = (500 - rotatedWidth * scale) / 2
      const offsetY = (500 - rotatedHeight * scale) / 2

      ctx.translate(offsetX + (rotatedWidth * scale) / 2, offsetY + (rotatedHeight * scale) / 2)
      ctx.scale(scale, scale)
      applyGeometricTransform(ctx, img.width, img.height, rotatedWidth, rotatedHeight, rotation, flip)
      ctx.drawImage(img, 0, 0)
      ctx.restore()

      const imageData = ctx.getImageData(0, 0, 500, 500)
      
      // Use Web Worker for RGB extraction with progress tracking
      const grid = await extractRgbGrid(imageData, (progress) => {
        setProcessingProgress(progress * 100)
      })
      
      setRgbGrid(grid)
      setProcessingProgress(0)
    } catch (error) {
      console.error('Error updating RGB grid:', error)
      setError('Failed to extract RGB grid')
      setProcessingProgress(0)
    }
  }, [imageSrc, applyGeometricTransform, getRotatedDimensions, rotation, flip, loadImage, extractRgbGrid])

  useEffect(() => {
    if (imageSrc) {
      applyFilter(imageSrc, 1)
    }
  }, [imageSrc, applyFilter])

  useEffect(() => {
    if (imageSrc2) {
      applyFilter(imageSrc2, 2)
    }
  }, [imageSrc2, applyFilter])

  useEffect(() => {
    if (imageSrc) {
      updateRgbGrid()
    }
  }, [imageSrc, updateRgbGrid])

  useEffect(() => {
    const performOperation = async () => {
      if (operation !== 'none' && filteredImageSrc && filteredImageSrc2) {
        setOperationLoading(true)
        try {
          const result = await combineImages(filteredImageSrc, filteredImageSrc2, operation)
          setOperationResult(result)
        } catch (error) {
          console.error('Error performing operation:', error)
          setError('Failed to perform arithmetic operation')
        } finally {
          setOperationLoading(false)
        }
      } else {
        setOperationResult(null)
        setOperationLoading(false)
      }
    }

    performOperation()
  }, [operation, filteredImageSrc, filteredImageSrc2, combineImages])

  // Cleanup Web Worker on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup])

  // Lazy load grid component
  useEffect(() => {
    if (showRgbGrid && rgbGrid && !gridComponentLoaded) {
      // Small delay to ensure smooth transition
      const timer = setTimeout(() => {
        setGridComponentLoaded(true)
      }, 100)
      return () => clearTimeout(timer)
    } else if (!showRgbGrid) {
      setGridComponentLoaded(false)
    }
  }, [showRgbGrid, rgbGrid, gridComponentLoaded])
  const handleFileUpload = (uploadedFiles: FileList | File[]) => {
    const files = Array.from(uploadedFiles).slice(0, 2) // Take up to 2 files
    setError(null)
    setLoading(true)

    files.forEach((uploadedFile, index) => {
      if (!uploadedFile.type.startsWith('image/')) {
        setError('Please upload valid image files.')
        setLoading(false)
        return
      }
      if (uploadedFile.size > 10 * 1024 * 1024) { // 10MB limit
        setError('Image file is too large. Please upload images smaller than 10MB.')
        setLoading(false)
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        const result = e.target?.result as string
        if (index === 0) {
          setImageSrc(result)
          setFilteredImageSrc(result)
          applyFilter(result, 1)
        } else if (index === 1) {
          setImageSrc2(result)
          setFilteredImageSrc2(result)
          applyFilter(result, 2)
        }

        // For RGB grid, only from first image
        if (index === 0) {
          const img = new window.Image()
          img.onload = () => {
            const canvas = document.createElement('canvas')
            const ctx = canvas.getContext('2d')
            if (!ctx) {
              setError('Failed to process image.')
              setLoading(false)
              return
            }

            canvas.width = 500
            canvas.height = 500
            ctx.save()
            // For initial grid, we need to fit the transformed image into 500x500
            // Calculate scale to fit the rotated image
            const { width: rotatedWidth, height: rotatedHeight } = getRotatedDimensions(img.width, img.height, rotation)
            const scaleX = 500 / rotatedWidth
            const scaleY = 500 / rotatedHeight
            const scale = Math.min(scaleX, scaleY)

            // Center the scaled image
            const offsetX = (500 - rotatedWidth * scale) / 2
            const offsetY = (500 - rotatedHeight * scale) / 2

            ctx.translate(offsetX + (rotatedWidth * scale) / 2, offsetY + (rotatedHeight * scale) / 2)
            ctx.scale(scale, scale)
            applyGeometricTransform(ctx, img.width, img.height, rotatedWidth, rotatedHeight, rotation, flip)
            ctx.drawImage(img, 0, 0)
            ctx.restore()

            const imageData = ctx.getImageData(0, 0, 500, 500)
            const data = imageData.data

            const grid: number[][][] = []
            for (let y = 0; y < 500; y++) {
              const row: number[][] = []
              for (let x = 0; x < 500; x++) {
                const index = (y * 500 + x) * 4
                const r = data[index]
                const g = data[index + 1]
                const b = data[index + 2]
                row.push([r, g, b])
              }
              grid.push(row)
            }
            setRgbGrid(grid)
            setLoading(false)
          }
          img.src = result
        } else {
          setLoading(false)
        }
      }
      reader.readAsDataURL(uploadedFile)
    })
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFileUpload(files)
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleFileUpload2 = (uploadedFiles: FileList | File[]) => {
    const files = Array.from(uploadedFiles).slice(0, 1) // Take only 1 file for second image
    setError(null)
    setLoading(true)

    files.forEach((uploadedFile) => {
      if (!uploadedFile.type.startsWith('image/')) {
        setError('Please upload a valid image file.')
        setLoading(false)
        return
      }
      if (uploadedFile.size > 10 * 1024 * 1024) { // 10MB limit
        setError('Image file is too large. Please upload an image smaller than 10MB.')
        setLoading(false)
        return
      }

      const reader = new FileReader()
      reader.onload = (e) => {
        const result = e.target?.result as string
        setImageSrc2(result)
        setFilteredImageSrc2(result)
        applyFilter(result, 2)
        setLoading(false)
      }
      reader.readAsDataURL(uploadedFile)
    })
  }

  const handleDrop2 = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFileUpload2(files)
    }
  }

  const handleDragOver2 = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 3))
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.1))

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

  // Optimized updateCellColor using progressive grid hook
  const updateCellColor = useCallback((x: number, y: number, newRgb: number[]) => {
    if (!rgbGrid) return;
    updateCellData(x, y, newRgb);
    
    // Also update the original grid for consistency
    const newGrid = rgbGrid.map(row => [...row]);
    newGrid[y][x] = newRgb;
    setRgbGrid(newGrid);
  }, [rgbGrid, updateCellData])

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">Image to RGB Grid</h1>
          <p className="text-lg text-muted-foreground">Upload an image to extract RGB values from each pixel and display in a grid table.</p>
        </div>

        {!imageSrc && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Upload Images</CardTitle>
              <CardDescription>Drag and drop image files here or click to select. You can upload up to 2 images.</CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center cursor-pointer hover:border-muted-foreground/50 transition-colors"
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  multiple
                  onChange={(e) => e.target.files && handleFileUpload(e.target.files)}
                  className="hidden"
                />
                <p className="text-muted-foreground">Drop images here or click to browse</p>
                <p className="text-sm text-muted-foreground mt-2">Supports PNG, JPG, JPEG up to 10MB each</p>
              </div>
              {error && <p className="text-red-500 mt-4">{error}</p>}
              {loading && (
                <div className="mt-4">
                  <p className="text-muted-foreground mb-2">Processing images...</p>
                  {processingProgress > 0 && (
                    <div className="w-full bg-gray-200 rounded-full h-2.5">
                      <div
                        className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${processingProgress}%` }}
                      ></div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {imageSrc && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Image Preview</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Image 1 */}
                <div className="flex flex-col gap-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-semibold">Image 1</h3>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                      Change Image
                    </button>
                  </div>
                  <div className="flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={filteredImageSrc || imageSrc} alt="Uploaded image 1" className="max-w-full h-auto rounded" />
                  </div>
                  <div className="flex flex-col gap-4">
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setImageMode('normal')}
                        className={`px-4 py-2 rounded ${imageMode === 'normal' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                      >
                        Normal
                      </button>
                      <button
                        onClick={() => setImageMode('greyscale')}
                        className={`px-4 py-2 rounded ${imageMode === 'greyscale' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                      >
                        Greyscale
                      </button>
                      <button
                        onClick={() => setImageMode('binary')}
                        className={`px-4 py-2 rounded ${imageMode === 'binary' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                      >
                        Binary
                      </button>
                    </div>
                    <div className="flex items-center gap-4 justify-center">
                      <label htmlFor="brightness" className="text-sm font-medium">Brightness:</label>
                      <input
                        id="brightness"
                        type="range"
                        min="0"
                        max="200"
                        value={brightness}
                        onChange={(e) => setBrightness(Number(e.target.value))}
                        className="w-32"
                      />
                      <span className="text-sm">{brightness}%</span>
                    </div>
                    <div className="flex gap-2 justify-center">
                      <button
                        onClick={() => setRotation(prev => (prev - 90 + 360) % 360)}
                        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                      >
                        Rotate CCW
                      </button>
                      <button
                        onClick={() => setRotation(prev => (prev + 90) % 360)}
                        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                      >
                        Rotate CW
                      </button>
                      <button
                        onClick={() => setFlip(prev => ({ ...prev, horizontal: !prev.horizontal }))}
                        className={`px-4 py-2 rounded ${flip.horizontal ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                      >
                        Flip H
                      </button>
                      <button
                        onClick={() => setFlip(prev => ({ ...prev, vertical: !prev.vertical }))}
                        className={`px-4 py-2 rounded ${flip.vertical ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                      >
                        Flip V
                      </button>
                    </div>
                  </div>
                </div>

                {/* Image 2 */}
                {imageSrc && !imageSrc2 ? (
                  <div className="flex flex-col gap-4">
                    <div
                      className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center cursor-pointer hover:border-muted-foreground/50 transition-colors"
                      onDrop={handleDrop2}
                      onDragOver={handleDragOver2}
                      onClick={() => fileInputRef2.current?.click()}
                    >
                      <input
                        type="file"
                        ref={fileInputRef2}
                        accept="image/*"
                        onChange={(e) => e.target.files && handleFileUpload2(e.target.files)}
                        className="hidden"
                      />
                      <p className="text-muted-foreground">Drop second image here or click to browse</p>
                      <p className="text-sm text-muted-foreground mt-2">Supports PNG, JPG, JPEG up to 10MB</p>
                    </div>
                  </div>
                ) : imageSrc2 ? (
                  <div className="flex flex-col gap-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-lg font-semibold">Image 2</h3>
                      <button
                        onClick={() => fileInputRef2.current?.click()}
                        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                      >
                        Change Image
                      </button>
                    </div>
                    <div className="flex justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={filteredImageSrc2 || imageSrc2} alt="Uploaded image 2" className="max-w-full h-auto rounded" />
                    </div>
                    <div className="flex flex-col gap-4">
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => setImageMode2('normal')}
                          className={`px-4 py-2 rounded ${imageMode2 === 'normal' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                        >
                          Normal
                        </button>
                        <button
                          onClick={() => setImageMode2('greyscale')}
                          className={`px-4 py-2 rounded ${imageMode2 === 'greyscale' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                        >
                          Greyscale
                        </button>
                        <button
                          onClick={() => setImageMode2('binary')}
                          className={`px-4 py-2 rounded ${imageMode2 === 'binary' ? 'bg-blue-500 text-white' : 'bg-gray-200'}`}
                        >
                          Binary
                        </button>
                      </div>
                      <div className="flex items-center gap-4 justify-center">
                        <label htmlFor="brightness2" className="text-sm font-medium">Brightness:</label>
                        <input
                          id="brightness2"
                          type="range"
                          min="0"
                          max="200"
                          value={brightness2}
                          onChange={(e) => setBrightness2(Number(e.target.value))}
                          className="w-32"
                        />
                        <span className="text-sm">{brightness2}%</span>
                      </div>
                      <div className="flex gap-2 justify-center">
                        <button
                          onClick={() => setRotation2(prev => (prev - 90 + 360) % 360)}
                          className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                        >
                          Rotate CCW
                        </button>
                        <button
                          onClick={() => setRotation2(prev => (prev + 90) % 360)}
                          className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                        >
                          Rotate CW
                        </button>
                        <button
                          onClick={() => setFlip2(prev => ({ ...prev, horizontal: !prev.horizontal }))}
                          className={`px-4 py-2 rounded ${flip2.horizontal ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                        >
                          Flip H
                        </button>
                        <button
                          onClick={() => setFlip2(prev => ({ ...prev, vertical: !prev.vertical }))}
                          className={`px-4 py-2 rounded ${flip2.vertical ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                        >
                          Flip V
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* Arithmetic Operations Section */}
              {imageSrc && imageSrc2 && (
                <div className="mt-8 p-4 bg-gray-50 rounded-lg">
                  <h3 className="text-lg font-semibold mb-4">Arithmetic Operations</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label htmlFor="operation" className="text-sm font-medium block mb-2">Operation:</label>
                      <select
                        id="operation"
                        value={operation}
                        onChange={(e) => setOperation(e.target.value as typeof operation)}
                        className="border rounded px-3 py-2 w-full"
                      >
                        <option value="none">None</option>
                        <optgroup label="Boolean Operations">
                          <option value="and">AND</option>
                          <option value="or">OR</option>
                          <option value="xor">XOR</option>
                          <option value="nor">NOR</option>
                        </optgroup>
                        <optgroup label="Arithmetic Operations">
                          <option value="add">ADD</option>
                          <option value="subtract">SUBTRACT</option>
                          <option value="multiply">MULTIPLY</option>
                          <option value="divide">DIVIDE</option>
                          <option value="difference">DIFFERENCE</option>
                          <option value="min">MINIMUM</option>
                          <option value="max">MAXIMUM</option>
                          <option value="average">AVERAGE</option>
                        </optgroup>
                        <optgroup label="Blend Operations">
                          <option value="screen">SCREEN</option>
                          <option value="overlay">OVERLAY</option>
                        </optgroup>
                      </select>
                    </div>
                    <div>
                      <div className="text-sm text-muted-foreground">
                        <strong>Selected Operation:</strong> {getOperationDescription(operation)}
                      </div>
                    </div>
                  </div>
                  {operationLoading && (
                    <div className="flex justify-center">
                      <div className="text-center">
                        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                        <p className="text-sm text-muted-foreground mt-2">Processing {operation.toUpperCase()} operation...</p>
                      </div>
                    </div>
                  )}
                  
                  {operationResult && !operationLoading && (
                    <div className="flex justify-center">
                      <div className="text-center">
                        <h4 className="text-md font-medium mb-2">Operation Result ({operation.toUpperCase()})</h4>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={operationResult} alt={`Result of ${operation} operation`} className="max-w-full h-auto rounded border" />
                        <div className="mt-2">
                          <button
                            onClick={() => {
                              const link = document.createElement('a')
                              link.download = `operation-${operation}-${Date.now()}.png`
                              link.href = operationResult
                              link.click()
                            }}
                            className="px-3 py-1 bg-green-500 text-white text-sm rounded hover:bg-green-600"
                          >
                            Download Result
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-center">
                <button
                  onClick={() => setShowRgbGrid(!showRgbGrid)}
                  className={`px-4 py-2 rounded ${showRgbGrid ? 'bg-green-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                >
                  {showRgbGrid ? 'Hide RGB Grid' : 'Show RGB Grid'}
                </button>
              </div>
            </CardContent>
          </Card>
        )}

        {rgbGrid && showRgbGrid && (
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
                    {processingProgress > 0 && (
                      <div className="mt-2">
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div
                            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                            style={{ width: `${processingProgress}%` }}
                          ></div>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Processing: {Math.round(processingProgress)}%
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex justify-center">
                {/* Show loading progress for grid */}
                {!isFullyLoaded && rgbGrid && (
                  <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-10">
                    <div className="text-center">
                      <p className="text-muted-foreground mb-2">Loading RGB Grid...</p>
                      <div className="w-64 bg-gray-200 rounded-full h-2.5">
                        <div
                          className="bg-blue-600 h-2.5 rounded-full transition-all duration-300"
                          style={{ width: `${gridLoadingProgress * 100}%` }}
                        ></div>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {Math.round(gridLoadingProgress * 100)}% Complete
                      </p>
                    </div>
                  </div>
                )}
                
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
        )}
      </main>
    </div>
  )
}