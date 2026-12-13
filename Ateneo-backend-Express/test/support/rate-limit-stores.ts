import type { MemoryStore } from 'express-rate-limit';

// Stores de los limitadores que creó la app en este registro de módulos (los registra el mock de express-rate-limit del setup)
const stores: MemoryStore[] = [];

export const trackRateLimitStore = (store: MemoryStore): MemoryStore => {
    stores.push(store);
    return store;
};

export const resetRateLimitStores = async (): Promise<void> => {
    await Promise.all(stores.map((store) => store.resetAll()));
};
