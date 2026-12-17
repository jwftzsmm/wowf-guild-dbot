const { SlashCommandBuilder } = require('discord.js');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('raid')
    .setDescription('Raid signup management')
    .addSubcommand((sub) =>
      sub
        .setName('signup')
        .setDescription('Sign up for the next raid')
        .addStringOption((opt) =>
          opt.setName('role').setDescription('Your raid role').setRequired(true)
            .addChoices(
              { name: 'Tank', value: 'tank' },
              { name: 'Healer', value: 'healer' },
              { name: 'DPS', value: 'dps' },
              { name: 'Member (no specific role)', value: 'member' }
            )
        )
    )
    .addSubcommand((sub) => sub.setName('remove').setDescription('Remove yourself from the raid roster'))
    .addSubcommand((sub) => sub.setName('roster').setDescription('Show the current raid roster'))
    .addSubcommand((sub) =>
      sub
        .setName('consumables')
        .setDescription('Show best-in-slot consumable totals for the current roster')
    ),
};

module.exports.execute = async (interaction, db) => {
  const { guild, user, options } = interaction;
  const sub = options.getSubcommand();

  if (sub === 'signup') {
    const role = options.getString('role');
    db.prepare(
      `INSERT INTO raid_signups (guild_id, user_id, role)
       VALUES (?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET role = excluded.role, active = 1`
    ).run(guild.id, user.id, role);
    await interaction.reply(`✅ Signed up for raid as **${role}**. Use \`/raid consumables\` to see what's needed.`);
  } else if (sub === 'remove') {
    const info = db.prepare('DELETE FROM raid_signups WHERE guild_id = ? AND user_id = ?').run(guild.id, user.id);
    await interaction.reply(info.changes > 0 ? 'Removed from the raid roster.' : 'You were not on the roster.');
  } else if (sub === 'roster') {
    const rows = db
      .prepare('SELECT user_id, role FROM raid_signups WHERE guild_id = ? ORDER BY role')
      .all(guild.id);
    if (rows.length === 0) {
      await interaction.reply({ content: 'No raid signups yet. Use `/raid signup`.', flags: 64 });
      return;
    }
    const grouped = { tank: [], healer: [], dps: [], member: [] };
    for (const r of rows) (grouped[r.role] ||= []).push(`<@${r.user_id}>`);
    const lines = [];
    for (const [role, members] of Object.entries(grouped)) {
      if (members.length) lines.push(`**${role.toUpperCase()}** (${members.length}): ${members.join(', ')}`);
    }
    await interaction.reply({ content: `**Raid roster:**\n${lines.join('\n')}`, flags: 64 });
  } else if (sub === 'consumables') {
    const { buildRaidConsumableSummary } = require('../services/consumables');
    const rows = db
      .prepare('SELECT user_id, role FROM raid_signups WHERE guild_id = ?')
      .all(guild.id);
    if (rows.length === 0) {
      await interaction.reply({ content: 'No raid signups yet — nothing to calculate.', flags: 64 });
      return;
    }
    const summary = buildRaidConsumableSummary(rows);
    const lines = summary.map((s) => `• **${s.item}** — ${s.qty} needed (by ${s.neededBy.length} player(s))`);
    await interaction.reply({
      content: `**Best-in-slot consumables for current roster (${rows.length} signed up):**\n${lines.join('\n')}\n\nUse \`/consumable ticket\` to open a work ticket for the guild master.`,
      flags: 64,
    });
  }
};