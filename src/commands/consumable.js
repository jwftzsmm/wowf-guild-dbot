const { SlashCommandBuilder, PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const { buildRaidConsumableSummary } = require('../services/consumables');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('consumable')
    .setDescription('Raid consumable work tickets')
    .setDefaultMemberPermissions(PermissionFlagsBits.None)
    .addSubcommand((sub) =>
      sub
        .setName('ticket')
        .setDescription('Create a consumables work ticket (auto-fills BIS totals if roster exists)')
        .addStringOption((opt) =>
          opt.setName('title').setDescription('Ticket title').setRequired(true)
        )
        .addStringOption((opt) =>
          opt.setName('details').setDescription('Extra details for the ticket')
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('list')
        .setDescription('List open consumable tickets')
    )
    .addSubcommand((sub) =>
      sub
        .setName('close')
        .setDescription('Close a consumable ticket')
        .addIntegerOption((opt) =>
          opt.setName('ticket').setDescription('Ticket ID').setRequired(true).setMinValue(1)
        ),
    ),
};

module.exports.execute = async (interaction, db) => {
  const { guild, user, options } = interaction;
  const sub = options.getSubcommand();

  if (sub === 'ticket') {
    const title = options.getString('title');
    const details = options.getString('details');

    // Auto-fill BIS summary from current roster
    const signups = db
      .prepare('SELECT user_id, role FROM raid_signups WHERE guild_id = ?')
      .all(guild.id);
    let autoDetails = '';
    if (signups.length > 0) {
      const summary = buildRaidConsumableSummary(signups);
      autoDetails = summary.map((s) => `• ${s.item} — ${s.qty}`).join('\n');
    }

    const info = db
      .prepare('INSERT INTO consumable_tickets (guild_id, created_by, title, details) VALUES (?, ?, ?, ?)')
      .run(guild.id, user.id, title, details || autoDetails || null);
    const ticketId = Number(info.lastInsertRowid);

    const embed = new EmbedBuilder()
      .setTitle(`🧪 Consumable Ticket #${ticketId}: ${title}`)
      .setDescription(details || autoDetails || 'No details provided.')
      .addFields({ name: 'Opened by', value: `<@${user.id}>` })
      .setColor(0xffa500);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`consumable_fulfill_${ticketId}`)
        .setLabel('Mark Fulfilled')
        .setStyle(ButtonStyle.Success)
    );

    const msg = await interaction.channel.send({ embeds: [embed], components: [row] });
    db.prepare('UPDATE consumable_tickets SET channel_id = ?, message_id = ? WHERE id = ?')
      .run(interaction.channelId, msg.id, ticketId);

    await interaction.reply({ content: `Ticket #${ticketId} created in ${interaction.channel}.`, flags: 64 });
  } else if (sub === 'list') {
    const rows = db
      .prepare("SELECT * FROM consumable_tickets WHERE guild_id = ? AND status = 'open' ORDER BY created_at")
      .all(guild.id);
    if (rows.length === 0) {
      await interaction.reply({ content: 'No open consumable tickets.', flags: 64 });
      return;
    }
    const lines = rows.map((r) => `• **#${r.id}** ${r.title} — opened by <@${r.created_by}>`);
    await interaction.reply({ content: `**Open tickets:**\n${lines.join('\n')}`, flags: 64 });
  } else if (sub === 'close') {
    const id = options.getInteger('ticket');
    const row = db
      .prepare("UPDATE consumable_tickets SET status = 'closed' WHERE id = ? AND guild_id = ? AND status = 'open'")
      .run(id, guild.id);
    if (row.changes === 0) {
      await interaction.reply({ content: `Ticket #${id} not found or already closed.`, flags: 64 });
      return;
    }
    await interaction.reply(`Ticket #${id} closed.`);
  }
};