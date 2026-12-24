// Shared MenuCache logic.
export function changeQuantity(cart, dish, delta, lineId = dish.id) {
    const quantity = Math.max(0, Math.min(99, (cart[lineId]?.quantity ?? 0) + delta));
    const next = { ...cart };
    if (quantity === 0)
        delete next[lineId];
    else
        next[lineId] = { dish, quantity, note: cart[lineId]?.note ?? '' };
    return next;
}
/** Keep differing requests on separate order lines, even for the same variant. */
export function addSelection(cart, dish, quantity, note) {
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99)
        return cart;
    const request = note.trim().slice(0, 300);
    const matching = Object.entries(cart).find(([, item]) => item.dish.id === dish.id && item.note.trim() === request && item.quantity + quantity <= 99);
    if (matching)
        return changeQuantity(cart, dish, quantity, matching[0]);
    let key = dish.id;
    for (let i = 2; cart[key]; i++)
        key = dish.id + '#' + i;
    return { ...cart, [key]: { dish, quantity, note: request } };
}
export function changeNote(cart, id, note) {
    if (!cart[id])
        return cart;
    return { ...cart, [id]: { ...cart[id], note: note.slice(0, 300) } };
}
export function summarize(cart) {
    return Object.values(cart).reduce((summary, item) => ({
        count: summary.count + item.quantity,
        total: summary.total === null || item.dish.price === null ? null : (Math.round(summary.total * 100) + Math.round(item.dish.price * 100) * item.quantity) / 100,
    }), { count: 0, total: 0 });
}
export function peso(amount) {
    const rounded = Math.round(amount * 100) / 100;
    return '₱' + rounded.toLocaleString('en-PH', { minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2, maximumFractionDigits: 2 });
}
/** Label the exact selected variation and quantity confirmed in the cart. */
export function addedOrderLabel(dish, quantity) {
    return quantity + ' × ' + dish.name;
}
