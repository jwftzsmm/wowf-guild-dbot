// Blizzard API client for WoW Forever
const BASE_URL = 'https://{region}.api.blizzard.com';
const STATIC_NS = 'static-forever-{region}';
const PROFILE_NS = 'profile-forever-{region}';
const DYNAMIC_NS = 'dynamic-forever-{region}';

class BlizzardClient {
  constructor(region = 'us', clientId, clientSecret) {
    this.region = region.toLowerCase();
    this.clientId = clientId;
    this.clientSecret = clientSecret;
    this.token = null;
    this.tokenExpiry = 0;
  }

  async getToken() {
    if (this.token && Date.now() < this.tokenExpiry) return this.token;
    const res = await fetch(
      `https://oauth.battle.net/token?grant_type=client_credentials`,
      {
        method: 'POST',
        headers: {
          'Authorization': 'Basic ' + Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64'),
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );
    const data = await res.json();
    this.token = data.access_token;
    this.tokenExpiry = Date.now() + (data.expires_in - 60) * 1000;
    return this.token;
  }

  async fetch(path, namespace) {
    const token = await this.getToken();
    const url = `${BASE_URL.replace('{region}', this.region)}${path}`;
    const params = new URLSearchParams({ locale: 'en_US' });
    if (namespace) params.set('namespace', namespace.replace('{region}', this.region));
    const res = await fetch(`${url}?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error(`Blizzard API ${res.status}: ${path}`);
    return res.json();
  }

  // Character endpoints
  async characterProfile(name, surname) {
    const slug = `${name}-${surname}`.toLowerCase();
    return this.fetch(
      `/profile/wow/character/${slug}`,
      PROFILE_NS
    );
  }

  async characterEquipment(name, surname) {
    const slug = `${name}-${surname}`.toLowerCase();
    return this.fetch(
      `/profile/wow/character/${slug}/equipment`,
      PROFILE_NS
    );
  }

  async characterProfessions(name, surname) {
    const slug = `${name}-${surname}`.toLowerCase();
    return this.fetch(
      `/profile/wow/character/${slug}/professions`,
      PROFILE_NS
    );
  }

  async characterInventory(name, surname) {
    const slug = `${name}-${surname}`.toLowerCase();
    return this.fetch(
      `/profile/wow/character/${slug}/equipment`,
      PROFILE_NS
    );
  }

  // Guild endpoints
  async guildRoster(guildSlug) {
    return this.fetch(
      `/data/wow/guild/${guildSlug}/roster`,
      DYNAMIC_NS
    );
  }

  // Item endpoints (may 404 for many items)
  async item(itemId) {
    return this.fetch(
      `/data/wow/item/${itemId}`,
      STATIC_NS
    );
  }

  async itemSearch(query) {
    return this.fetch(
      `/data/wow/item-search/${encodeURIComponent(query)}`,
      STATIC_NS
    );
  }
}

module.exports = { BlizzardClient };