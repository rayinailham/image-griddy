"use client"

import * as React from "react"
import { useState, useRef } from "react"
import Image from "next/image"

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

export default function Home() {
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [rgbGrid, setRgbGrid] = useState<number[][][] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [zoom, setZoom] = useState(1)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const handleFileUpload = (uploadedFile: File) => {
    setError(null)
    setLoading(true)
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
      setImageSrc(result)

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
        ctx.drawImage(img, 0, 0, 500, 500)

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
    }
    reader.readAsDataURL(uploadedFile)
  }

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    const files = e.dataTransfer.files
    if (files.length > 0) {
      handleFileUpload(files[0])
    }
  }

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault()
  }

  const handleZoomIn = () => setZoom(prev => Math.min(prev * 1.2, 3))
  const handleZoomOut = () => setZoom(prev => Math.max(prev / 1.2, 0.1))

  return (
    <div className="min-h-screen bg-background">
      <main className="container mx-auto px-4 py-8">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold mb-2">Image to RGB Grid</h1>
          <p className="text-lg text-muted-foreground">Upload an image to extract RGB values from each pixel and display in a grid table.</p>
        </div>

        <Card className="mb-8">
          <CardHeader>
            <CardTitle>Upload Image</CardTitle>
            <CardDescription>Drag and drop an image file here or click to select.</CardDescription>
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
                onChange={(e) => e.target.files && handleFileUpload(e.target.files[0])}
                className="hidden"
              />
              <p className="text-muted-foreground">Drop image here or click to browse</p>
              <p className="text-sm text-muted-foreground mt-2">Supports PNG, JPG, JPEG up to 10MB</p>
            </div>
            {error && <p className="text-red-500 mt-4">{error}</p>}
            {loading && <p className="text-muted-foreground mt-4">Processing image...</p>}
            {error && <p className="text-red-500 mt-4">{error}</p>}
          </CardContent>
        </Card>

        {imageSrc && (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Image Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <Image src={imageSrc} alt="Uploaded image" width={300} height={200} className="mx-auto rounded" />
            </CardContent>
          </Card>
        )}

        {rgbGrid && (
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
              <div className="overflow-auto max-h-96">
                <table className="table-auto border-collapse border border-gray-300" style={{ transform: `scale(${zoom})`, transformOrigin: 'top left' }}>
                  <thead>
                    <tr>
                      <th className="border border-gray-300 px-2 py-1">Y\X</th>
                      {rgbGrid[0].map((_, x) => (
                        <th key={x} className="border border-gray-300 px-2 py-1">{x}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rgbGrid.map((row, y) => (
                      <tr key={y}>
                        <th className="border border-gray-300 px-2 py-1">{y}</th>
                        {row.map((rgb, x) => {
                          const brightness = (rgb[0] + rgb[1] + rgb[2]) / 3;
                          const textColor = brightness > 128 ? 'black' : 'white';
                          return (
                            <td 
                              key={x} 
                              className="border border-gray-300 px-2 py-1 text-xs"
                              style={{ 
                                backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
                                color: textColor
                              }}
                            >
                              ({rgb[0]}, {rgb[1]}, {rgb[2]})
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  )
}