const cacheStore = new Map();

const buildKey = (req) => req.originalUrl || req.url;

export const cacheResponse = (ttlSeconds = 300) => {
  const ttlMs = ttlSeconds * 1000;

  return (req, res, next) => {
    if (req.method !== 'GET') {
      return next();
    }

    const key = buildKey(req);
    const cachedEntry = cacheStore.get(key);

    if (cachedEntry && cachedEntry.expiry > Date.now()) {
      return res.json(cachedEntry.payload);
    }

    const originalJson = res.json.bind(res);
    res.json = (body) => {
      cacheStore.set(key, {
        payload: body,
        expiry: Date.now() + ttlMs
      });

      return originalJson(body);
    };

    return next();
  };
};

export const clearCache = () => {
  cacheStore.clear();
};

export default cacheResponse;
