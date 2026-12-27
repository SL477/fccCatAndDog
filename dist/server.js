import express from 'express';
import '@tensorflow/tfjs-backend-wasm';
import { modelLoader } from './modelHelper.js';
import predict from './predict.js';
import path from 'path';
import { setBackend, ready } from '@tensorflow/tfjs';

const app = express();
const port = process.env.PORT || 3001;

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

await setBackend('wasm');
await ready();

// return the static files
app.use(express.static(path.join(process.cwd(), 'views')));

let model;

async function initModel() {
  try {
    model = await modelLoader();
  }
  catch (err) {
    console.error('Failed to load Tensorflow model:', err);
    process.exit(1);
  }
}

/**
 * Get the model summary
 */
app.get('/summary', async (req, res) => {
  // const model = await loadLayersModel(io.fileSystem('./jsmodel/model.json'));
  let summary = '';
  model.summary(undefined, undefined, (x) => (summary += '<br>' + x));
  res.send('Summary: ' + summary);
});

/**
 * Get the predictions
 */
app.post('/predict', async (req, res) => {
  const pic = req.body?.pic;
  if (typeof pic !== 'string' || pic.length === 0) {
    return res.status(400).json({ classification: 'error', error: true, cat: 0, dog: 0 });
  }

  const [header, payload] = pic.includes(',') ? pic.split(',', 2) : [null, pic];
  const byteLength = Buffer.byteLength(payload, 'base64');
  console.log('predict payload:', { header, base64Length: payload.length, byteLength });

  if (byteLength === 0) {
    return res.status(400).json({ classification: 'error', error: true, cat: 0, dog: 0 });
  }
  try {
    const result = await predict(payload, model);
    return res.json(result);
  }
  catch (e) {
    console.log('post predict', e);
    res.json({ classification: 'error', error: true, cat: 0, dog: 0 });
  }
});

// 404 Not Found Middleware
app.use(function (req, res) {
  res.status(404).type('text').send('Not Found');
});

app.use((err, req, res) => {
  console.error('[✖] Unhandled error:', err);
  res.status(500).json({ error: 'Internal Server Error' });
});

initModel().then(() => app.listen(port, () => console.log(`Listening on port ${port}`)));
