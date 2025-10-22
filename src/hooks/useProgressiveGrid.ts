import { useState, useCallback, useRef, useEffect } from 'react';

interface GridChunk {
  data: number[][][];
  startX: number;
  endX: number;
  startY: number;
  endY: number;
}

export const useProgressiveGrid = (
  fullGrid: number[][][] | null,
  chunkSize: number = 50
) => {
  const [visibleChunks, setVisibleChunks] = useState<GridChunk[]>([]);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [isFullyLoaded, setIsFullyLoaded] = useState(false);
  const processingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Split grid into chunks for progressive loading
  const createGridChunks = useCallback((grid: number[][][]): GridChunk[] => {
    const chunks: GridChunk[] = [];
    const gridSize = grid.length;
    
    for (let y = 0; y < gridSize; y += chunkSize) {
      for (let x = 0; x < gridSize; x += chunkSize) {
        const endX = Math.min(x + chunkSize, gridSize);
        const endY = Math.min(y + chunkSize, gridSize);
        
        const chunk: GridChunk = {
          data: [],
          startX: x,
          endX,
          startY: y,
          endY
        };
        
        // Extract chunk data
        for (let cy = y; cy < endY; cy++) {
          const row = [];
          for (let cx = x; cx < endX; cx++) {
            row.push(grid[cy][cx]);
          }
          chunk.data.push(row);
        }
        
        chunks.push(chunk);
      }
    }
    
    return chunks;
  }, [chunkSize]);

  // Load chunks progressively
  const loadProgressively = useCallback(async (grid: number[][][]) => {
    if (processingRef.current) return;
    
    processingRef.current = true;
    abortControllerRef.current = new AbortController();
    
    const chunks = createGridChunks(grid);
    const totalChunks = chunks.length;
    let loadedChunks = 0;
    
    setVisibleChunks([]);
    setLoadingProgress(0);
    setIsFullyLoaded(false);
    
    // Load chunks in batches with delays to prevent blocking
    const batchSize = 2;
    for (let i = 0; i < totalChunks; i += batchSize) {
      if (abortControllerRef.current?.signal.aborted) {
        break;
      }
      
      const batch = chunks.slice(i, i + batchSize);
      
      // Process batch
      await new Promise<void>((resolve) => {
        setTimeout(() => {
          setVisibleChunks(prev => [...prev, ...batch]);
          loadedChunks += batch.length;
          setLoadingProgress((loadedChunks / totalChunks) * 100);
          resolve();
        }, 10); // Small delay between batches
      });
    }
    
    if (!abortControllerRef.current?.signal.aborted) {
      setIsFullyLoaded(true);
    }
    
    processingRef.current = false;
  }, [createGridChunks]);

  // Cancel ongoing loading
  const cancelLoading = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    processingRef.current = false;
  }, []);

  // Reset and start new loading when grid changes
  useEffect(() => {
    if (fullGrid) {
      cancelLoading();
      loadProgressively(fullGrid);
    }
    
    return () => {
      cancelLoading();
    };
  }, [fullGrid, loadProgressively, cancelLoading]);

  // Get specific cell data from visible chunks
  const getCellData = useCallback((x: number, y: number): number[] | null => {
    for (const chunk of visibleChunks) {
      if (
        x >= chunk.startX && x < chunk.endX &&
        y >= chunk.startY && y < chunk.endY
      ) {
        const localX = x - chunk.startX;
        const localY = y - chunk.startY;
        return chunk.data[localY][localX];
      }
    }
    return null;
  }, [visibleChunks]);

  // Update specific cell in the grid
  const updateCellData = useCallback((x: number, y: number, newRgb: number[]) => {
    if (!fullGrid) return;
    
    // Update the original grid
    fullGrid[y][x] = newRgb;
    
    // Update visible chunks
    setVisibleChunks(prev => prev.map(chunk => {
      if (
        x >= chunk.startX && x < chunk.endX &&
        y >= chunk.startY && y < chunk.endY
      ) {
        const localX = x - chunk.startX;
        const localY = y - chunk.startY;
        const newChunk = { ...chunk };
        newChunk.data = [...chunk.data];
        newChunk.data[localY] = [...chunk.data[localY]];
        newChunk.data[localY][localX] = newRgb;
        return newChunk;
      }
      return chunk;
    }));
  }, [fullGrid]);

  return {
    visibleChunks,
    loadingProgress,
    isFullyLoaded,
    getCellData,
    updateCellData,
    cancelLoading
  };
};