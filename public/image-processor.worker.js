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