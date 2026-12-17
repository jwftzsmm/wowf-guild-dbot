const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');

// Handles button interactions for crafting requests and consumable tickets.
module.exports = {
  name: 'interactionCreate',
  async execute(interaction, db) {
    if (!interaction.isButton()) return false;
    const [kind, action, idStr] = interaction.customId.split('_');
    const id = Number(idStr);

    if (kind === 'craft') {
      const req = db.prepare('SELECT * FROM crafting_requests WHERE id = ?').get(id);
      if (!req) {
        await interaction.reply({ content: 'This request no longer exists.', flags: 64 });
        return true;
      }
      const isCrafter = interaction.user.id === req.crafter_id;
      const isRequester = interaction.user.id === req.requester_id;

      if (action === 'accept') {
        if (!isCrafter) {
          await interaction.reply({ content: 'Only the assigned crafter can accept this.', flags: 64 });
          return true;
        }
        db.prepare("UPDATE crafting_requests SET status = 'accepted' WHERE id = ?").run(id);
        await interaction.reply(`✅ <@${interaction.user.id}> accepted crafting **${req.item_name} x${req.quantity}**.`);
      } else if (action === 'complete') {
        if (!isCrafter && !isRequester) {
          await interaction.reply({ content: 'Only the crafter or requester can mark this complete.', flags: 64 });
          return true;
        }
        db.prepare("UPDATE crafting_requests SET status = 'completed' WHERE id = ?").run(id);
        await interaction.update({
          components: [
            new ActionRowBuilder().addComponents(
              new ButtonBuilder().setLabel('Completed').setStyle(ButtonStyle.Secondary).setDisabled(true)
            ),
          ],
        });
      } else if (action === 'cancel') {
        if (!isCrafter && !isRequester) {
          await interaction.reply({ content: 'Only the crafter or requester can cancel this.', flags: 64 });
          return true;
        }
        db.prepare("UPDATE crafting_requests SET status = 'cancelled' WHERE id = ?").run(id);
        await interaction.update({
          components: [
            new ActionRowBuilder().addComponents(
              new ButtonBuilder().setLabel('Cancelled').setStyle(ButtonStyle.Danger).setDisabled(true)
            ),
          ],
        });
      }
      return true;
    }

    if (kind === 'consumable' && action === 'fulfill') {
      const ticket = db.prepare('SELECT * FROM consumable_tickets WHERE id = ?').get(id);
      if (!ticket) {
        await interaction.reply({ content: 'This ticket no longer exists.', flags: 64 });
        return true;
      }
      const isAdmin = interaction.member.permissions.has('ManageGuild');
      if (!isAdmin && interaction.user.id !== ticket.created_by) {
        await interaction.reply({ content: 'Only the ticket opener or guild management can fulfill this.', flags: 64 });
        return true;
      }
      db.prepare("UPDATE consumable_tickets SET status = 'fulfilled' WHERE id = ?").run(id);
      await interaction.update({
        components: [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setLabel('Fulfilled').setStyle(ButtonStyle.Success).setDisabled(true)
          ),
        ],
      });
      return true;
    }

    return false;
  },
};