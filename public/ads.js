// Banner ads on the boats are not part of this edition; the city asks these questions and gets "none".
export const SLOTS = [];
export function createAds() { return { on: false, SLOTS, items: new Map(), build() { }, pick() { return null; }, click() { } }; }
