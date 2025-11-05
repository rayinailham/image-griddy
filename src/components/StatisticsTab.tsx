"use client"

import * as React from "react"
import { useRef, useEffect, useState } from "react"

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

interface StatisticsTabProps {
  imageSrc: string | null;
  imageSrc2: string | null;
  filteredImageSrc: string | null;
  filteredImageSrc2: string | null;
  imageMode: 'normal' | 'greyscale' | 'binary';
  imageMode2: 'normal' | 'greyscale' | 'binary';
  brightness: number;
  brightness2: number;
  rotation: number;
  rotation2: number;
  flip: { horizontal: boolean, vertical: boolean };
  flip2: { horizontal: boolean, vertical: boolean };
  setImageMode: (mode: 'normal' | 'greyscale' | 'binary') => void;
  setImageMode2: (mode: 'normal' | 'greyscale' | 'binary') => void;
  setBrightness: (brightness: number) => void;
  setBrightness2: (brightness: number) => void;
  setRotation: (rotation: number | ((prev: number) => number)) => void;
  setRotation2: (rotation: number | ((prev: number) => number)) => void;
  setFlip: (flip: { horizontal: boolean, vertical: boolean } | ((prev: { horizontal: boolean, vertical: boolean }) => { horizontal: boolean, vertical: boolean })) => void;
  setFlip2: (flip: { horizontal: boolean, vertical: boolean } | ((prev: { horizontal: boolean, vertical: boolean }) => { horizontal: boolean, vertical: boolean })) => void;
  onFileUpload: (files: FileList | File[], imageIndex: 1 | 2) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>, imageIndex: 1 | 2) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop2: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver2: (e: React.DragEvent<HTMLDivElement>) => void;
}

interface AdvancedStats {
  mean: string;
  standardDeviation: string;
  skewness: string;
  kurtosis: string;
  entropy: string;
}

interface ImageComparison {
  pearson: string;
  chiSquare: string;
  mse: string;
  psnr: string;
  ssim: string;
}

export default function StatisticsTab({
  imageSrc,
  imageSrc2,
  filteredImageSrc,
  filteredImageSrc2,
  imageMode,
  imageMode2,
  brightness,
  brightness2,
  rotation, // eslint-disable-line @typescript-eslint/no-unused-vars
  rotation2, // eslint-disable-line @typescript-eslint/no-unused-vars
  flip, // eslint-disable-line @typescript-eslint/no-unused-vars
  flip2, // eslint-disable-line @typescript-eslint/no-unused-vars
  setImageMode,
  setImageMode2,
  setBrightness,
  setBrightness2,
  setRotation, // eslint-disable-line @typescript-eslint/no-unused-vars
  setRotation2, // eslint-disable-line @typescript-eslint/no-unused-vars
  setFlip, // eslint-disable-line @typescript-eslint/no-unused-vars
  setFlip2, // eslint-disable-line @typescript-eslint/no-unused-vars
  onFileUpload,
  onDrop,
  onDragOver,
  onDrop2,
  onDragOver2
}: StatisticsTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef2 = useRef<HTMLInputElement>(null)
  const [stats, setStats] = useState<AdvancedStats | null>(null)
  const [comparison, setComparison] = useState<ImageComparison | null>(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [comparisonLoading, setComparisonLoading] = useState(false)
  const [stats2, setStats2] = useState<AdvancedStats | null>(null)
  const [statsLoading2, setStatsLoading2] = useState(false)

  const handleFileUpload = (files: FileList | File, imageIndex: 1 | 2) => {
    const fileList = Array.from(files instanceof FileList ? files : [files]).slice(0, 1)
    onFileUpload(fileList, imageIndex)
  }

  const handleFileUpload1 = (files: FileList | File) => {
    handleFileUpload(files, 1)
  }

  const handleFileUpload2 = (files: FileList | File) => {
    handleFileUpload(files, 2)
  }

  const calculateAdvancedStats = async (src: string, isSecondImage: boolean = false) => {
    const setStatsFunc = isSecondImage ? setStats2 : setStats
    const setLoadingFunc = isSecondImage ? setStatsLoading2 : setStatsLoading

    try {
      setLoadingFunc(true)
      const img = new window.Image()
      img.crossOrigin = "anonymous"
      img.onload = async () => {
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        if (!ctx) return

        canvas.width = img.width
        canvas.height = img.height
        ctx.drawImage(img, 0, 0)

        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)

        // Use Web Worker to calculate stats
        const worker = new window.Worker('/image-processor.worker.js')
        worker.postMessage({
          type: 'CALCULATE_ADVANCED_STATS',
          data: { imageData }
        })

        worker.onmessage = (e) => {
          if (e.data.type === 'ADVANCED_STATS_COMPLETE') {
            setStatsFunc(e.data.result)
            setLoadingFunc(false)
          }
          worker.terminate()
        }
      }
      img.onerror = () => {
        setLoadingFunc(false)
      }
      img.src = src
    } catch (error) {
      console.error('Error calculating stats:', error)
      setLoadingFunc(false)
    }
  }

  const calculateComparison = async (src1: string, src2: string) => {
    try {
      setComparisonLoading(true)
      const [img1, img2] = await Promise.all([
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new window.Image()
          img.crossOrigin = "anonymous"
          img.onload = () => resolve(img)
          img.onerror = reject
          img.src = src1
        }),
        new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new window.Image()
          img.crossOrigin = "anonymous"
          img.onload = () => resolve(img)
          img.onerror = reject
          img.src = src2
        })
      ])

      const width = Math.min(img1.width, img2.width)
      const height = Math.min(img1.height, img2.height)

      // Create canvases
      const canvas1 = document.createElement('canvas')
      canvas1.width = width
      canvas1.height = height
      const ctx1 = canvas1.getContext('2d')!
      ctx1.drawImage(img1, 0, 0, width, height)

      const canvas2 = document.createElement('canvas')
      canvas2.width = width
      canvas2.height = height
      const ctx2 = canvas2.getContext('2d')!
      ctx2.drawImage(img2, 0, 0, width, height)

      const imageData1 = ctx1.getImageData(0, 0, width, height)
      const imageData2 = ctx2.getImageData(0, 0, width, height)

      // Use Web Worker to calculate comparison
      const worker = new window.Worker('/image-processor.worker.js')
      worker.postMessage({
        type: 'CALCULATE_IMAGE_COMPARISON',
        data: { imageData1, imageData2 }
      })

      worker.onmessage = (e) => {
        if (e.data.type === 'IMAGE_COMPARISON_COMPLETE') {
          setComparison(e.data.result)
          setComparisonLoading(false)
        }
        worker.terminate()
      }
    } catch (error) {
      console.error('Error calculating comparison:', error)
      setComparisonLoading(false)
    }
  }

  // Calculate stats when filtered image changes
  useEffect(() => {
    if (filteredImageSrc) {
      calculateAdvancedStats(filteredImageSrc, false)
    }
  }, [filteredImageSrc])

  // Calculate stats for second image when filtered image changes
  useEffect(() => {
    if (filteredImageSrc2) {
      calculateAdvancedStats(filteredImageSrc2, true)
    }
  }, [filteredImageSrc2])

  // Calculate comparison when both images are available
  useEffect(() => {
    if (filteredImageSrc && filteredImageSrc2) {
      calculateComparison(filteredImageSrc, filteredImageSrc2)
    } else {
      setComparison(null)
    }
  }, [filteredImageSrc, filteredImageSrc2])

  // Helper function to calculate difference
  const calculateDifference = (val1: string, val2: string) => {
    const num1 = parseFloat(val1)
    const num2 = parseFloat(val2)
    if (isNaN(num1) || isNaN(num2)) return 'N/A'
    return (num1 - num2).toFixed(4)
  }

  if (!imageSrc) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Image Statistics</CardTitle>
          <CardDescription>
            Upload an image to calculate statistical metrics
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div
            className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center cursor-pointer hover:border-muted-foreground/50 transition-colors"
            onDrop={(e) => onDrop(e, 1)}
            onDragOver={onDragOver}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              accept="image/*"
              onChange={(e) => e.target.files && handleFileUpload1(e.target.files)}
              className="hidden"
            />
            <p className="text-muted-foreground">Drop image here or click to browse</p>
            <p className="text-sm text-muted-foreground mt-2">Supports PNG, JPG, JPEG</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Primary Image Section - Only show when no second image */}
      {(!imageSrc2) && (
        <Card>
          <CardHeader>
            <CardTitle>Primary Image Statistics</CardTitle>
            <CardDescription>
              Statistical analysis of the first image
            </CardDescription>
          </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Image 1 Display */}
            <div className="space-y-4">
              <div className="border rounded-lg overflow-hidden bg-muted/50">
                <img 
                  src={filteredImageSrc || imageSrc} 
                  alt="Primary Image" 
                  className="w-full h-auto max-h-96 object-contain"
                />
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Image Mode</label>
                <select
                  value={imageMode}
                  onChange={(e) => setImageMode(e.target.value as 'normal' | 'greyscale' | 'binary')}
                  className="w-full px-3 py-2 border rounded-md text-sm"
                >
                  <option value="normal">Normal</option>
                  <option value="greyscale">Greyscale</option>
                  <option value="binary">Binary</option>
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium">Brightness: {brightness}%</label>
                <input
                  type="range"
                  min="0"
                  max="200"
                  step="10"
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                  className="w-full"
                />
              </div>
            </div>

            {/* Statistics Display */}
            <div className="space-y-4">
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-sm">Image Statistics</h3>
                {statsLoading ? (
                  <p className="text-sm text-muted-foreground">Calculating statistics...</p>
                ) : stats ? (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Mean Intensity:</span>
                      <span className="font-medium">{stats.mean}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Std Deviation:</span>
                      <span className="font-medium">{stats.standardDeviation}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Skewness:</span>
                      <span className="font-medium">{stats.skewness}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Kurtosis:</span>
                      <span className="font-medium">{stats.kurtosis}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Entropy:</span>
                      <span className="font-medium">{stats.entropy}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No statistics available</p>
                )}
              </div>

              {/* Statistics Explanation */}
              <div className="bg-green-50 dark:bg-green-950 rounded-lg p-4 space-y-3">
                <h3 className="font-semibold text-sm text-green-800 dark:text-green-200">Penjelasan Statistik Gambar</h3>
                <div className="space-y-2 text-xs text-green-700 dark:text-green-300">
                  <div>
                    <strong>Mean Intensity:</strong> Rata-rata kecerahan piksel (0-255). Nilai tinggi menunjukkan gambar lebih terang, nilai rendah menunjukkan gambar lebih gelap.
                  </div>
                  <div>
                    <strong>Std Deviation:</strong> Ukuran variasi/kontras piksel. Nilai tinggi menunjukkan kontras tinggi (gambar tajam), nilai rendah menunjukkan kontras rendah (gambar datar).
                  </div>
                  <div>
                    <strong>Skewness:</strong> Ukuran asimetri distribusi intensitas. Positif = lebih banyak piksel terang, negatif = lebih banyak piksel gelap. Nilai 0 = distribusi simetris.
                  </div>
                  <div>
                    <strong>Kurtosis:</strong> Ukuran "keruncingan" distribusi. Nilai tinggi menunjukkan lebih banyak nilai ekstrem (kontras tinggi), nilai rendah menunjukkan distribusi lebih rata.
                  </div>
                  <div>
                    <strong>Entropy:</strong> Ukuran kompleksitas/kerandoman gambar. Nilai tinggi menunjukkan gambar kompleks/detail-rich, nilai rendah menunjukkan gambar sederhana/berulang.
                  </div>
                </div>
                <div className="text-xs text-green-600 dark:text-green-400 mt-2">
                  <strong>Efek terhadap gambar:</strong> Statistik ini membantu menganalisis kualitas, kontras, dan kompleksitas gambar untuk keperluan pengolahan citra dan kompresi.
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
      )}

      {/* Second Image Section */}
      <Card>
        <CardHeader>
          <CardTitle>{imageSrc2 ? 'Secondary Image & Comparison' : 'Upload Second Image'}</CardTitle>
          <CardDescription>
            {imageSrc2 ? 'Upload a second image to compare metrics' : 'Upload a second image for comparison analysis'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!imageSrc2 ? (
            <div
              className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center cursor-pointer hover:border-muted-foreground/50 transition-colors"
              onDrop={(e) => onDrop2(e)}
              onDragOver={onDragOver2}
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
              <p className="text-sm text-muted-foreground mt-2">For comparison analysis</p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Both Images Display */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Image 1 Display and Controls */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm">Primary Image</h3>
                  <div className="border rounded-lg overflow-hidden bg-muted/50">
                    <img 
                      src={filteredImageSrc || imageSrc} 
                      alt="Primary Image" 
                      className="w-full h-auto max-h-64 object-contain"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Image Mode</label>
                    <select
                      value={imageMode}
                      onChange={(e) => setImageMode(e.target.value as 'normal' | 'greyscale' | 'binary')}
                      className="w-full px-3 py-2 border rounded-md text-sm"
                    >
                      <option value="normal">Normal</option>
                      <option value="greyscale">Greyscale</option>
                      <option value="binary">Binary</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Brightness: {brightness}%</label>
                    <input
                      type="range"
                      min="0"
                      max="200"
                      step="10"
                      value={brightness}
                      onChange={(e) => setBrightness(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                </div>

                {/* Image 2 Display and Controls */}
                <div className="space-y-4">
                  <h3 className="font-semibold text-sm">Secondary Image</h3>
                  <div className="border rounded-lg overflow-hidden bg-muted/50">
                    <img 
                      src={filteredImageSrc2 || imageSrc2} 
                      alt="Secondary Image" 
                      className="w-full h-auto max-h-64 object-contain"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Image Mode</label>
                    <select
                      value={imageMode2}
                      onChange={(e) => setImageMode2(e.target.value as 'normal' | 'greyscale' | 'binary')}
                      className="w-full px-3 py-2 border rounded-md text-sm"
                    >
                      <option value="normal">Normal</option>
                      <option value="greyscale">Greyscale</option>
                      <option value="binary">Binary</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Brightness: {brightness2}%</label>
                    <input
                      type="range"
                      min="0"
                      max="200"
                      step="10"
                      value={brightness2}
                      onChange={(e) => setBrightness2(Number(e.target.value))}
                      className="w-full"
                    />
                  </div>
                  <button
                    onClick={() => fileInputRef2.current?.click()}
                    className="w-full px-4 py-2 bg-secondary text-secondary-foreground rounded-md text-sm font-medium hover:bg-secondary/90"
                  >
                    Change Image
                  </button>
                </div>
              </div>

              {/* Statistics Comparison Table - Show when both images are available */}
              {imageSrc && imageSrc2 && (
                <div className="mt-6">
                  <h3 className="font-semibold text-lg mb-4">Image Statistics Comparison</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-border">
                      <thead>
                        <tr className="bg-muted/50">
                          <th className="border border-border px-4 py-2 text-left font-semibold">Metric</th>
                          <th className="border border-border px-4 py-2 text-center font-semibold">Image 1</th>
                          <th className="border border-border px-4 py-2 text-center font-semibold">Image 2</th>
                          <th className="border border-border px-4 py-2 text-center font-semibold">Difference (1-2)</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-border px-4 py-2 font-medium">Mean Intensity</td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading ? 'Calculating...' : stats?.mean || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading2 ? 'Calculating...' : stats2?.mean || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {stats?.mean && stats2?.mean ? calculateDifference(stats.mean, stats2.mean) : 'N/A'}
                          </td>
                        </tr>
                        <tr className="bg-muted/25">
                          <td className="border border-border px-4 py-2 font-medium">Std Deviation</td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading ? 'Calculating...' : stats?.standardDeviation || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading2 ? 'Calculating...' : stats2?.standardDeviation || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {stats?.standardDeviation && stats2?.standardDeviation ? calculateDifference(stats.standardDeviation, stats2.standardDeviation) : 'N/A'}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-border px-4 py-2 font-medium">Skewness</td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading ? 'Calculating...' : stats?.skewness || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading2 ? 'Calculating...' : stats2?.skewness || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {stats?.skewness && stats2?.skewness ? calculateDifference(stats.skewness, stats2.skewness) : 'N/A'}
                          </td>
                        </tr>
                        <tr className="bg-muted/25">
                          <td className="border border-border px-4 py-2 font-medium">Kurtosis</td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading ? 'Calculating...' : stats?.kurtosis || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading2 ? 'Calculating...' : stats2?.kurtosis || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {stats?.kurtosis && stats2?.kurtosis ? calculateDifference(stats.kurtosis, stats2.kurtosis) : 'N/A'}
                          </td>
                        </tr>
                        <tr>
                          <td className="border border-border px-4 py-2 font-medium">Entropy</td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading ? 'Calculating...' : stats?.entropy || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {statsLoading2 ? 'Calculating...' : stats2?.entropy || 'N/A'}
                          </td>
                          <td className="border border-border px-4 py-2 text-center">
                            {stats?.entropy && stats2?.entropy ? calculateDifference(stats.entropy, stats2.entropy) : 'N/A'}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>


                </div>
              )}

              {/* Comparison Metrics & Explanations */}
              <div className="bg-muted/50 dark:bg-muted/30 rounded-lg p-4 space-y-4">
                <h3 className="font-semibold text-base">Image Comparison Analysis</h3>
                {comparisonLoading ? (
                  <p className="text-sm text-muted-foreground">Calculating comparison...</p>
                ) : comparison ? (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Metrics Values */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">Comparison Metrics</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Pearson:</span>
                          <span className="font-medium">{comparison.pearson}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Chi-Square:</span>
                          <span className="font-medium">{comparison.chiSquare}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">MSE:</span>
                          <span className="font-medium">{comparison.mse}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">PSNR:</span>
                          <span className="font-medium">{comparison.psnr}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">SSIM:</span>
                          <span className="font-medium">{comparison.ssim}</span>
                        </div>
                      </div>
                    </div>

                    {/* Explanations */}
                    <div className="space-y-3">
                      <h4 className="font-medium text-sm text-muted-foreground">Penjelasan Metrik</h4>
                      <div className="space-y-3 text-xs">
                        <div className="border-l-2 border-blue-400 pl-3">
                          <strong className="text-foreground">Pearson (Korelasi Linear)</strong>
                          <p className="text-muted-foreground mt-1">Mengukur tingkat keserupaan pola terang-gelap antara dua gambar. Nilai berkisar dari -1 sampai 1.</p>
                          <p className="text-muted-foreground mt-1"><strong>Arti Hasil:</strong> Nilai ≥ 0,8 (sangat mirip), 0,5-0,8 (cukup mirip), &lt; 0,5 (berbeda). <strong>Contoh:</strong> Jika hasilnya 0,9, pola pencahayaan kedua gambar hampir sama.</p>
                        </div>
                        <div className="border-l-2 border-amber-400 pl-3">
                          <strong className="text-foreground">Chi-Square (Perbandingan Warna)</strong>
                          <p className="text-muted-foreground mt-1">Membandingkan komposisi warna dan tingkat kecerahan antara dua gambar. Semakin kecil nilainya, semakin mirip.</p>
                          <p className="text-muted-foreground mt-1"><strong>Arti Hasil:</strong> 0 berarti warna identik, &lt; 1.000.000 sangat mirip, &gt; 10.000.000 sangat berbeda. <strong>Contoh:</strong> Dua gambar yang sama tapi diputar akan memiliki nilai Chi-Square rendah.</p>
                        </div>
                        <div className="border-l-2 border-green-400 pl-3">
                          <strong className="text-foreground">MSE (Rata-rata Perbedaan Pixel)</strong>
                          <p className="text-muted-foreground mt-1">Mengukur berapa rata-rata perbedaan setiap titik warna antara dua gambar. Semakin kecil semakin mirip.</p>
                          <p className="text-muted-foreground mt-1"><strong>Arti Hasil:</strong> 0 identik, &lt; 100 sangat mirip, 100-1000 cukup mirip, &gt; 5000 sangat berbeda. <strong>Contoh:</strong> Jika ada satu pixel yang berbeda dari jutaan pixel, hasilnya tetap menunjukkan perbedaan.</p>
                        </div>
                        <div className="border-l-2 border-purple-400 pl-3">
                          <strong className="text-foreground">PSNR (Pengukur Kualitas Gambar)</strong>
                          <p className="text-muted-foreground mt-1">Mengukur kualitas gambar dengan membandingkan kekuatan sinyal asli terhadap kerusakan/noise. Satuan dalam desibel (dB).</p>
                          <p className="text-muted-foreground mt-1"><strong>Arti Hasil:</strong> &gt; 40 dB (sangat bagus), 30-40 dB (bagus), 20-30 dB (cukup), &lt; 20 dB (buruk). <strong>Contoh:</strong> Nilai 35 dB berarti gambar masih berkualitas tinggi dengan sedikit cacat.</p>
                        </div>
                        <div className="border-l-2 border-rose-400 pl-3">
                          <strong className="text-foreground">SSIM (Kesamaan Struktur Visual)</strong>
                          <p className="text-muted-foreground mt-1">Mengukur seberapa mirip dua gambar menurut cara mata manusia melihat (mempertimbangkan terang, kontras, dan bentuk). Range -1 sampai 1.</p>
                          <p className="text-muted-foreground mt-1"><strong>Arti Hasil:</strong> 1 identik, 0,8-1 sangat mirip, 0,5-0,8 cukup mirip, &lt; 0,5 berbeda. <strong>Contoh:</strong> Gambar yang terlihat sama di mata tapi pixel berbeda sedikit akan skor tinggi di SSIM.</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">Upload a second image for comparison analysis</p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
