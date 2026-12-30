import { runCrawlBatch } from './crawl';

// Netlify Scheduled Function: automatically crawls live Bangladesh news every 5 minutes
export const config = {
  schedule: '*/5 * * * *',
};

export async function handler() {
  try {
    const result = await runCrawlBatch({ batch: 'fast' });
    return {
      statusCode: 200,
      body: JSON.stringify(result),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err instanceof Error ? err.message : 'Scheduled crawl failed' }),
    };
  }
}
