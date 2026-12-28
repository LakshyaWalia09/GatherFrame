export const cropStageSize = 720;

const clamp = (value,min,max) => Math.min(max,Math.max(min,value));

export function photoLayout(width,height) {
  const scale = cropStageSize / Math.max(width,height);
  const w = width*scale;
  const h = height*scale;
  return { left:(cropStageSize-w)/2,top:(cropStageSize-h)/2,width:w,height:h,scale };
}

export function cropBounds(layout,selection) {
  const size = Math.min(layout.width,layout.height)*selection.size/100;
  return {
    x:clamp(selection.x-size/2,layout.left,layout.left+layout.width-size),
    y:clamp(selection.y-size/2,layout.top,layout.top+layout.height-size),
    size,
  };
}

export function clampSelection(layout,selection) {
  const {x,y,size} = cropBounds(layout,selection);
  return { ...selection,x:x+size/2,y:y+size/2 };
}

export async function encodeCrop(image,layout,selection) {
  const { x,y,size } = cropBounds(layout,selection);
  const side = size/layout.scale;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  // Keep all 20 references below the 8 MiB search request limit.
  for (const [max,quality] of [[1200,.9],[1024,.8],[768,.72],[512,.62]]) {
    canvas.width = canvas.height = Math.min(max,Math.round(side));
    context.fillStyle = '#fff';
    context.fillRect(0,0,canvas.width,canvas.height);
    context.drawImage(image,(x-layout.left)/layout.scale,(y-layout.top)/layout.scale,
      side,side,0,0,canvas.width,canvas.height);
    const blob = await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));
    if (blob && blob.size <= 400*1024) return blob;
  }
  throw new Error('Couldn’t save this crop. Try a smaller area or choose another photo.');
}

export function assessLighting(image, layout, selection) {
  const { x, y, size } = cropBounds(layout, selection);
  const sampleSize = 96;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = sampleSize;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  const side = size / layout.scale;
  context.drawImage(
    image,
    (x - layout.left) / layout.scale,
    (y - layout.top) / layout.scale,
    side,
    side,
    0,
    0,
    sampleSize,
    sampleSize,
  );
  // Measure the center 70% where the face sits to match server validation.
  const margin = Math.floor(sampleSize * 0.15);
  const span = sampleSize - margin * 2;
  const { data } = context.getImageData(margin, margin, span, span);
  const pixels = span * span;
  let sum = 0;
  let sumSq = 0;
  let clippedHigh = 0;
  for (let i = 0; i < data.length; i += 4) {
    const luma = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    sum += luma;
    sumSq += luma * luma;
    if (luma >= 248) clippedHigh++;
  }
  const mean = sum / pixels;
  const variance = Math.max(0, sumSq / pixels - mean * mean);
  const std = Math.sqrt(variance);
  if (mean < 65) {
    return { ok: false, mean, std, reason: 'Too dark — choose a photo with brighter lighting on your face.' };
  }
  if (mean > 215 || clippedHigh / pixels > 0.35) {
    return { ok: false, mean, std, reason: 'Too bright or washed out — avoid harsh glare or direct flash.' };
  }
  if (std < 24) {
    return { ok: false, mean, std, reason: 'Lighting looks flat or hazy — choose a clearer, well-lit photo.' };
  }
  return { ok: true, mean, std, reason: 'Good lighting' };
}

export async function hashFile(file) {
  if (!globalThis.crypto?.subtle) {
    return `meta:${file.name}:${file.size}:${file.lastModified}`;
  }
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
