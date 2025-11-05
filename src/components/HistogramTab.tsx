"use client"

import * as React from "react"
import { useState, useEffect, useCallback } from "react"
import { useImageProcessor } from '@/hooks/useImageProcessor';

// Local component definitions with types
const Card: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`rounded-xl border bg-card text-card-foreground shadow ${className || ''}`} {...props}>{children}</div>;
const CardHeader: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`flex flex-col space-y-1.5 p-6 ${className || ''}`} {...props}>{children}</div>;
const CardTitle: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`font-semibold leading-none tracking-tight ${className || ''}`} {...props}>{children}</div>;
const CardDescription: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`text-sm text-muted-foreground ${className || ''}`} {...props}>{children}</div>;
const CardContent: React.FC<{ children: React.ReactNode; className?: string; } & React.HTMLAttributes<HTMLDivElement>> = ({ children, className, ...props }) => <div className={`p-6 pt-0 ${className || ''}`} {...props}>{children}</div>;

interface HistogramTabProps {
  imageSrc: string | null;
  filteredImageSrc: string | null;
}

interface RGBHistogram {
  r: number[];
  g: number[];
  b: number[];
}

interface HistogramData {
  rgb: RGBHistogram;
  greyscale: number[];
}

export default function HistogramTab({
  imageSrc,
  filteredImageSrc
}: HistogramTabProps) {
  const [originalHistogram, setOriginalHistogram] = useState<HistogramData | null>(null);
  const [equalizedHistogram, setEqualizedHistogram] = useState<HistogramData | null>(null);
  const [originalGreyscaleImage, setOriginalGreyscaleImage] = useState<string | null>(null);
  const [equalizedGreyscaleImage, setEqualizedGreyscaleImage] = useState<string | null>(null);
  const [binaryImage, setBinaryImage] = useState<string | null>(null);
  const [thresholdInfo, setThresholdInfo] = useState<{ threshold: number, peaks: { value: number, count: number }[] } | null>(null);
  const [originalStats, setOriginalStats] = useState<{ mean: number, standardDeviation: number } | null>(null);
  const [equalizedStats, setEqualizedStats] = useState<{ mean: number, standardDeviation: number } | null>(null);
  const [equalizationType, setEqualizationType] = useState<'uniform' | 'gaussian'>('uniform');
  const [isProcessing, setIsProcessing] = useState(false);
  const [showDetailTable, setShowDetailTable] = useState(false);
  
  const { applyFilter, calculateHistogram, applyHistogramEqualization, findThreshold, applyThreshold, calculateStats, cleanup } = useImageProcessor();

  // Helper function to load image
  const loadImage = useCallback((src: string): Promise<HTMLImageElement> => {
    return new Promise((resolve, reject) => {
      const img = new window.Image()
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    })
  }, []);

  // Helper function to create canvas from image
  const createImageCanvas = useCallback(async (img: HTMLImageElement): Promise<HTMLCanvasElement> => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')!
    canvas.width = img.width
    canvas.height = img.height
    ctx.drawImage(img, 0, 0)
    return canvas
  }, []);


  // Convert image to greyscale
  const convertToGreyscale = useCallback(async (imageSrc: string): Promise<string> => {
    const img = await loadImage(imageSrc);
    const canvas = await createImageCanvas(img);
    const ctx = canvas.getContext('2d')!;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    
    const greyscaleImageData = await applyFilter(imageData, { imageMode: 'greyscale' });
    ctx.putImageData(greyscaleImageData, 0, 0);
    
    return canvas.toDataURL();
  }, [loadImage, createImageCanvas, applyFilter]);

  // Process image and calculate histograms
  const processImage = useCallback(async () => {
    if (!filteredImageSrc) return;
    
    setIsProcessing(true);
    
    try {
      // Load and convert to greyscale
      const greyscaleImageSrc = await convertToGreyscale(filteredImageSrc);
      setOriginalGreyscaleImage(greyscaleImageSrc);
      
      // Load original image for histogram calculation
      const img = await loadImage(filteredImageSrc);
      const canvas = await createImageCanvas(img);
      const ctx = canvas.getContext('2d')!;
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      
      // Calculate original histogram
      const histogram = await calculateHistogram(imageData);
      setOriginalHistogram(histogram);
      
      // Calculate statistics for original image
      const originalStatsData = await calculateStats(imageData);
      setOriginalStats(originalStatsData);
      
      // Find threshold and peaks
      const thresholdData = await findThreshold(imageData);
      setThresholdInfo(thresholdData);
      
      // Apply threshold to create binary image
      const binaryImageData = await applyThreshold(imageData, thresholdData.threshold);
      const binaryCanvas = document.createElement('canvas');
      const binaryCtx = binaryCanvas.getContext('2d')!;
      binaryCanvas.width = imageData.width;
      binaryCanvas.height = imageData.height;
      binaryCtx.putImageData(binaryImageData, 0, 0);
      const binaryImageSrc = binaryCanvas.toDataURL();
      setBinaryImage(binaryImageSrc);
      
      // Apply histogram equalization
      const equalizedResult = await applyHistogramEqualization(imageData, equalizationType);
      
      // Create equalized greyscale image
      ctx.putImageData(equalizedResult.imageData, 0, 0);
      const equalizedImageSrc = canvas.toDataURL();
      setEqualizedGreyscaleImage(equalizedImageSrc);
      
      // Calculate equalized histogram
      const equalizedHistogramData = await calculateHistogram(equalizedResult.imageData);
      setEqualizedHistogram(equalizedHistogramData);
      
      // Calculate statistics for equalized image
      const stats = await calculateStats(equalizedResult.imageData);
      setEqualizedStats(stats);
      
    } catch (error) {
      console.error('Error processing image:', error);
    } finally {
      setIsProcessing(false);
    }
  }, [filteredImageSrc, convertToGreyscale, loadImage, createImageCanvas, calculateHistogram, findThreshold, applyThreshold, applyHistogramEqualization, calculateStats, equalizationType]);

  // Process image when source or equalization type changes
  useEffect(() => {
    if (filteredImageSrc) {
      processImage();
    }
  }, [filteredImageSrc, equalizationType, processImage]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanup();
    };
  }, [cleanup]);

  // Draw histogram on canvas
  const drawHistogram = useCallback((canvas: HTMLCanvasElement, histogram: number[], color: string = '#000000', threshold?: number) => {
    const ctx = canvas.getContext('2d')!;
    const width = canvas.width;
    const height = canvas.height;
    
    // Reserve space for x-axis labels
    const labelHeight = 25;
    const chartHeight = height - labelHeight;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Find max value for normalization
    const maxValue = Math.max(...histogram);
    
    // Draw histogram bars
    const barWidth = width / histogram.length;
    
    ctx.fillStyle = color;
    for (let i = 0; i < histogram.length; i++) {
      const barHeight = (histogram[i] / maxValue) * chartHeight;
      ctx.fillRect(i * barWidth, chartHeight - barHeight, barWidth, barHeight);
    }
    
    // Draw threshold line if provided
    if (threshold !== undefined && threshold >= 0 && threshold <= 255) {
      ctx.strokeStyle = '#ff0000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const thresholdX = threshold * barWidth;
      ctx.moveTo(thresholdX, 0);
      ctx.lineTo(thresholdX, chartHeight);
      ctx.stroke();
      
      // Draw threshold label
      ctx.fillStyle = '#ff0000';
      ctx.font = '8px Arial';
      ctx.textAlign = 'center';
      ctx.fillText(`T: ${threshold}`, thresholdX, 10);
    }
    
    // Draw x-axis labels
    ctx.fillStyle = '#333333';
    ctx.font = '8px Arial';
    ctx.textAlign = 'center';
    
    // Draw labels at regular intervals
    const labelInterval = Math.ceil(histogram.length / 10); // Show about 10 labels
    for (let i = 0; i < histogram.length; i += labelInterval) {
      const x = i * barWidth + barWidth / 2;
      const y = chartHeight + 15;
      ctx.fillText(i.toString(), x, y);
    }
    
    // Draw first and last labels with padding
    ctx.fillText('0', barWidth / 2, chartHeight + 15);
    ctx.fillText('255', (histogram.length - 1) * barWidth + barWidth / 2, chartHeight + 15);
  }, []);

  // Draw RGB histogram
  const drawRGBHistogram = useCallback((canvas: HTMLCanvasElement, rgbHistogram: RGBHistogram) => {
    const ctx = canvas.getContext('2d')!;
    const width = canvas.width;
    const height = canvas.height;
    
    // Reserve space for x-axis labels
    const labelHeight = 25;
    const chartHeight = height - labelHeight;
    
    // Clear canvas
    ctx.clearRect(0, 0, width, height);
    
    // Find max value for normalization
    const maxValue = Math.max(
      ...rgbHistogram.r,
      ...rgbHistogram.g,
      ...rgbHistogram.b
    );
    
    // Draw each channel with transparency
    const barWidth = width / 256;
    
    // Red channel
    ctx.fillStyle = 'rgba(255, 0, 0, 0.5)';
    for (let i = 0; i < 256; i++) {
      const barHeight = (rgbHistogram.r[i] / maxValue) * chartHeight;
      ctx.fillRect(i * barWidth, chartHeight - barHeight, barWidth, barHeight);
    }
    
    // Green channel
    ctx.fillStyle = 'rgba(0, 255, 0, 0.5)';
    for (let i = 0; i < 256; i++) {
      const barHeight = (rgbHistogram.g[i] / maxValue) * chartHeight;
      ctx.fillRect(i * barWidth, chartHeight - barHeight, barWidth, barHeight);
    }
    
    // Blue channel
    ctx.fillStyle = 'rgba(0, 0, 255, 0.5)';
    for (let i = 0; i < 256; i++) {
      const barHeight = (rgbHistogram.b[i] / maxValue) * chartHeight;
      ctx.fillRect(i * barWidth, chartHeight - barHeight, barWidth, barHeight);
    }
    
    // Draw x-axis labels
    ctx.fillStyle = '#333333';
    ctx.font = '8px Arial';
    ctx.textAlign = 'center';
    
    // Draw labels at regular intervals
    const labelInterval = Math.ceil(256 / 10); // Show about 10 labels
    for (let i = 0; i < 256; i += labelInterval) {
      const x = i * barWidth + barWidth / 2;
      const y = chartHeight + 15;
      ctx.fillText(i.toString(), x, y);
    }
    
    // Draw first and last labels with padding
    ctx.fillText('0', barWidth / 2, chartHeight + 15);
    ctx.fillText('255', 255 * barWidth + barWidth / 2, chartHeight + 15);
  }, []);

  if (!imageSrc) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Histogram Analysis</CardTitle>
          <CardDescription>
            Upload an image to analyze histograms and apply equalization
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-center text-muted-foreground py-8">
            No image data available. Please upload an image to see histogram analysis.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* RGB Histogram */}
      <Card>
        <CardHeader>
          <CardTitle>RGB Histogram</CardTitle>
          <CardDescription>
            Distribution of RGB values in the image
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex justify-center">
            <div className="w-full max-w-2xl">
              <div className="border rounded p-2 bg-white">
                <canvas
                  ref={(canvas) => {
                    if (canvas && originalHistogram) {
                      canvas.width = 400;
                      canvas.height = 200;
                      drawRGBHistogram(canvas, originalHistogram.rgb);
                    }
                  }}
                  className="w-full h-auto"
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Greyscale Histogram */}
      <Card>
        <CardHeader>
          <CardTitle>Greyscale Histogram</CardTitle>
          <CardDescription>
            Distribution of greyscale values in the image
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 items-center mb-4">
            <label htmlFor="equalization-type" className="text-sm font-medium">Equalization Type:</label>
            <select
              id="equalization-type"
              value={equalizationType}
              onChange={(e) => setEqualizationType(e.target.value as 'uniform' | 'gaussian')}
              className="border rounded px-3 py-2"
              disabled={isProcessing}
            >
              <option value="uniform">Uniform</option>
              <option value="gaussian">Gaussian</option>
            </select>
            {isProcessing && (
              <div className="flex items-center gap-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                <span className="text-sm text-muted-foreground">Processing...</span>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <h4 className="text-md font-medium mb-2">Original Greyscale Histogram</h4>
              <div className="border rounded p-2 bg-white">
                <canvas
                  ref={(canvas) => {
                    if (canvas && originalHistogram) {
                      canvas.width = 400;
                      canvas.height = 225; // Increased height to accommodate labels
                      drawHistogram(canvas, originalHistogram.greyscale, '#666666', thresholdInfo?.threshold);
                    }
                  }}
                  className="w-full h-auto"
                />
              </div>
              {(thresholdInfo || originalStats) && (
                <div className="mt-2 p-2 bg-blue-50 rounded text-sm">
                  <p className="font-medium">Histogram Information:</p>
                  {thresholdInfo && (
                    <>
                      <p>Threshold Value: <span className="font-bold">{thresholdInfo.threshold}</span></p>
                      <p>Peak 1: <span className="font-bold">{thresholdInfo.peaks[0]?.value || 'N/A'}</span> (Count: {thresholdInfo.peaks[0]?.count || 0})</p>
                      <p>Peak 2: <span className="font-bold">{thresholdInfo.peaks[1]?.value || 'N/A'}</span> (Count: {thresholdInfo.peaks[1]?.count || 0})</p>
                    </>
                  )}
                  {originalStats && (
                    <>
                      <p>Mean: <span className="font-bold">{originalStats.mean.toFixed(2)}</span></p>
                      <p>Standard Deviation: <span className="font-bold">{originalStats.standardDeviation.toFixed(2)}</span></p>
                    </>
                  )}
                </div>
              )}
            </div>
            <div>
              <h4 className="text-md font-medium mb-2">Equalized Greyscale Histogram</h4>
              <div className="border rounded p-2 bg-white">
                <canvas
                  ref={(canvas) => {
                    if (canvas && equalizedHistogram) {
                      canvas.width = 400;
                      canvas.height = 220; // Increased height to accommodate labels
                      drawHistogram(canvas, equalizedHistogram.greyscale, '#666666');
                    }
                  }}
                  className="w-full h-auto"
                />
              </div>
              {equalizedStats && (
                <div className="mt-2 p-2 bg-green-50 rounded text-sm">
                  <p className="font-medium">Equalized Image Statistics:</p>
                  <p>Mean: <span className="font-bold">{equalizedStats.mean.toFixed(2)}</span></p>
                  <p>Standard Deviation: <span className="font-bold">{equalizedStats.standardDeviation.toFixed(2)}</span></p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Histogram Detail Table */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>Histogram Detail Table</CardTitle>
              <CardDescription>
                Detailed histogram values for each intensity level (0-255)
              </CardDescription>
            </div>
            <button
              onClick={() => setShowDetailTable(!showDetailTable)}
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
            >
              {showDetailTable ? 'Hide Table' : 'Show Table'}
            </button>
          </div>
        </CardHeader>
        {showDetailTable && (
          <CardContent>
            <div className="mb-4 text-sm text-gray-600">
              <p>Table shows the count of cells at each intensity level (0-255) for the original and equalized images.</p>
            </div>
            <div className="overflow-x-auto max-h-96 overflow-y-auto">
              <table className="min-w-full border-collapse border border-gray-300 text-sm">
                <thead className="sticky top-0 bg-gray-100">
                  <tr>
                    <th className="border border-gray-300 px-4 py-2 text-left">Intensity</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">Original Count</th>
                    <th className="border border-gray-300 px-4 py-2 text-left">After Equalization Count</th>
                  </tr>
                </thead>
                <tbody>
                  {originalHistogram && equalizedHistogram &&
                    Array.from({ length: 256 }, (_, i) => {
                      const originalMax = Math.max(...originalHistogram.greyscale);
                      const equalizedMax = Math.max(...equalizedHistogram.greyscale);
                      const isOriginalMax = originalHistogram.greyscale[i] === originalMax;
                      const isEqualizedMax = equalizedHistogram.greyscale[i] === equalizedMax;
                      
                      return (
                        <tr
                          key={i}
                          className={`
                            ${i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}
                            ${isOriginalMax ? 'bg-blue-100' : ''}
                            ${isEqualizedMax ? 'bg-green-100' : ''}
                            hover:bg-gray-100
                          `}
                        >
                          <td className="border border-gray-300 px-4 py-2 font-medium">{i}</td>
                          <td className={`border border-gray-300 px-4 py-2 ${isOriginalMax ? 'font-bold text-blue-700' : ''}`}>
                            {originalHistogram.greyscale[i] || 0}
                          </td>
                          <td className={`border border-gray-300 px-4 py-2 ${isEqualizedMax ? 'font-bold text-green-700' : ''}`}>
                            {equalizedHistogram.greyscale[i] || 0}
                          </td>
                        </tr>
                      );
                    })
                  }
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex gap-4 text-sm">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-blue-100 border border-gray-300"></div>
                <span>Original Max Value</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 bg-green-100 border border-gray-300"></div>
                <span>Equalized Max Value</span>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* Image Comparison */}
      <Card>
        <CardHeader>
          <CardTitle>Image Comparison</CardTitle>
          <CardDescription>
            Comparison of original, equalized, and binary images
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-4">
            <div>
              <h4 className="text-md font-medium mb-2">Original RGB Image</h4>
              <div className="border rounded p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {filteredImageSrc && <img src={filteredImageSrc} alt="Original RGB" className="w-full h-auto rounded" />}
              </div>
            </div>
            <div>
              <h4 className="text-md font-medium mb-2">Original Greyscale Image</h4>
              <div className="border rounded p-2">
                {originalGreyscaleImage && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={originalGreyscaleImage} alt="Original Greyscale" className="w-full h-auto rounded" />
                )}
              </div>
            </div>
            <div>
              <h4 className="text-md font-medium mb-2">Equalized Greyscale Image</h4>
              <div className="border rounded p-2">
                {equalizedGreyscaleImage && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={equalizedGreyscaleImage} alt="Equalized Greyscale" className="w-full h-auto rounded" />
                )}
              </div>
            </div>
            <div>
              <h4 className="text-md font-medium mb-2">Binary Image (Threshold: {thresholdInfo?.threshold || 'N/A'})</h4>
              <div className="border rounded p-2">
                {binaryImage && (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={binaryImage} alt="Binary" className="w-full h-auto rounded" />
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}