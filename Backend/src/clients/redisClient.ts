import { createClient } from 'redis';

export const redis = createClient({
  url: "rediss://default:ASWaAAImcDJjNmJlNzgyZGM3OWQ0NmNmYWE0OThkMWUyNjk1YWRiYXAyOTYyNg@unified-moray-9626.upstash.io:6379",
});

redis.on('error', (err) => {
  console.error('❌ Redis Client Error:', err);
});

redis.on('connect', () => {
  console.log('✅ Connected to Redis');
});

redis.connect().catch((err) => {
  console.error('❌ Redis connection failed:', err);
});