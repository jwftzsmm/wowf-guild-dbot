const { SlashCommandBuilder } = require('discord.js');
const { PriceClient } = require('../services/prices');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('item')
    .setDescription('Look up item prices and Wowhead links')
    .addSubcommand((sub) =>
      sub
        .setName('search')
        .setDescription('Search for an item by name')
        .addStringOption((opt) =>
          opt.setName('query').setDescription('Item name (partial ok)').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('price')
        .setDescription('Get auction house prices for an item')
        .addIntegerOption((opt) =>
          opt.setName('id').setDescription('Item ID').setRequired(true).setMinValue(1)
        )
    ),
};

module.exports.execute = async (interaction, db) => {
  const { options } = interaction;
  const sub = options.getSubcommand();
  const region = process.env.BLIZZARD_REGION || 'us';
  const prices = new PriceClient(region);

  await interaction.deferReply({ flags: 64 });

  try {
    if (sub === 'search') {
      const query = options.getString('query');
      const result = await prices.search(query);
      if (!result.items || result.items.length === 0) {
        await interaction.editReply({ content: `No items found for "${query}".` });
        return;
      }
      const lines = result.items.slice(0, 10).map((item) => {
        const wowhead = `https://www.wowhead.com/classic/item=${item.id}`;
        return `• [${item.name}](${wowhead}) — ID: ${item.id}`;
      });
      await interaction.editReply({
        content: `**Search results for "${query}":**\n${lines.join('\n')}\n\n*Data by [Umbral Market](https://umbralmarket.com/forever)*`,
      });
    } else if (sub === 'price') {
      const itemId = options.getInteger('id');
      const data = await prices.itemPrice(itemId);
      if (!data.houses || data.houses.length === 0) {
        await interaction.editReply({ content: `No auction data found for item ${itemId}.` });
        return;
      }
      const lines = data.houses.slice(0, 5).map((house) => {
        const price = house.min_buyout || house.median || 'N/A';
        return `• **${house.name}**: ${price} copper`;
      });
      const wowhead = `https://www.wowhead.com/classic/item=${itemId}`;
      await interaction.editReply({
        content: `**Prices for [item ${itemId}](${wowhead}):**\n${lines.join('\n')}\n\n*Data by [Umbral Market](https://umbralmarket.com/forever)*`,
      });
    }
  } catch (err) {
    console.error(err);
    await interaction.editReply({ content: `❌ Failed to fetch item data: ${err.message}` });
  }
};