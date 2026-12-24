// Shared MenuCache logic.
// Scope prices to the restaurant/branch and original variant, never just the dish name.
export const priceKey = (restaurantId, dishId) => JSON.stringify([restaurantId, dishId]);
export function parsePrice(input) {
    const value = input.trim();
    if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(value))
        return null;
    const amount = Number(value.replace(/,/g, ''));
    return Number.isFinite(amount) && amount >= 0 && amount <= 999999.99 ? amount : null;
}
export function getPriceOverride(prices, restaurantId, dishId) {
    return prices[priceKey(restaurantId, dishId)];
}
export function effectivePrice(prices, restaurantId, dish) {
    return getPriceOverride(prices, restaurantId, dish.id)?.amount ?? dish.price;
}
export function setPriceOverride(prices, restaurantId, dishId, amount, updatedAt = new Date().toISOString()) {
    const key = priceKey(restaurantId, dishId);
    const next = { ...prices };
    if (amount === null) {
        delete next[key];
    }
    else {
        if (!Number.isFinite(amount) || amount < 0 || amount > 999999.99 ||
            Math.abs(amount * 100 - Math.round(amount * 100)) > 1e-6 ||
            !Number.isFinite(Date.parse(updatedAt)))
            throw new Error('Invalid personal price');
        next[key] = { amount, updatedAt };
    }
    return next;
}
/** Reprice a derived cart; retain source prices in original cart items for restore. */
export function cartWithPrices(cart, prices, restaurantId) {
    return Object.fromEntries(Object.entries(cart).map(([key, item]) => [
        key, { ...item, dish: { ...item.dish, price: effectivePrice(prices, restaurantId, item.dish) } },
    ]));
}
export function serializePrices(prices) {
    return JSON.stringify({ version: 1, prices });
}
export function deserializePrices(raw) {
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || !('version' in data) || data.version !== 1 ||
        !('prices' in data) || !data.prices || typeof data.prices !== 'object' || Array.isArray(data.prices)) {
        throw new Error('Invalid saved prices');
    }
    let result = {};
    for (const [key, value] of Object.entries(data.prices)) {
        const identity = JSON.parse(key);
        if (!Array.isArray(identity) || identity.length !== 2 || identity.some(x => typeof x !== 'string' || !x) ||
            !value || typeof value.amount !== 'number' || typeof value.updatedAt !== 'string')
            throw new Error('Invalid saved price');
        result = setPriceOverride(result, identity[0], identity[1], value.amount, value.updatedAt);
    }
    return result;
}
