// Shared MenuCache logic.
const object = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const fields = (v, allowed) => Object.keys(v).every(k => allowed.includes(k));
const str = (v) => typeof v === 'string' && v.length > 0 && v.length <= 10000;
const id = (v) => str(v) && /^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(v) && v !== 'constructor' && v !== 'prototype';
const date = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
const url = (v) => str(v) && /^https:\/\/[a-zA-Z0-9.-]+(?:\/[^\s?#]*)?$/.test(v);
const source = (v, price = false) => object(v) &&
    fields(v, price ? ['url', 'checkedOn', 'label'] : ['url', 'checkedOn']) &&
    url(v.url) && date(v.checkedOn) && (!price || str(v.label));
/** Reject incomplete, unsupported or unexpected remote data before replacing the saved catalog. */
export function parseCatalog(raw) {
    if (raw.length > 10_000_000)
        throw new Error('Catalog too large');
    const v = JSON.parse(raw);
    const fail = () => { throw new Error('Invalid menu catalog'); };
    if (!object(v) || !fields(v, ['schemaVersion', 'updatedAt', 'restaurants', 'photos']) ||
        v.schemaVersion !== 1 || !date(v.updatedAt) || !Array.isArray(v.restaurants) ||
        !v.restaurants.length || !object(v.photos))
        throw new Error('Invalid menu catalog');
    const restaurants = new Set();
    const dishes = new Set();
    for (const r of v.restaurants) {
        if (!object(r) || !fields(r, ['id', 'name', 'cuisine', 'location', 'color', 'menu', 'menuSource', 'priceSource']) ||
            !id(r.id) || restaurants.has(r.id) || !str(r.name) || !str(r.cuisine) || !str(r.location) ||
            typeof r.color !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(r.color) ||
            !Array.isArray(r.menu) || !r.menu.length ||
            (r.menuSource !== undefined && !source(r.menuSource)) ||
            (r.priceSource !== undefined && !source(r.priceSource, true)))
            throw new Error('Invalid restaurant');
        restaurants.add(r.id);
        const families = new Map();
        for (const d of r.menu) {
            if (!object(d) || !fields(d, ['id', 'name', 'description', 'category', 'price', 'categories', 'variant']) ||
                !id(d.id) || dishes.has(d.id) || !str(d.name) || typeof d.description !== 'string' ||
                !str(d.category) || !(d.price === null || (typeof d.price === 'number' && Number.isFinite(d.price) && d.price >= 0 && d.price <= 1_000_000)) ||
                (d.categories !== undefined && (!Array.isArray(d.categories) || !d.categories.length || !d.categories.every(str))))
                throw new Error('Invalid dish');
            dishes.add(d.id);
            if (d.variant !== undefined) {
                const t = d.variant;
                if (!object(t) || !fields(t, ['familyId', 'name', 'label', 'order']) || !str(t.familyId) ||
                    !str(t.name) || !str(t.label) || typeof t.order !== 'number' || !Number.isSafeInteger(t.order) || t.order < 0)
                    throw new Error('Invalid variant');
                const f = families.get(t.familyId) ?? { name: t.name, labels: new Set(), orders: new Set() };
                if (f.name !== t.name || f.labels.has(t.label) || f.orders.has(t.order))
                    fail();
                f.labels.add(t.label);
                f.orders.add(t.order);
                families.set(t.familyId, f);
            }
        }
    }
    for (const [key, p] of Object.entries(v.photos)) {
        if (!dishes.has(key) || !object(p) || !fields(p, ['url', 'source', 'checkedOn']) ||
            !url(p.url) || !url(p.source) || !date(p.checkedOn))
            fail();
    }
    return v;
}
export function preferCatalog(current, incoming) {
    return incoming.updatedAt >= current.updatedAt ? incoming : current;
}
