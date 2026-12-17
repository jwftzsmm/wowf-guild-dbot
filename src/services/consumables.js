// Best-in-slot raid consumables per role, keyed by slot.
// Extend this list as the server's meta evolves.
const BIS_CONSUMABLES = {
  tank: [
    { slot: 'Flask', item: 'Flask of Supreme Power', minQty: 1 },
    { slot: 'Food', item: 'Smoked Desert Dumplings', minQty: 1 },
    { slot: 'Battle Ellixir', item: 'Elixir of Might', minQty: 1 },
    { slot: 'Guardian Elixir', item: 'Elixir of Ironskin', minQty: 1 },
    { slot: 'Healing Potion', item: 'Major Healing Potion', minQty: 20 },
  ],
  healer: [
    { slot: 'Flask', item: 'Flask of Ebon Shadow', minQty: 1 },
    { slot: 'Food', item: 'Smoked Desert Dumplings', minQty: 1 },
    { slot: 'Battle Ellixir', item: 'Elixir of Frost Power', minQty: 1 },
    { slot: 'Regeneration Potion', item: 'Major Rejuvenation Potion', minQty: 10 },
    { slot: 'Healing Potion', item: 'Major Healing Potion', minQty: 10 },
  ],
  dps: [
    { slot: 'Flask', item: 'Flask of Death Riding', minQty: 1 },
    { slot: 'Food', item: 'Smoked Desert Dumplings', minQty: 1 },
    { slot: 'Battle Ellixir', item: 'Elixir of Demonslaying', minQty: 1 },
    { slot: 'Damage Reduction', item: 'Ironshield Potion', minQty: 10 },
    { slot: 'Healing Potion', item: 'Major Healing Potion', minQty: 10 },
  ],
  member: [
    { slot: 'Flask', item: 'Flask of Might', minQty: 1 },
    { slot: 'Food', item: 'Smoked Desert Dumplings', minQty: 1 },
    { slot: 'Healing Potion', item: 'Major Healing Potion', minQty: 10 },
  ],
};

function getBisForRole(role) {
  return BIS_CONSUMABLES[role] || BIS_CONSUMABLES.member;
}

function buildRaidConsumableSummary(signups) {
  // signups: [{ userId, role }]
  const totals = new Map(); // item -> { qty, neededBy: Set<userId> }
  for (const signup of signups) {
    for (const cons of getBisForRole(signup.role)) {
      const entry = totals.get(cons.item) || { qty: 0, neededBy: new Set() };
      entry.qty += cons.minQty;
      entry.neededBy.add(signup.userId);
      totals.set(cons.item, entry);
    }
  }
  return [...totals.entries()].map(([item, { qty, neededBy }]) => ({
    item,
    qty,
    neededBy: [...neededBy],
  }));
}

module.exports = { BIS_CONSUMABLES, getBisForRole, buildRaidConsumableSummary };