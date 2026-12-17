const { SlashCommandBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const PROFESSIONS = require('../professions');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('profession')
    .setDescription('Manage your guild crafting professions')
    .setDefaultMemberPermissions(PermissionFlagsBits.None)
    .addSubcommand((sub) =>
      sub
        .setName('add')
        .setDescription('Sign up a profession you offer to the guild')
        .addStringOption((opt) =>
          opt.setName('profession').setDescription('Your profession').setRequired(true)
            .addChoices(...PROFESSIONS.map((p) => ({ name: p, value: p })))
        )
        .addIntegerOption((opt) =>
          opt.setName('skill').setDescription('Skill level (1-300)').setMinValue(1).setMaxValue(300)
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('remove')
        .setDescription('Remove one of your professions')
        .addStringOption((opt) =>
          opt.setName('profession').setDescription('Your profession').setRequired(true)
            .addChoices(...PROFESSIONS.map((p) => ({ name: p, value: p })))
        )
    )
    .addSubcommand((sub) =>
      sub
        .setName('channel')
        .setDescription('Create or link a crafting channel for one of your professions')
        .addStringOption((opt) =>
          opt.setName('profession').setDescription('Your profession').setRequired(true)
            .addChoices(...PROFESSIONS.map((p) => ({ name: p, value: p })))
        )
    )
    .addSubcommand((sub) =>
      sub.setName('list').setDescription('List professions offered in this guild')
    ),
};

module.exports.PROFESSIONS = PROFESSIONS;

module.exports.execute = async (interaction, db) => {
  const { guild, user, options } = interaction;
  const sub = options.getSubcommand();

  if (sub === 'add') {
    const profession = options.getString('profession');
    const skill = options.getInteger('skill') ?? 300;
    db.prepare(
      `INSERT INTO professions (guild_id, user_id, profession, skill)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(guild_id, user_id, profession) DO UPDATE SET skill = excluded.skill`
    ).run(guild.id, user.id, profession, skill);
    await interaction.reply(`✅ Signed up: **${profession}** (${skill}) — requesters can use \`/craft request\`.`);
  } else if (sub === 'remove') {
    const profession = options.getString('profession');
    const info = db
      .prepare('DELETE FROM professions WHERE guild_id = ? AND user_id = ? AND profession = ?')
      .run(guild.id, user.id, profession);
    await interaction.reply(info.changes > 0 ? `Removed **${profession}**.` : 'You did not have that profession signed up.');
  } else if (sub === 'channel') {
    const profession = options.getString('profession');
    const row = db
      .prepare('SELECT * FROM professions WHERE guild_id = ? AND user_id = ? AND profession = ?')
      .get(guild.id, user.id, profession);
    if (!row) {
      await interaction.reply({ content: `You haven't signed up **${profession}** yet. Use \`/profession add\` first.`, flags: 64 });
      return;
    }
    let channel = row.channel_id ? guild.channels.cache.get(row.channel_id) : null;
    if (!channel) {
      channel = await guild.channels.create({
        name: `craft-${profession.toLowerCase()}-${user.username}`.slice(0, 100),
        type: ChannelType.GuildText,
        topic: `Crafting orders for ${user.username} — ${profession} (${row.skill})`,
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.SendMessages] },
          { id: user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
          { id: guild.members.me.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
        ],
      });
      db.prepare('UPDATE professions SET channel_id = ? WHERE guild_id = ? AND user_id = ? AND profession = ?')
        .run(channel.id, guild.id, user.id, profession);
    }
    await interaction.reply(`📝 Crafting channel for **${profession}**: ${channel}`);
  } else if (sub === 'list') {
    const rows = db
      .prepare('SELECT user_id, profession, skill FROM professions WHERE guild_id = ? ORDER BY profession')
      .all(guild.id);
    if (rows.length === 0) {
      await interaction.reply('No professions signed up yet. Use `/profession add` to offer yours!');
      return;
    }
    const lines = rows.map((r) => `• **${r.profession}** (${r.skill}) — <@${r.user_id}>`);
    await interaction.reply({ content: `**Guild crafting professions:**\n${lines.join('\n')}`, flags: 64 });
  }
};