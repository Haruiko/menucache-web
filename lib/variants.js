// Shared MenuCache logic.
/** Group only explicitly associated items. Every original dish remains orderable by ID. */
export function groupMenu(menu) {
    const groups = new Map();
    for (const dish of menu) {
        const id = dish.variant?.familyId ?? dish.id;
        const group = groups.get(id) ?? {
            id,
            name: dish.variant?.name ?? dish.name,
            categories: [],
            options: [],
        };
        group.options.push(dish);
        group.categories = [...new Set([...group.categories, ...(dish.categories ?? [dish.category])])];
        groups.set(id, group);
    }
    for (const group of groups.values()) {
        group.options.sort((a, b) => (a.variant?.order ?? 0) - (b.variant?.order ?? 0));
    }
    return [...groups.values()];
}
export function matchesMenuGroup(group, category, query) {
    return (category === 'All' || group.categories.includes(category)) &&
        [group.name, ...group.options.flatMap(d => [d.name, d.description, d.variant?.label ?? ''])]
            .join(' ').toLowerCase().includes(query.trim().toLowerCase());
}
export function groupPrice(group) {
    const known = group.options.flatMap(d => d.price === null ? [] : [d.price]);
    return {
        min: known.length > 0 ? Math.min(...known) : null,
        max: known.length > 0 ? Math.max(...known) : null,
        allKnown: known.length === group.options.length,
    };
}
