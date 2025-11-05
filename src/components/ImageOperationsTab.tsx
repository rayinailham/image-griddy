"use client"

import * as React from "react"
import { useRef } from "react"

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

interface ImageOperationsTabProps {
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
  operation: 'none' | 'and' | 'or' | 'xor' | 'nor' | 'add' | 'subtract' | 'multiply' | 'divide' | 'difference' | 'min' | 'max' | 'average' | 'screen' | 'overlay';
  operationResult: string | null;
  operationLoading: boolean;
  setImageMode: (mode: 'normal' | 'greyscale' | 'binary') => void;
  setImageMode2: (mode: 'normal' | 'greyscale' | 'binary') => void;
  setBrightness: (brightness: number) => void;
  setBrightness2: (brightness: number) => void;
  setRotation: (rotation: number | ((prev: number) => number)) => void;
  setRotation2: (rotation: number | ((prev: number) => number)) => void;
  setFlip: (flip: { horizontal: boolean, vertical: boolean } | ((prev: { horizontal: boolean, vertical: boolean }) => { horizontal: boolean, vertical: boolean })) => void;
  setFlip2: (flip: { horizontal: boolean, vertical: boolean } | ((prev: { horizontal: boolean, vertical: boolean }) => { horizontal: boolean, vertical: boolean })) => void;
  setOperation: (operation: 'none' | 'and' | 'or' | 'xor' | 'nor' | 'add' | 'subtract' | 'multiply' | 'divide' | 'difference' | 'min' | 'max' | 'average' | 'screen' | 'overlay') => void;
  onFileUpload: (files: FileList | File[], imageIndex: 1 | 2) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>, imageIndex: 1 | 2) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop2: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver2: (e: React.DragEvent<HTMLDivElement>) => void;
  getOperationDescription: (op: string) => string;
  imageStats: {
    mean: string;
    stdDev: string;
    skewness: string;
    kurtosis: string;
    entropy: string;
    pearsonCorrelation: string;
    chiSquare: string;
  } | null;
  imageStats2: {
    mean: string;
    stdDev: string;
    skewness: string;
    kurtosis: string;
    entropy: string;
    pearsonCorrelation: string;
    chiSquare: string;
  } | null;
  imageComparison: {
    pearsonCorrelation: string;
    mse: string;
    ssim: string;
    chiSquareDistance: string;
    similarity: string;
  } | null;
}

export default function ImageOperationsTab({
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
  flip,
  flip2,
  operation,
  operationResult,
  operationLoading,
  setImageMode,
  setImageMode2,
  setBrightness,
  setBrightness2,
  setRotation,
  setRotation2,
  setFlip,
  setFlip2,
  setOperation,
  onFileUpload,
  onDrop,
  onDragOver,
  onDrop2,
  onDragOver2,
  getOperationDescription,
  imageStats,
  imageStats2,
  imageComparison
}: ImageOperationsTabProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileInputRef2 = useRef<HTMLInputElement>(null)

  const handleFileUpload = (files: FileList | File, imageIndex: 1 | 2) => {
    const fileList = Array.from(files instanceof FileList ? files : [files]).slice(0, 1)
    onFileUpload(fileList, imageIndex)
  }

  if (!imageSrc) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Image Operations</CardTitle>
          <CardDescription>
            Upload images to apply filters and perform arithmetic operations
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
              multiple
              onChange={(e) => e.target.files && handleFileUpload(e.target.files, 1)}
              className="hidden"
            />
            <p className="text-muted-foreground">Drop images here or click to browse</p>
            <p className="text-sm text-muted-foreground mt-2">Supports PNG, JPG, JPEG up to 10MB each</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Image Controls */}
      <Card>
        <CardHeader>
          <CardTitle>Image Controls</CardTitle>
          <CardDescription>
            Apply filters and transformations to your images
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4">
            {/* Second Image Upload */}
            {!imageSrc2 && (
              <div className="flex justify-center mb-4">
                <div
                  className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-3 text-center cursor-pointer hover:border-muted-foreground/50 transition-colors max-w-xs"
                  onDrop={onDrop2}
                  onDragOver={onDragOver2}
                  onClick={() => fileInputRef2.current?.click()}
                >
                  <input
                    type="file"
                    ref={fileInputRef2}
                    accept="image/*"
                    onChange={(e) => e.target.files && handleFileUpload(e.target.files, 2)}
                    className="hidden"
                  />
                  <p className="text-sm text-muted-foreground">Add second image for operations</p>
                </div>
              </div>
            )}

            <div className={`grid gap-4 ${imageSrc2 ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
              {/* Image 1 Controls */}
              <div className={`flex flex-col gap-4 ${!imageSrc2 ? 'md:col-span-2' : ''}`}>
                <div className="flex justify-between items-center">
                  <h3 className="text-lg font-semibold">Image 1</h3>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
                  >
                    Change Image
                  </button>
                </div>
                <div className="flex flex-row gap-4">
                  <div className="flex-1 flex justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={filteredImageSrc || imageSrc} alt="Uploaded image 1" className="max-w-full h-auto rounded" />
                  </div>
                  {imageStats && (
                    <div className="flex-1 bg-gray-50 p-4 rounded border border-gray-200">
                      <h4 className="font-semibold text-sm mb-2">Statistik Citra 1</h4>
                      <div className="text-xs space-y-1">
                        <div><span className="font-medium">Mean:</span> {imageStats.mean}</div>
                        <div><span className="font-medium">Std Dev:</span> {imageStats.stdDev}</div>
                        <div><span className="font-medium">Skewness:</span> {imageStats.skewness}</div>
                        <div><span className="font-medium">Kurtosis:</span> {imageStats.kurtosis}</div>
                        <div><span className="font-medium">Entropy:</span> {imageStats.entropy}</div>
                        <div><span className="font-medium">Pearson Corr:</span> {imageStats.pearsonCorrelation}</div>
                        <div><span className="font-medium">Chi-Square:</span> {imageStats.chiSquare}</div>
                      </div>
                    </div>
                  )}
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
                      onClick={() => setRotation((prev: number) => (prev - 90 + 360) % 360)}
                      className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                    >
                      Rotate CCW
                    </button>
                    <button
                      onClick={() => setRotation((prev: number) => (prev + 90) % 360)}
                      className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                    >
                      Rotate CW
                    </button>
                    <button
                      onClick={() => setFlip((prev: { horizontal: boolean, vertical: boolean }) => ({ ...prev, horizontal: !prev.horizontal }))}
                      className={`px-4 py-2 rounded ${flip.horizontal ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                    >
                      Flip H
                    </button>
                    <button
                      onClick={() => setFlip((prev: { horizontal: boolean, vertical: boolean }) => ({ ...prev, vertical: !prev.vertical }))}
                      className={`px-4 py-2 rounded ${flip.vertical ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                    >
                      Flip V
                    </button>
                  </div>
                </div>
              </div>

              {/* Image 2 Controls */}
              {imageSrc2 && (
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
                  <div className="flex flex-row gap-4">
                    <div className="flex-1 flex justify-center">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={filteredImageSrc2 || imageSrc2} alt="Uploaded image 2" className="max-w-full h-auto rounded" />
                    </div>
                    {imageStats2 && (
                      <div className="flex-1 bg-gray-50 p-4 rounded border border-gray-200">
                        <h4 className="font-semibold text-sm mb-2">Statistik Citra 2</h4>
                        <div className="text-xs space-y-1">
                          <div><span className="font-medium">Mean:</span> {imageStats2.mean}</div>
                          <div><span className="font-medium">Std Dev:</span> {imageStats2.stdDev}</div>
                          <div><span className="font-medium">Skewness:</span> {imageStats2.skewness}</div>
                          <div><span className="font-medium">Kurtosis:</span> {imageStats2.kurtosis}</div>
                          <div><span className="font-medium">Entropy:</span> {imageStats2.entropy}</div>
                          <div><span className="font-medium">Pearson Corr:</span> {imageStats2.pearsonCorrelation}</div>
                          <div><span className="font-medium">Chi-Square:</span> {imageStats2.chiSquare}</div>
                        </div>
                      </div>
                    )}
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
                        onClick={() => setRotation2((prev: number) => (prev - 90 + 360) % 360)}
                        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                      >
                        Rotate CCW
                      </button>
                      <button
                        onClick={() => setRotation2((prev: number) => (prev + 90) % 360)}
                        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
                      >
                        Rotate CW
                      </button>
                      <button
                        onClick={() => setFlip2((prev: { horizontal: boolean, vertical: boolean }) => ({ ...prev, horizontal: !prev.horizontal }))}
                        className={`px-4 py-2 rounded ${flip2.horizontal ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                      >
                        Flip H
                      </button>
                      <button
                        onClick={() => setFlip2((prev: { horizontal: boolean, vertical: boolean }) => ({ ...prev, vertical: !prev.vertical }))}
                        className={`px-4 py-2 rounded ${flip2.vertical ? 'bg-blue-500 text-white' : 'bg-gray-200 hover:bg-gray-300'}`}
                      >
                        Flip V
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Arithmetic Operations */}
      {imageSrc && imageSrc2 && (
        <Card>
          <CardHeader>
            <CardTitle>Arithmetic Operations</CardTitle>
            <CardDescription>
              Perform arithmetic operations between two images
            </CardDescription>
          </CardHeader>
          <CardContent>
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
          </CardContent>
        </Card>
      )}

      {/* Image Comparison Results */}
      {imageSrc && imageSrc2 && imageComparison && (
        <Card>
          <CardHeader>
            <CardTitle>Perbandingan Citra (Image Matching)</CardTitle>
            <CardDescription>
              Hasil perbandingan antara Image 1 dan Image 2
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-blue-50 p-4 rounded border border-blue-200">
                <h4 className="font-semibold text-sm mb-3">Metrik Kesamaan</h4>
                <div className="text-sm space-y-2">
                  <div className="flex justify-between">
                    <span className="font-medium">Pearson Correlation:</span>
                    <span className="text-blue-600">{imageComparison.pearsonCorrelation}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Mean Squared Error:</span>
                    <span className="text-blue-600">{imageComparison.mse}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">SSIM (Similarity):</span>
                    <span className="text-blue-600">{imageComparison.ssim}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Chi-Square Distance:</span>
                    <span className="text-blue-600">{imageComparison.chiSquareDistance}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="font-medium">Overall Similarity:</span>
                    <span className="text-green-600 font-bold">{imageComparison.similarity}</span>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded border border-gray-200">
                <h4 className="font-semibold text-sm mb-3">Penjelasan</h4>
                <div className="text-xs space-y-2 text-gray-700">
                  <p><strong>Pearson Correlation:</strong> Ukuran korelasi linier antar citra (-1 hingga 1, 1 = identik)</p>
                  <p><strong>MSE:</strong> Kesalahan kuadrat rata-rata (0 = identik, lebih tinggi = lebih berbeda)</p>
                  <p><strong>SSIM:</strong> Indeks kesamaan struktural (-1 hingga 1, 1 = identik)</p>
                  <p><strong>Chi-Square:</strong> Jarak histogram (0 = identik)</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}