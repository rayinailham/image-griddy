// Web Worker for image processing operations
self.onmessage = function(e) {
  const { type, data } = e.data;
  
  switch (type) {
    case 'APPLY_FILTER':
      applyFilter(data);
      break;
    case 'COMBINE_IMAGES':
      combineImages(data);
      break;
    case 'EXTRACT_RGB_GRID':
      extractRgbGrid(data);
      break;
    case 'CALCULATE_HISTOGRAM':
      calculateHistogram(data);
      break;
    case 'FIND_THRESHOLD':
      findThreshold(data);
      break;
    case 'APPLY_THRESHOLD':
      applyThreshold(data);
      break;
    case 'HISTOGRAM_EQUALIZATION':
      histogramEqualization(data);
      break;
    case 'HISTOGRAM_EQUALIZATION_TYPED':
      histogramEqualizationTyped(data);
      break;
    case 'CALCULATE_STATS':
      calculateStats(data);
      break;
    case 'CALCULATE_ADVANCED_STATS':
      calculateAdvancedStats(data);
      break;
    case 'CALCULATE_IMAGE_COMPARISON':
      calculateImageComparison(data);
      break;
    default:
      self.postMessage({ error: 'Unknown operation type' });
  }
};

function applyFilter({ imageData, brightness, imageMode }) {
  const data = imageData.data;
  const result = new Uint8ClampedArray(data);
  
  // Process in chunks for better performance
  const chunkSize = 10000; // Process 10k pixels at a time
  const totalPixels = data.length / 4;
  
  for (let chunk = 0; chunk < totalPixels; chunk += chunkSize) {
    const end = Math.min(chunk + chunkSize, totalPixels);
    
    for (let i = chunk * 4; i < end * 4; i += 4) {
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];
      
      // Apply brightness
      const brightnessFactor = brightness / 100;
      r = Math.min(255, r * brightnessFactor);
      g = Math.min(255, g * brightnessFactor);
      b = Math.min(255, b * brightnessFactor);
      
      if (imageMode === 'greyscale') {
        const grey = (r + g + b) / 3;
        r = g = b = grey;
      } else if (imageMode === 'binary') {
        const grey = (r + g + b) / 3;
        const binary = grey > 128 ? 255 : 0;
        r = g = b = binary;
      }
      
      result[i] = r;
      result[i + 1] = g;
      result[i + 2] = b;
      result[i + 3] = data[i + 3]; // Alpha channel
    }
    
    // Yield control to browser periodically
    if (chunk % (chunkSize * 10) === 0) {
      setTimeout(() => {}, 0);
    }
  }
  
  self.postMessage({ 
    type: 'FILTER_COMPLETE',
    result: result 
  });
}

function combineImages({ imageData1, imageData2, operation }) {
  const data1 = imageData1.data;
  const data2 = imageData2.data;
  const result = new Uint8ClampedArray(data1.length);
  
  const chunkSize = 10000;
  const totalPixels = data1.length / 4;
  
  for (let chunk = 0; chunk < totalPixels; chunk += chunkSize) {
    const end = Math.min(chunk + chunkSize, totalPixels);
    
    for (let i = chunk * 4; i < end * 4; i += 4) {
      const r1 = data1[i];
      const g1 = data1[i + 1];
      const b1 = data1[i + 2];
      
      const r2 = data2[i];
      const g2 = data2[i + 1];
      const b2 = data2[i + 2];
      
      let r, g, b;
      
      switch (operation) {
        case 'and':
          r = r1 & r2;
          g = g1 & g2;
          b = b1 & b2;
          break;
        case 'or':
          r = r1 | r2;
          g = g1 | g2;
          b = b1 | b2;
          break;
        case 'xor':
          r = r1 ^ r2;
          g = g1 ^ g2;
          b = b1 ^ b2;
          break;
        case 'nor':
          r = (~(r1 | r2)) & 255;
          g = (~(g1 | g2)) & 255;
          b = (~(b1 | b2)) & 255;
          break;
        case 'add':
          r = Math.min(255, r1 + r2);
          g = Math.min(255, g1 + g2);
          b = Math.min(255, b1 + b2);
          break;
        case 'subtract':
          r = Math.max(0, r1 - r2);
          g = Math.max(0, g1 - g2);
          b = Math.max(0, b1 - b2);
          break;
        case 'multiply':
          r = Math.min(255, (r1 * r2) / 255);
          g = Math.min(255, (g1 * g2) / 255);
          b = Math.min(255, (b1 * b2) / 255);
          break;
        case 'divide':
          r = r2 !== 0 ? Math.min(255, (r1 / r2) * 255) : 0;
          g = r2 !== 0 ? Math.min(255, (g1 / g2) * 255) : 0;
          b = r2 !== 0 ? Math.min(255, (b1 / b2) * 255) : 0;
          break;
        case 'difference':
          r = Math.abs(r1 - r2);
          g = Math.abs(g1 - g2);
          b = Math.abs(b1 - b2);
          break;
        case 'min':
          r = Math.min(r1, r2);
          g = Math.min(g1, g2);
          b = Math.min(b1, b2);
          break;
        case 'max':
          r = Math.max(r1, r2);
          g = Math.max(g1, g2);
          b = Math.max(b1, b2);
          break;
        case 'average':
          r = (r1 + r2) / 2;
          g = (g1 + g2) / 2;
          b = (b1 + b2) / 2;
          break;
        case 'screen':
          r = 255 - ((255 - r1) * (255 - r2)) / 255;
          g = 255 - ((255 - g1) * (255 - g2)) / 255;
          b = 255 - ((255 - b1) * (255 - b2)) / 255;
          break;
        case 'overlay':
          r = r1 < 128 ? (2 * r1 * r2) / 255 : 255 - (2 * (255 - r1) * (255 - r2)) / 255;
          g = g1 < 128 ? (2 * g1 * g2) / 255 : 255 - (2 * (255 - g1) * (255 - g2)) / 255;
          b = b1 < 128 ? (2 * b1 * b2) / 255 : 255 - (2 * (255 - b1) * (255 - b2)) / 255;
          break;
        default:
          r = r1;
          g = g1;
          b = b1;
      }
      
      result[i] = Math.round(r);
      result[i + 1] = Math.round(g);
      result[i + 2] = Math.round(b);
      result[i + 3] = 255; // Alpha
    }
    
    if (chunk % (chunkSize * 10) === 0) {
      setTimeout(() => {}, 0);
    }
  }
  
  self.postMessage({
    type: 'COMBINE_COMPLETE',
    result: result
  });
}

function extractRgbGrid({ imageData, width, height }) {
  const data = imageData.data;
  const grid = [];
  
  // Process in chunks to avoid blocking
  const chunkSize = 100; // Process 100 rows at a time
  
  for (let chunk = 0; chunk < height; chunk += chunkSize) {
    const end = Math.min(chunk + chunkSize, height);
    
    for (let y = chunk; y < end; y++) {
      const row = [];
      for (let x = 0; x < width; x++) {
        const index = (y * width + x) * 4;
        const r = data[index];
        const g = data[index + 1];
        const b = data[index + 2];
        row.push([r, g, b]);
      }
      grid.push(row);
    }
    
    // Send progress update
    self.postMessage({
      type: 'RGB_PROGRESS',
      progress: Math.min(end, height) / height
    });
    
    // Yield control periodically
    if (chunk % (chunkSize * 5) === 0) {
      setTimeout(() => {}, 0);
    }
  }
  
  self.postMessage({
    type: 'RGB_COMPLETE',
    result: grid
  });
}

function calculateHistogram({ imageData }) {
  const data = imageData.data;
  const rgbHistogram = {
    r: new Array(256).fill(0),
    g: new Array(256).fill(0),
    b: new Array(256).fill(0)
  };
  const greyscaleHistogram = new Array(256).fill(0);
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    rgbHistogram.r[r]++;
    rgbHistogram.g[g]++;
    rgbHistogram.b[b]++;
    
    const grey = Math.round((r + g + b) / 3);
    greyscaleHistogram[grey]++;
  }
  
  self.postMessage({
    type: 'HISTOGRAM_COMPLETE',
    result: {
      rgb: rgbHistogram,
      greyscale: greyscaleHistogram
    }
  });
}

function findThreshold({ imageData }) {
  const data = imageData.data;
  const histogram = new Array(256).fill(0);
  
  // Calculate greyscale histogram
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = Math.round((r + g + b) / 3);
    histogram[grey]++;
  }
  
  // Find two peaks using simple peak detection
  const peaks = [];
  for (let i = 1; i < 255; i++) {
    if (histogram[i] > histogram[i-1] && histogram[i] > histogram[i+1]) {
      peaks.push({ value: i, count: histogram[i] });
    }
  }
  
  // Sort peaks by count and take top 2
  peaks.sort((a, b) => b.count - a.count);
  const topPeaks = peaks.slice(0, 2);
  
  // Calculate threshold as midpoint between two peaks
  let threshold = 128; // default
  if (topPeaks.length === 2) {
    threshold = Math.round((topPeaks[0].value + topPeaks[1].value) / 2);
  } else if (topPeaks.length === 1) {
    threshold = topPeaks[0].value;
  }
  
  self.postMessage({
    type: 'THRESHOLD_COMPLETE',
    result: {
      threshold,
      peaks: topPeaks
    }
  });
}

function applyThreshold({ imageData, threshold }) {
  const data = imageData.data;
  const result = new Uint8ClampedArray(data);
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = (r + g + b) / 3;
    const binary = grey > threshold ? 255 : 0;
    
    result[i] = binary;
    result[i + 1] = binary;
    result[i + 2] = binary;
    result[i + 3] = data[i + 3]; // Alpha
  }
  
  self.postMessage({
    type: 'THRESHOLD_APPLIED',
    result: result
  });
}

function histogramEqualization({ imageData }) {
  const data = imageData.data;
  const result = new Uint8ClampedArray(data);
  
  // Calculate histogram for greyscale
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = Math.round((r + g + b) / 3);
    histogram[grey]++;
  }
  
  // Calculate cumulative distribution function (CDF)
  const cdf = new Array(256).fill(0);
  cdf[0] = histogram[0];
  for (let i = 1; i < 256; i++) {
    cdf[i] = cdf[i - 1] + histogram[i];
  }
  
  // Normalize CDF to 0-255 range
  const cdfMin = cdf.find(val => val > 0) || 1;
  const pixelCount = data.length / 4;
  const lookupTable = new Array(256).fill(0);
  
  for (let i = 0; i < 256; i++) {
    lookupTable[i] = Math.round(((cdf[i] - cdfMin) / (pixelCount - cdfMin)) * 255);
  }
  
  // Apply equalization
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = Math.round((r + g + b) / 3);
    const equalizedValue = lookupTable[grey];
    
    result[i] = equalizedValue;
    result[i + 1] = equalizedValue;
    result[i + 2] = equalizedValue;
    result[i + 3] = data[i + 3]; // Alpha
  }
  
  self.postMessage({
    type: 'EQUALIZATION_COMPLETE',
    result: {
      imageData: result,
      lookupTable
    }
  });
}

function histogramEqualizationTyped({ imageData, type = 'uniform' }) {
  const data = imageData.data;
  const result = new Uint8ClampedArray(data);
  
  // Convert to greyscale first
  const greyData = new Array(data.length / 4);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    greyData[i / 4] = Math.round((r + g + b) / 3);
  }
  
  // Calculate histogram for greyscale
  const histogram = new Array(256).fill(0);
  for (let i = 0; i < greyData.length; i++) {
    histogram[greyData[i]]++;
  }
  
  let lookupTable = new Array(256).fill(0);
  
  switch (type) {
    case 'uniform':
      // Uniform equalization (standard histogram equalization)
      const cdf = new Array(256).fill(0);
      cdf[0] = histogram[0];
      for (let i = 1; i < 256; i++) {
        cdf[i] = cdf[i - 1] + histogram[i];
      }
      
      const cdfMin = cdf.find(val => val > 0) || 1;
      const pixelCount = greyData.length;
      
      for (let i = 0; i < 256; i++) {
        lookupTable[i] = Math.round(((cdf[i] - cdfMin) / (pixelCount - cdfMin)) * 255);
      }
      break;
      
    case 'gaussian':
      // Gaussian-like distribution
      const mean = greyData.reduce((sum, val) => sum + val, 0) / greyData.length;
      const stdDev = Math.sqrt(greyData.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / greyData.length);
      
      for (let i = 0; i < 256; i++) {
        // Map to Gaussian distribution using error function approximation
        const normalized = (i - mean) / (stdDev * Math.sqrt(2));
        const gaussianValue = 0.5 * (1 + erf(normalized));
        lookupTable[i] = Math.round(gaussianValue * 255);
      }
      break;
      
    case 'exponential':
      // Exponential distribution
      const cdfExp = new Array(256).fill(0);
      cdfExp[0] = histogram[0];
      for (let i = 1; i < 256; i++) {
        cdfExp[i] = cdfExp[i - 1] + histogram[i];
      }
      
      const cdfMinExp = cdfExp.find(val => val > 0) || 1;
      const pixelCountExp = greyData.length;
      
      for (let i = 0; i < 256; i++) {
        const normalized = (cdfExp[i] - cdfMinExp) / (pixelCountExp - cdfMinExp);
        // Apply exponential transformation
        const expValue = 1 - Math.exp(-5 * normalized); // Adjust 5 for intensity
        lookupTable[i] = Math.round(expValue * 255);
      }
      break;
      
    case 'sigmoid':
      // Sigmoid function
      const cdfSig = new Array(256).fill(0);
      cdfSig[0] = histogram[0];
      for (let i = 1; i < 256; i++) {
        cdfSig[i] = cdfSig[i - 1] + histogram[i];
      }
      
      const cdfMinSig = cdfSig.find(val => val > 0) || 1;
      const pixelCountSig = greyData.length;
      
      for (let i = 0; i < 256; i++) {
        const normalized = (cdfSig[i] - cdfMinSig) / (pixelCountSig - cdfMinSig);
        // Apply sigmoid function (logistic curve)
        const sigmoidValue = 1 / (1 + Math.exp(-10 * (normalized - 0.5))); // Adjust 10 for steepness
        lookupTable[i] = Math.round(sigmoidValue * 255);
      }
      break;
      
    case 'laplacian':
      // Laplacian-like distribution (emphasizes edges)
      const cdfLap = new Array(256).fill(0);
      cdfLap[0] = histogram[0];
      for (let i = 1; i < 256; i++) {
        cdfLap[i] = cdfLap[i - 1] + histogram[i];
      }
      
      const cdfMinLap = cdfLap.find(val => val > 0) || 1;
      const pixelCountLap = greyData.length;
      
      for (let i = 0; i < 256; i++) {
        const normalized = (cdfLap[i] - cdfMinLap) / (pixelCountLap - cdfMinLap);
        // Apply Laplacian-like transformation (emphasizes middle values)
        const laplacianValue = normalized < 0.5
          ? 2 * normalized * normalized
          : 1 - 2 * Math.pow(1 - normalized, 2);
        lookupTable[i] = Math.round(laplacianValue * 255);
      }
      break;
      
    default:
      // Default to uniform
      return histogramEqualization({ imageData });
  }
  
  // Apply equalization
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = Math.round((r + g + b) / 3);
    const equalizedValue = lookupTable[grey];
    
    result[i] = equalizedValue;
    result[i + 1] = equalizedValue;
    result[i + 2] = equalizedValue;
    result[i + 3] = data[i + 3]; // Alpha
  }
  
  self.postMessage({
    type: 'EQUALIZATION_TYPED_COMPLETE',
    result: {
      imageData: result,
      lookupTable,
      type
    }
  });
}

// Error function approximation for Gaussian distribution
function erf(x) {
  // Abramowitz and Stegun formula 7.1.26
  const a1 =  0.254829592;
  const a2 = -0.284496736;
  const a3 =  1.421413741;
  const a4 = -1.453152027;
  const a5 =  1.061405429;
  const p  =  0.3275911;

  const sign = x < 0 ? -1 : 1;
  x = Math.abs(x);

  const t = 1.0 / (1.0 + p * x);
  const y = 1.0 - (((((a5 * t + a4) * t) + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);

  return sign * y;
}

function calculateStats({ imageData }) {
  const data = imageData.data;
  let sum = 0;
  let sumSquared = 0;
  const pixelCount = data.length / 4;
  
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = (r + g + b) / 3;
    sum += grey;
    sumSquared += grey * grey;
  }
  
  const mean = sum / pixelCount;
  const variance = (sumSquared / pixelCount) - (mean * mean);
  const standardDeviation = Math.sqrt(variance);
  
  self.postMessage({
    type: 'STATS_COMPLETE',
    result: {
      mean,
      standardDeviation
    }
  });
}

function calculateAdvancedStats({ imageData }) {
  const data = imageData.data;
  const pixelCount = data.length / 4;
  const greyValues = [];
  
  // Extract greyscale values
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const grey = (r + g + b) / 3;
    greyValues.push(grey);
  }
  
  // Calculate mean
  const mean = greyValues.reduce((sum, val) => sum + val, 0) / pixelCount;
  
  // Calculate standard deviation
  const variance = greyValues.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / pixelCount;
  const stdDev = Math.sqrt(variance);
  
  // Calculate skewness
  const skewness = greyValues.reduce((sum, val) => sum + Math.pow((val - mean) / stdDev, 3), 0) / pixelCount;
  
  // Calculate kurtosis
  const kurtosis = (greyValues.reduce((sum, val) => sum + Math.pow((val - mean) / stdDev, 4), 0) / pixelCount) - 3;
  
  // Calculate entropy
  const histogram = new Array(256).fill(0);
  for (let val of greyValues) {
    histogram[Math.round(val)]++;
  }
  
  let entropy = 0;
  for (let i = 0; i < 256; i++) {
    if (histogram[i] > 0) {
      const probability = histogram[i] / pixelCount;
      entropy -= probability * Math.log2(probability);
    }
  }
  
  self.postMessage({
    type: 'ADVANCED_STATS_COMPLETE',
    result: {
      mean: mean.toFixed(2),
      standardDeviation: stdDev.toFixed(2),
      skewness: skewness.toFixed(4),
      kurtosis: kurtosis.toFixed(4),
      entropy: entropy.toFixed(4)
    }
  });
}

function calculateImageComparison({ imageData1, imageData2 }) {
  const data1 = imageData1.data;
  const data2 = imageData2.data;
  const pixelCount = Math.min(data1.length, data2.length) / 4;
  
  const grey1 = [];
  const grey2 = [];
  
  // Extract greyscale values
  for (let i = 0; i < pixelCount * 4; i += 4) {
    const r1 = data1[i];
    const g1 = data1[i + 1];
    const b1 = data1[i + 2];
    grey1.push((r1 + g1 + b1) / 3);
    
    const r2 = data2[i];
    const g2 = data2[i + 1];
    const b2 = data2[i + 2];
    grey2.push((r2 + g2 + b2) / 3);
  }
  
  // Calculate means
  const mean1 = grey1.reduce((sum, val) => sum + val, 0) / pixelCount;
  const mean2 = grey2.reduce((sum, val) => sum + val, 0) / pixelCount;
  
  // Calculate standard deviations
  const std1 = Math.sqrt(grey1.reduce((sum, val) => sum + Math.pow(val - mean1, 2), 0) / pixelCount);
  const std2 = Math.sqrt(grey2.reduce((sum, val) => sum + Math.pow(val - mean2, 2), 0) / pixelCount);
  
  // Calculate Pearson correlation
  let covariance = 0;
  for (let i = 0; i < pixelCount; i++) {
    covariance += (grey1[i] - mean1) * (grey2[i] - mean2);
  }
  covariance /= pixelCount;
  
  const pearson = (std1 === 0 || std2 === 0) ? 0 : covariance / (std1 * std2);
  
  // Calculate Chi-Square
  let chiSquare = 0;
  for (let i = 0; i < pixelCount; i++) {
    const diff = grey1[i] - grey2[i];
    const sum = grey1[i] + grey2[i];
    if (sum > 0) {
      chiSquare += (diff * diff) / sum;
    }
  }
  
  // Mean Squared Error
  let mse = 0;
  for (let i = 0; i < pixelCount; i++) {
    const diff = grey1[i] - grey2[i];
    mse += diff * diff;
  }
  mse /= pixelCount;
  
  // Peak Signal-to-Noise Ratio
  const psnr = mse === 0 ? 100 : 20 * Math.log10(255 / Math.sqrt(mse));
  
  // Structural Similarity Index (simplified)
  const c1 = 6.5025;
  const c2 = 58.5225;
  const luminance = (2 * mean1 * mean2 + c1) / (mean1 * mean1 + mean2 * mean2 + c1);
  const contrast = (2 * std1 * std2 + c2) / (std1 * std1 + std2 * std2 + c2);
  const structure = covariance / (std1 * std2 + 1e-10);
  const ssim = luminance * contrast * structure;
  
  self.postMessage({
    type: 'IMAGE_COMPARISON_COMPLETE',
    result: {
      pearson: pearson.toFixed(4),
      chiSquare: chiSquare.toFixed(2),
      mse: mse.toFixed(2),
      psnr: psnr.toFixed(2),
      ssim: ssim.toFixed(4)
    }
  });
}