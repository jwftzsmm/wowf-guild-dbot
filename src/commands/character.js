const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');
const { BlizzardClient } = require('../services/blizzard');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('character')
    .setDescription('Look up a WoW Forever character')
    .addSubcommand((sub) =>
      sub
        .setName('profile')
        .setDescription('View character profile')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('Character first name').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('surname').setDescription('Character surname').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('inventory')
        .setDescription('View character inventory (bags + equipment)')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('Character first name').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('surname').setDescription('Character surname').setRequired(true)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('professions')
        .setDescription('View character professions')
        .addStringOption((opt) =>
          opt.setName('name').setDescription('Character first name').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('surname').setDescription('Character surname').setRequired(true)
        )
    ),
};

module.exports.execute = async (interaction, db) => {
  const { options } = interaction;
  const sub = options.getSubcommand();
  const name = options.getString('name');
  const surname = options.getString('surname');

  const region = process.env.BLIZZARD_REGION || 'us';
  const clientId = process.env.BLIZZARD_CLIENT_ID;
  const clientSecret = process.env.BLIZZARD_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    await interaction.reply({
      content: '❌ Blizzard API credentials not configured. Set `BLIZZARD_CLIENT_ID` and `BLIZZARD_CLIENT_SECRET` in `.env`.',
      flags: 64,
    });
    return;
  }

  const client = new BlizzardClient(region, clientId, clientSecret);

  await interaction.deferReply({ flags: 64 });

  try {
    if (sub === 'profile') {
      const profile = await client.characterProfile(name, surname);
      const embed = new EmbedBuilder()
        .setTitle(`${profile.name} ${profile.surname}`)
        .addFields(
          { name: 'Level', value: `${profile.level}`, inline: true },
          { name: 'Class', value: profile.playable_class?.name || 'Unknown', inline: true },
          { name: 'Race', value: profile.playable_race?.name || 'Unknown', inline: true },
          { name: 'Achievement Points', value: `${profile.achievement_points}`, inline: true },
          { name: 'Guild', value: profile.guild?.name || 'None', inline: true },
        )
        .setColor(0x0099ff);
      await interaction.editReply({ embeds: [embed] });
    } else if (sub === 'inventory') {
      const equipment = await client.characterInventory(name, surname);
      const lines = [];
      for (const slot of equipment.items || []) {
        if (slot.quality && slot.quality.type !== 'normal') {
          const wowhead = `https://www.wowhead.com/classic/item=${slot.id}`;
          lines.push(`• [${slot.name}](${wowhead}) (${slot.quality.type})`);
        }
      }
      if (lines.length === 0) {
        await interaction.editReply({ content: 'No notable items found in inventory.' });
        return;
      }
      const embed = new EmbedBuilder()
        .setTitle(`Inventory: ${name} ${surname}`)
        .setDescription(lines.slice(0, 20).join('\n'))
        .setColor(0x0099ff);
      if (lines.length > 20) {
        embed.setFooter({ text: `Showing 20 of ${lines.length} items` });
      }
      await interaction.editReply({ embeds: [embed] });
    } else if (sub === 'professions') {
      const professions = await client.characterProfessions(name, surname);
      const lines = [];
      for (const prof of professions.primary_professions || []) {
        lines.push(`• **${prof.name}** — ${prof.rank}/${prof.max_rank}`);
      }
      for (const prof of professions.secondary_professions || []) {
        lines.push(`• **${prof.name}** — ${prof.rank}/${prof.max_rank}`);
      }
      if (lines.length === 0) {
        await interaction.editReply({ content: 'No professions found.' });
        return;
      }
      const embed = new EmbedBuilder()
        .setTitle(`Professions: ${name} ${surname}`)
        .setDescription(lines.join('\n'))
        .setColor(0x0099ff);
      await interaction.editReply({ embeds: [embed] });
    }
  } catch (err) {
    console.error(err);
    await interaction.editReply({
      content: `❌ Failed to fetch character data: ${err.message}. Note: characters only appear in the API from level 10 and after logging out.`,
    });
  }
};