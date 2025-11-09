import { createReadStream } from 'fs';
import { createInterface } from 'readline';
import { Readable } from 'stream';
import path from 'path';

const DEFAULT_CONCURRENCY = Number(process.env.BATCH_WORKER_CONCURRENCY) || 5;

/**
 * Lazily loads BullMQ modules to avoid requiring them when the worker is not enabled.
 */
async function loadBullMQ() {
  try {
    const bullmq = await import('bullmq');
    return bullmq;
  } catch (error) {
    throw new Error('BullMQ is not installed. Run `npm install bullmq` to enable the batch worker.');
  }
}

/**
 * Retrieves a readable CSV stream from a local path or S3 URL.
 */
async function getCsvStream(source) {
  if (source.startsWith('s3://')) {
    const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3');
    const parts = source.replace('s3://', '').split('/');
    const bucket = parts.shift();
    if (!bucket) {
      throw new Error('Missing S3 bucket in source URL.');
    }
    const key = parts.join('/');
    if (!key) {
      throw new Error('Missing S3 key in source URL.');
    }
    const s3 = new S3Client();
    const { Body } = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
    if (!Body || !(Body instanceof Readable)) {
      if (Body?.transformToWebStream) {
        const webStream = await Body.transformToWebStream();
        return Readable.from(webStream);
      }
      throw new Error('S3 client returned an unexpected stream implementation.');
    }

    return Body;
  }

  const resolved = path.resolve(source);
  return createReadStream(resolved);
}

/**
 * Processes records with bounded concurrency.
 */
async function processRecords(records, handler, concurrency = DEFAULT_CONCURRENCY) {
  const active = new Set();

  for await (const record of records) {
    if (!record) {
      continue;
    }
    const task = handler(record)
      .catch((error) => {
        error.record = record;
        throw error;
      })
      .finally(() => active.delete(task));

    active.add(task);

    if (active.size >= concurrency) {
      await Promise.race(active);
    }
  }

  await Promise.all(active);
}

/**
 * Streams CSV rows into JSON objects.
 */
async function* parseCsvStream(stream, delimiter = ',') {
  const rl = createInterface({
    input: stream,
    crlfDelay: Infinity
  });

  let headers;
  for await (const line of rl) {
    if (!line) {
      continue;
    }

    if (!headers) {
      headers = line.split(delimiter).map((column) => column.trim());
      continue;
    }

    const values = line.split(delimiter).map((value) => value.trim());
    const record = headers.reduce((acc, header, index) => {
      acc[header] = values[index] ?? '';
      return acc;
    }, {});

    yield record;
  }
}

async function performCalculation(record) {
  // TODO: Leverage existing calculation service logic here.
  return {
    recordId: record.id,
    premium: Number(record.premium || 0),
    benefit: Number(record.benefit || 0)
  };
}

async function writeBatchResults(jobId, results) {
  // TODO: Persist batched results via Sequelize or upload to S3.
  return { jobId, count: results.length };
}

async function processBatchJob({ jobId, source, delimiter }) {
  const csvStream = await getCsvStream(source);
  const results = [];

  await processRecords(parseCsvStream(csvStream, delimiter), async (record) => {
    const calculation = await performCalculation(record);
    results.push(calculation);
  });

  return writeBatchResults(jobId, results);
}

/**
 * Initializes the queue worker used for long-running batch calculations.
 */
export async function startBatchWorker(options = {}) {
  const { QueueScheduler, Worker } = await loadBullMQ();
  const queueName = options.queueName || process.env.BATCH_QUEUE_NAME || 'calculate-batch';
  const connection = options.connection || {
    host: process.env.REDIS_HOST || '127.0.0.1',
    port: Number(process.env.REDIS_PORT) || 6379
  };

  const scheduler = new QueueScheduler(queueName, { connection });
  await scheduler.waitUntilReady();

  const worker = new Worker(
    queueName,
    async (job) => processBatchJob(job.data),
    {
      connection,
      concurrency: options.concurrency || DEFAULT_CONCURRENCY
    }
  );

  worker.on('completed', (job) => {
    console.log(`Batch job ${job.id} completed`);
  });

  worker.on('failed', (job, error) => {
    console.error(`Batch job ${job?.id} failed`, error);
  });

  return worker;
}

export default startBatchWorker;
