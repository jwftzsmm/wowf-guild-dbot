const { SlashCommandBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } = require('discord.js');
const PROFESSIONS = require('../professions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('craft')
    .setDescription('Guild crafting requests')
    .addSubcommand((sub) =>
      sub
        .setName('request')
        .setDescription('Request an item from a guild member\'s profession')
        .addStringOption((opt) =>
          opt.setName('profession').setDescription('Profession to request from').setRequired(true)
            .addChoices(...PROFESSIONS.map((p) => ({ name: p, value: p })))
        )
        .addStringOption((opt) =>
          opt.setName('item').setDescription('Item to craft').setRequired(true)
        )
        .addIntegerOption((opt) =>
          opt.setName('quantity').setDescription('How many').setMinValue(1).setMaxValue(99)
        )
        .addStringOption((opt) =>
          opt.setName('notes').setDescription('Materials provided, deadlines, etc.')
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('mine')
        .setDescription('Show your pending crafting requests as a crafter')
    ),
};

module.exports.execute = async (interaction, db) => {
  const { guild, user, options } = interaction;
  const sub = options.getSubcommand();

  if (sub === 'request') {
    const profession = options.getString('profession');
    const item = options.getString('item');
    const quantity = options.getInteger('quantity') ?? 1;
    const notes = options.getString('notes');

    const crafters = db
      .prepare('SELECT user_id, skill, channel_id FROM professions WHERE guild_id = ? AND profession = ? AND user_id != ?')
      .all(guild.id, profession, user.id);

    if (crafters.length === 0) {
      await interaction.reply({
        content: `No one in the guild is signed up for **${profession}** right now.`,
        flags: 64,
      });
      return;
    }

    // Prefer a crafter who has a channel; otherwise pick the first crafter.
    const crafter = crafters.find((c) => c.channel_id) || crafters[0];

    const info = db
      .prepare(
        `INSERT INTO crafting_requests (guild_id, requester_id, crafter_id, profession, item_name, quantity, notes, channel_id)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(guild.id, user.id, crafter.user_id, profession, item, quantity, notes, crafter.channel_id || null);
    const requestId = Number(info.lastInsertRowid);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`craft_accept_${requestId}`)
        .setLabel('Accept')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`craft_complete_${requestId}`)
        .setLabel('Mark Complete')
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`craft_cancel_${requestId}`)
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Danger)
    );

    const embed = new EmbedBuilder()
      .setTitle('Crafting Request')
      .addFields(
        { name: 'Item', value: `${item} x${quantity}` },
        { name: 'Profession', value: profession },
        { name: 'Requested by', value: `<@${user.id}>` },
        { name: 'Crafter', value: `<@${crafter.user_id}>` },
      )
      .setColor(0x00ae86);
    if (notes) embed.addFields({ name: 'Notes', value: notes });

    let targetChannel = crafter.channel_id ? guild.channels.cache.get(crafter.channel_id) : null;
    if (targetChannel) {
      const msg = await targetChannel.send({ content: `<@${crafter.user_id}>`, embeds: [embed], components: [row] });
      db.prepare('UPDATE crafting_requests SET message_id = ? WHERE id = ?').run(msg.id, requestId);
    }

    await interaction.reply({
      content: `✅ Request sent to <@${crafter.user_id}> for **${item} x${quantity}**${targetChannel ? ` in ${targetChannel}` : ''}.`,
      flags: 64,
    });
  } else if (sub === 'mine') {
    const rows = db
      .prepare(
        `SELECT * FROM crafting_requests
         WHERE guild_id = ? AND crafter_id = ? AND status IN ('pending', 'accepted')
         ORDER BY created_at`
      )
      .all(guild.id, user.id);
    if (rows.length === 0) {
      await interaction.reply({ content: 'You have no pending crafting requests.', flags: 64 });
      return;
    }
    const lines = rows.map(
      (r) => `• **${r.item_name} x${r.quantity}** (${r.status}) from <@${r.requester_id}>${r.notes ? ` — ${r.notes}` : ''}`
    );
    await interaction.reply({ content: `**Your crafting queue:**\n${lines.join('\n')}`, flags: 64 });
  }
};