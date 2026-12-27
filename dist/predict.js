import { tensor3d } from '@tensorflow/tfjs';
import sharp from 'sharp';

function stripBase64Prefix(pic) {
  if (typeof pic !== 'string') {
    throw new Error('Expected base64 image string');
  }
  const commaIdx = pic.indexOf(',');
  return pic.startsWith('data:') && commaIdx !== -1
    ? pic.slice(commaIdx + 1)
    : pic;
}

/**
 * Predict from the given base 64 string whether the image is a cat or dog
 * @param {string} pic The base 64 string of an image of 160px x 160px
 * @param {*} model The TF model
 * @returns {{error: boolean, cat: number, dog: number, classification: string}}
 */
export default async function predict(pic, model) {
  const rawBase64 = stripBase64Prefix(pic).trim();
  const b = Buffer.from(rawBase64, 'base64');
  if (b.length === 0) {
    throw new Error('Decoded image buffer is empty');
  }
  // Decode and resize image using sharp
  const data = await sharp(b)
    .resize(160, 160, { fit: 'fill' })
    .removeAlpha() // Ensure 3 channels (RGB)
    .raw()
    .toBuffer();

  if (data.length !== 160 * 160 * 3) {
    throw new Error(`Unexpected raw pixel buffer length: ${data.length}`);
  }

  let ex;
  let p;
  try{
  // Create a tensor from raw pixel data and normalize/expand dimensions
  ex = tensor3d(new Float32Array(data), [160, 160, 3], 'float32').expandDims(0);

  p = model.predict(ex);
  const predictions = Array.from(await p.data())

  // Clean up tensors to prevent memory leaks in Node.js
  ex.dispose();
  p.dispose();
  console.log('predictions', predictions)

  const cat = predictions[0];
  const dog = predictions[1];
  const ret = {
    error: false,
    cat: cat,
    dog: dog,
    classification: cat >= 0.5 ? 'Cat' : dog >= 0.5 ? 'Dog' : 'Neither',
  };
  return ret;
} finally {
  ex?.dispose();
  p?.dispose();
}
}

/**
 * Replace the [, ] and , in the returned string and converts to a number
 * @param {string} prediction 
 * @returns {number}
 */
function SortOutPrediction(prediction) {
  // eslint-disable-next-line no-useless-escape
  return Number(prediction.replace(/[\]\[,]/g, ''));
}
