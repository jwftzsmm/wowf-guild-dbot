// Umbral Market price API client (free, no auth required)
const BASE_URL = 'https://umbralmarket.com/api/forever/v1';
const USER_AGENT = 'WoW-Guild-Bot/0.1';

class PriceClient {
  constructor(region = 'us') {
    this.region = region.toLowerCase();
  }

  async request(path) {
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { 'User-Agent': USER_AGENT },
    });
    if (!res.ok) throw new Error(`Price API ${res.status}: ${path}`);
    return res.json();
  }

  // Search for an item by name
  async search(query) {
    return this.request(`/search?q=${encodeURIComponent(query)}`);
  }

  // Get price for one item across all houses
  async itemPrice(itemId) {
    return this.request(`/item/${itemId}?region=${this.region}`);
  }

  // Get all prices for one auction house
  async houseItems(houseId, faction = 'alliance') {
    return this.request(`/items?region=${this.region}&house=${houseId}&faction=${faction}`);
  }

  // Get recipe data
  async recipes(profession) {
    return this.request(`/recipes?profession=${encodeURIComponent(profession)}`);
  }
}

module.exports = { PriceClient };