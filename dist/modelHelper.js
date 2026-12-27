import { loadLayersModel } from '@tensorflow/tfjs';
import fs from 'fs';
import path from 'path';

/**Custom file system IOHandler for pure TensorFlow.js in Node.js */
function nodeFileSystemHandler(modelJsonPath) {
  return {
    async load() {
      const modelJson = JSON.parse(fs.readFileSync(modelJsonPath, 'utf8'));
      const dir = path.dirname(modelJsonPath);

      const weightBuffers = [];
      const weightSpecs = [];

      for (const group of modelJson.weightsManifest) {
        for (const filePath of group.paths) {
          const weightFullPath = path.join(dir, filePath);
          const buffer = fs.readFileSync(weightFullPath);

          weightBuffers.push(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
        }
        weightSpecs.push(...group.weights);
      }

      // Combine weight buffers into a single ArrayBuffer
      const totalByteLength = weightBuffers.reduce((acc, buf) => acc + buf.byteLength, 0);
      const combinedBuffer = new ArrayBuffer(totalByteLength);
      const combinedView = new Uint8Array(combinedBuffer);
      let offset = 0;
      for (const buf of weightBuffers) {
        combinedView.set(new Uint8Array(buf), offset);
        offset += buf.byteLength;
      }

      return {
        modelTopology: modelJson.modelTopology,
        weightSpecs: weightSpecs,
        weightData: combinedBuffer
      };
    }
  };
}

export async function modelLoader() {
  const handler = nodeFileSystemHandler('./jsmodel/model.json');
  return await loadLayersModel(handler);
}
