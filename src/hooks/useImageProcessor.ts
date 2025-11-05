import { useCallback, useRef } from 'react';

interface ProcessOptions {
  brightness?: number;
  imageMode?: 'normal' | 'greyscale' | 'binary';
  operation?: 'and' | 'or' | 'xor' | 'nor' | 'add';
  threshold?: number;
  onProgress?: (progress: number) => void;
}

export const useImageProcessor = () => {
  const workerRef = useRef<Worker | null>(null);
  const cacheRef = useRef<Map<string, ImageData>>(new Map());

  // Initialize worker on first use
  const getWorker = useCallback(() => {
    if (!workerRef.current) {
      workerRef.current = new Worker('/image-processor.worker.js');
    }
    return workerRef.current;
  }, []);

  // Generate cache key for operations
  const getCacheKey = useCallback((operation: string, params: Record<string, unknown>) => {
    return `${operation}_${JSON.stringify(params)}`;
  }, []);

  // Apply filter using Web Worker with caching
  const applyFilter = useCallback((
    imageData: ImageData,
    options: ProcessOptions = {}
  ): Promise<ImageData> => {
    return new Promise((resolve, reject) => {
      const { brightness = 100, imageMode = 'normal' } = options;
      
      // Check cache first
      const cacheKey = getCacheKey('filter', { brightness, imageMode, dataHash: hashImageData(imageData) });
      if (cacheRef.current.has(cacheKey)) {
        resolve(cacheRef.current.get(cacheKey) as ImageData);
        return;
      }

      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'FILTER_COMPLETE') {
          const result = new ImageData(
            e.data.result,
            imageData.width,
            imageData.height
          );
          
          // Cache the result
          cacheRef.current.set(cacheKey, result);
          
          worker.removeEventListener('message', handleMessage);
          resolve(result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'APPLY_FILTER',
        data: { imageData, brightness, imageMode }
      });
    });
  }, [getWorker, getCacheKey]);

  // Combine images using Web Worker with caching
  const combineImages = useCallback((
    imageData1: ImageData,
    imageData2: ImageData,
    operation: 'and' | 'or' | 'xor' | 'nor' | 'add' | 'subtract' | 'multiply' | 'divide' | 'difference' | 'min' | 'max' | 'average' | 'screen' | 'overlay' = 'add'
  ): Promise<ImageData> => {
    return new Promise((resolve, reject) => {
      // Check cache first
      const cacheKey = getCacheKey('combine', { 
        operation, 
        dataHash1: hashImageData(imageData1),
        dataHash2: hashImageData(imageData2)
      });
      
      if (cacheRef.current.has(cacheKey)) {
        resolve(cacheRef.current.get(cacheKey) as ImageData);
        return;
      }

      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'COMBINE_COMPLETE') {
          const result = new ImageData(
            e.data.result,
            imageData1.width,
            imageData1.height
          );
          
          // Cache the result
          cacheRef.current.set(cacheKey, result);
          
          worker.removeEventListener('message', handleMessage);
          resolve(result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'COMBINE_IMAGES',
        data: { imageData1, imageData2, operation }
      });
    });
  }, [getWorker, getCacheKey]);

  // Extract RGB grid using Web Worker with progress tracking
  const extractRgbGrid = useCallback((
    imageData: ImageData,
    onProgress?: (progress: number) => void
  ): Promise<number[][][]> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'RGB_PROGRESS') {
          onProgress?.(e.data.progress);
        } else if (e.data.type === 'RGB_COMPLETE') {
          worker.removeEventListener('message', handleMessage);
          resolve(e.data.result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'EXTRACT_RGB_GRID',
        data: { 
          imageData, 
          width: imageData.width, 
          height: imageData.height 
        }
      });
    });
  }, [getWorker]);

  // Calculate histogram using Web Worker
  const calculateHistogram = useCallback((
    imageData: ImageData
  ): Promise<{ rgb: { r: number[], g: number[], b: number[] }, greyscale: number[] }> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'HISTOGRAM_COMPLETE') {
          worker.removeEventListener('message', handleMessage);
          resolve(e.data.result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'CALCULATE_HISTOGRAM',
        data: { imageData }
      });
    });
  }, [getWorker]);

  // Apply histogram equalization using Web Worker
  const applyHistogramEqualization = useCallback((
    imageData: ImageData,
    type: 'uniform' | 'gaussian' = 'uniform'
  ): Promise<{ imageData: ImageData, lookupTable: number[] }> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'EQUALIZATION_TYPED_COMPLETE') {
          const result = new ImageData(
            new Uint8ClampedArray(e.data.result.imageData),
            imageData.width,
            imageData.height
          );
          worker.removeEventListener('message', handleMessage);
          resolve({
            imageData: result,
            lookupTable: e.data.result.lookupTable
          });
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'HISTOGRAM_EQUALIZATION_TYPED',
        data: { imageData, type }
      });
    });
  }, [getWorker]);

  // Find threshold using Web Worker
  const findThreshold = useCallback((
    imageData: ImageData
  ): Promise<{ threshold: number, peaks: { value: number, count: number }[] }> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'THRESHOLD_COMPLETE') {
          worker.removeEventListener('message', handleMessage);
          resolve(e.data.result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'FIND_THRESHOLD',
        data: { imageData }
      });
    });
  }, [getWorker]);

  // Apply threshold using Web Worker
  const applyThreshold = useCallback((
    imageData: ImageData,
    threshold: number
  ): Promise<ImageData> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'THRESHOLD_APPLIED') {
          const result = new ImageData(
            e.data.result,
            imageData.width,
            imageData.height
          );
          worker.removeEventListener('message', handleMessage);
          resolve(result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'APPLY_THRESHOLD',
        data: { imageData, threshold }
      });
    });
  }, [getWorker]);

  // Calculate statistics using Web Worker
  const calculateStats = useCallback((
    imageData: ImageData
  ): Promise<{ mean: number, standardDeviation: number }> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'STATS_COMPLETE') {
          worker.removeEventListener('message', handleMessage);
          resolve(e.data.result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'CALCULATE_STATS',
        data: { imageData }
      });
    });
  }, [getWorker]);

  // Calculate image statistics
  const calculateImageStatistics = useCallback((
    imageData: ImageData
  ): Promise<{
    mean: string;
    stdDev: string;
    skewness: string;
    kurtosis: string;
    entropy: string;
    pearsonCorrelation: string;
    chiSquare: string;
  }> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'IMAGE_STATISTICS_COMPLETE') {
          worker.removeEventListener('message', handleMessage);
          resolve(e.data.result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'CALCULATE_IMAGE_STATISTICS',
        data: { imageData }
      });
    });
  }, [getWorker]);

  // Calculate comparison between two images
  const calculateImageComparison = useCallback((
    imageData1: ImageData,
    imageData2: ImageData
  ): Promise<{
    pearsonCorrelation: string;
    mse: string;
    ssim: string;
    chiSquareDistance: string;
    similarity: string;
  }> => {
    return new Promise((resolve, reject) => {
      const worker = getWorker();
      
      const handleMessage = (e: MessageEvent) => {
        if (e.data.type === 'IMAGE_COMPARISON_COMPLETE') {
          worker.removeEventListener('message', handleMessage);
          resolve(e.data.result);
        } else if (e.data.error) {
          worker.removeEventListener('message', handleMessage);
          reject(new Error(e.data.error));
        }
      };

      worker.addEventListener('message', handleMessage);
      worker.postMessage({
        type: 'CALCULATE_IMAGE_COMPARISON',
        data: { imageData1, imageData2 }
      });
    });
  }, [getWorker]);

  // Clear cache
  const clearCache = useCallback(() => {
    cacheRef.current.clear();
  }, []);

  // Cleanup worker on unmount
  const cleanup = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
  }, []);

  return {
    applyFilter,
    combineImages,
    extractRgbGrid,
    calculateHistogram,
    applyHistogramEqualization,
    findThreshold,
    applyThreshold,
    calculateStats,
    calculateImageStatistics,
    calculateImageComparison,
    clearCache,
    cleanup
  };
};

// Simple hash function for ImageData (for caching)
function hashImageData(imageData: ImageData): string {
  const data = imageData.data;
  let hash = 0;
  
  // Sample every 100th pixel for faster hashing
  for (let i = 0; i < data.length; i += 400) {
    hash = ((hash << 5) - hash) + data[i];
    hash = hash & hash; // Convert to 32-bit integer
  }
  
  return hash.toString(36);
}