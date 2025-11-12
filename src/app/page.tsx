"use client"

import * as React from "react"
import { useState, useRef, useEffect, useCallback } from "react"
import { useImageProcessor } from '@/hooks/useImageProcessor';
import { useProgressiveGrid } from '@/hooks/useProgressiveGrid';

// Import new components
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/Tabs';
import RgbGridTab from '@/components/RgbGridTab';
import ImageOperationsTab from '@/components/ImageOperationsTab';
import HistogramTab from '@/components/HistogramTab';
import StatisticsTab from '@/components/StatisticsTab';
import HslColorDetectionTab from '@/components/HslColorDetectionTab';

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

export default function Home() {
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [filteredImageSrc, setFilteredImageSrc] = useState<string | null>(null)
  const [rgbGrid, setRgbGrid] = useState<number[][][] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [processingProgress, setProcessingProgress] = useState(0)
  const [imageMode, setImageMode] = useState<'normal' | 'greyscale' | 'binary'>('normal')
  const [brightness, setBrightness] = useState(100)
  const [rotation, setRotation] = useState(0) // 0, 90, 180, 270 degrees
  const [flip, setFlip] = useState({ horizontal: false, vertical: false })
  const fileInputRef = useRef<HTMLInputElement>(null)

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



  // Use optimized image processing hooks
  const {
    applyFilter: applyFilterWorker,
    combineImages: combineImagesWorker,
    extractRgbGrid,
    cleanup
  } = useImageProcessor();
  const { updateCellData } = useProgressiveGrid(rgbGrid);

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

  const handleFileUploadWithIndex = (uploadedFiles: FileList | File[], imageIndex: 1 | 2) => {
    const files = Array.from(uploadedFiles).slice(0, 1) // Take only 1 file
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
        if (imageIndex === 1) {
          setImageSrc(result)
          setFilteredImageSrc(result)
          applyFilter(result, 1)
        } else if (imageIndex === 2) {
          setImageSrc2(result)
          setFilteredImageSrc2(result)
          applyFilter(result, 2)
        }
        setLoading(false)
      }
      reader.readAsDataURL(uploadedFile)
    })
  }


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
          <h1 className="text-4xl font-bold mb-2">Image Processing Tools</h1>
          <p className="text-lg text-muted-foreground">Upload images to extract RGB values, apply operations, and analyze histograms.</p>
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
          <Tabs defaultValue="operations" className="w-full">
            <TabsList className="grid w-full grid-cols-5">
              <TabsTrigger value="operations">Image Operations</TabsTrigger>
              <TabsTrigger value="rgb-grid">RGB Grid</TabsTrigger>
              <TabsTrigger value="histogram">Histogram</TabsTrigger>
              <TabsTrigger value="statistics">Statistics</TabsTrigger>
              <TabsTrigger value="hsl-detection">HSL Detection</TabsTrigger>
            </TabsList>
            
            <TabsContent value="operations">
              <ImageOperationsTab
                imageSrc={imageSrc}
                imageSrc2={imageSrc2}
                filteredImageSrc={filteredImageSrc}
                filteredImageSrc2={filteredImageSrc2}
                imageMode={imageMode}
                imageMode2={imageMode2}
                brightness={brightness}
                brightness2={brightness2}
                rotation={rotation}
                rotation2={rotation2}
                flip={flip}
                flip2={flip2}
                operation={operation}
                operationResult={operationResult}
                operationLoading={operationLoading}
                setImageMode={setImageMode}
                setImageMode2={setImageMode2}
                setBrightness={setBrightness}
                setBrightness2={setBrightness2}
                setRotation={setRotation}
                setRotation2={setRotation2}
                setFlip={setFlip}
                setFlip2={setFlip2}
                setOperation={setOperation}
                onFileUpload={handleFileUploadWithIndex}
                onDrop={(e, imageIndex) => imageIndex === 1 ? handleDrop(e) : handleDrop2(e)}
                onDragOver={handleDragOver}
                onDrop2={handleDrop2}
                onDragOver2={handleDragOver2}
                getOperationDescription={getOperationDescription}
                imageStats={null}
                imageStats2={null}
                imageComparison={null}
              />
            </TabsContent>
            
            <TabsContent value="rgb-grid">
              <RgbGridTab
                rgbGrid={rgbGrid}
                updateCellColor={updateCellColor}
              />
            </TabsContent>
            
            <TabsContent value="histogram">
              <HistogramTab
                imageSrc={imageSrc}
                filteredImageSrc={filteredImageSrc}
              />
            </TabsContent>
            
            <TabsContent value="statistics">
              <StatisticsTab
                imageSrc={imageSrc}
                imageSrc2={imageSrc2}
                filteredImageSrc={filteredImageSrc}
                filteredImageSrc2={filteredImageSrc2}
                imageMode={imageMode}
                imageMode2={imageMode2}
                brightness={brightness}
                brightness2={brightness2}
                rotation={rotation}
                rotation2={rotation2}
                flip={flip}
                flip2={flip2}
                setImageMode={setImageMode}
                setImageMode2={setImageMode2}
                setBrightness={setBrightness}
                setBrightness2={setBrightness2}
                setRotation={setRotation}
                setRotation2={setRotation2}
                setFlip={setFlip}
                setFlip2={setFlip2}
                onFileUpload={handleFileUploadWithIndex}
                onDrop={(e, imageIndex) => imageIndex === 1 ? handleDrop(e) : handleDrop2(e)}
                onDragOver={handleDragOver}
                onDrop2={handleDrop2}
                onDragOver2={handleDragOver2}
              />
            </TabsContent>
            
            <TabsContent value="hsl-detection">
              <HslColorDetectionTab
                imageSrc={imageSrc}
              />
            </TabsContent>
            
          </Tabs>
        )}
      </main>
    </div>
  )
}