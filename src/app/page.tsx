"use client"

import * as React from "react"
import { useState, useRef, useEffect, useCallback } from "react"
import { FixedSizeGrid } from 'react-window';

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
  const [zoom, setZoom] = useState(1)
  const [searchTerm, setSearchTerm] = useState('')
  const [highlightedCell, setHighlightedCell] = useState<{x: number, y: number} | null>(null)
  const [imageMode, setImageMode] = useState<'normal' | 'greyscale' | 'binary'>('normal')
  const [brightness, setBrightness] = useState(100)
  const [rotation, setRotation] = useState(0) // 0, 90, 180, 270 degrees
  const [flip, setFlip] = useState({ horizontal: false, vertical: false })
  const [showRgbGrid, setShowRgbGrid] = useState(false) // Changed to false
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
  const [operation, setOperation] = useState<'none' | 'and' | 'or' | 'xor' | 'nor'>('none')
  const [operationResult, setOperationResult] = useState<string | null>(null)

  const fileInputRef2 = useRef<HTMLInputElement>(null)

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

  const applyFilter = useCallback((src: string, imageIndex: 1 | 2) => {
    const img = new window.Image()
    img.onload = () => {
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
      const data = imageData.data

      const currentBrightness = imageIndex === 1 ? brightness : brightness2
      const currentImageMode = imageIndex === 1 ? imageMode : imageMode2

      for (let i = 0; i < data.length; i += 4) {
        let r = data[i]
        let g = data[i + 1]
        let b = data[i + 2]

        // Apply brightness
        const brightnessFactor = currentBrightness / 100
        r = Math.min(255, r * brightnessFactor)
        g = Math.min(255, g * brightnessFactor)
        b = Math.min(255, b * brightnessFactor)

        if (currentImageMode === 'greyscale') {
          const grey = (r + g + b) / 3
          r = g = b = grey
        } else if (currentImageMode === 'binary') {
          const grey = (r + g + b) / 3
          const binary = grey > 128 ? 255 : 0
          r = g = b = binary
        }

        data[i] = r
        data[i + 1] = g
        data[i + 2] = b
      }

      ctx.putImageData(imageData, 0, 0)
      if (imageIndex === 1) {
        setFilteredImageSrc(canvas.toDataURL())
      } else {
        setFilteredImageSrc2(canvas.toDataURL())
      }
    }
    img.src = src
  }, [brightness, imageMode, brightness2, imageMode2, rotation, rotation2, flip, flip2, applyGeometricTransform, getRotatedDimensions])

  const combineImages = useCallback(async (src1: string, src2: string, op: 'and' | 'or' | 'xor' | 'nor') => {
    const img1 = new window.Image()
    const img2 = new window.Image()

    return new Promise<string>((resolve) => {
      let loaded = 0
      const onLoad = () => {
        loaded++
        if (loaded === 2) {
          const width = Math.min(img1.width, img2.width)
          const height = Math.min(img1.height, img2.height)

          const canvas1 = document.createElement('canvas')
          const ctx1 = canvas1.getContext('2d')!
          canvas1.width = width
          canvas1.height = height
          ctx1.drawImage(img1, 0, 0, width, height)

          const canvas2 = document.createElement('canvas')
          const ctx2 = canvas2.getContext('2d')!
          canvas2.width = width
          canvas2.height = height
          ctx2.drawImage(img2, 0, 0, width, height)

          const data1 = ctx1.getImageData(0, 0, width, height)
          const data2 = ctx2.getImageData(0, 0, width, height)

          const resultCanvas = document.createElement('canvas')
          const resultCtx = resultCanvas.getContext('2d')!
          resultCanvas.width = width
          resultCanvas.height = height
          const resultData = resultCtx.createImageData(width, height)

          for (let i = 0; i < data1.data.length; i += 4) {
            const r1 = data1.data[i]
            const g1 = data1.data[i + 1]
            const b1 = data1.data[i + 2]

            const r2 = data2.data[i]
            const g2 = data2.data[i + 1]
            const b2 = data2.data[i + 2]

            let r, g, b

            switch (op) {
              case 'and':
                r = r1 & r2
                g = g1 & g2
                b = b1 & b2
                break
              case 'or':
                r = r1 | r2
                g = g1 | g2
                b = b1 | b2
                break
              case 'xor':
                r = r1 ^ r2
                g = g1 ^ g2
                b = b1 ^ b2
                break
              case 'nor':
                r = (~(r1 | r2)) & 255
                g = (~(g1 | g2)) & 255
                b = (~(b1 | b2)) & 255
                break
              default:
                r = r1
                g = g1
                b = b1
            }

            resultData.data[i] = r
            resultData.data[i + 1] = g
            resultData.data[i + 2] = b
            resultData.data[i + 3] = 255 // alpha
          }

          resultCtx.putImageData(resultData, 0, 0)
          resolve(resultCanvas.toDataURL())
        }
      }

      img1.onload = onLoad
      img2.onload = onLoad
      img1.src = src1
      img2.src = src2
    })
  }, [])

  const updateRgbGrid = useCallback(() => {
    if (!imageSrc) return
    const img = new window.Image()
    img.onload = () => {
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
    }
    img.src = imageSrc
  }, [imageSrc, applyGeometricTransform, getRotatedDimensions, rotation, flip])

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
    if (operation !== 'none' && filteredImageSrc && filteredImageSrc2) {
      combineImages(filteredImageSrc, filteredImageSrc2, operation).then(setOperationResult)
    } else {
      setOperationResult(null)
    }
  }, [operation, filteredImageSrc, filteredImageSrc2, combineImages])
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

  const handleSearch = () => {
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
  }

  const updateCellColor = (x: number, y: number, newRgb: number[]) => {
    if (!rgbGrid) return;
    const newGrid = rgbGrid.map(row => [...row]);
    newGrid[y][x] = newRgb;
    setRgbGrid(newGrid);
  }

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
              {loading && <p className="text-muted-foreground mt-4">Processing images...</p>}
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
                  <div className="flex items-center gap-4 mb-4">
                    <label htmlFor="operation" className="text-sm font-medium">Operation:</label>
                    <select
                      id="operation"
                      value={operation}
                      onChange={(e) => setOperation(e.target.value as typeof operation)}
                      className="border rounded px-3 py-2"
                    >
                      <option value="none">None</option>
                      <option value="and">AND</option>
                      <option value="or">OR</option>
                      <option value="xor">XOR</option>
                      <option value="nor">NOR</option>
                    </select>
                  </div>
                  {operationResult && (
                    <div className="flex justify-center">
                      <div className="text-center">
                        <h4 className="text-md font-medium mb-2">Operation Result ({operation.toUpperCase()})</h4>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={operationResult} alt={`Result of ${operation} operation`} className="max-w-full h-auto rounded border" />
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
                      onChange={(e) => setSearchTerm(e.target.value)}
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
                  itemData={{ grid: rgbGrid, highlighted: highlightedCell, setHighlightedCell, setSearchTerm, handleSearch }}
                >
                  {Cell}
                </FixedSizeGrid>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}