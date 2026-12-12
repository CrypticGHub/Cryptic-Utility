
import { SlashCommandBuilder, PermissionFlagsBits, PermissionsBitField, ChannelType } from 'discord.js';
import { createEmbed, successEmbed, infoEmbed, warningEmbed } from '../../utils/embeds.js';
import { logEvent } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { getColor } from '../../config/bot.js';

import { InteractionHelper } from '../../utils/interactionHelper.js';
import { replyUserError, ErrorTypes } from '../../utils/errorHandler.js';

export default {
    data: new SlashCommandBuilder()
        .setName("unlock")
        .setDescription(
            "Unlocks the current channel (allows the Everyone to send messages).",
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
    category: "moderation",

    async execute(interaction, config, client) {
        const deferSuccess = await InteractionHelper.safeDefer(interaction);
        if (!deferSuccess) {
            logger.warn(`Unlock interaction defer failed`, {
                userId: interaction.user.id,
                guildId: interaction.guildId,
                commandName: 'unlock'
            });
            return;
        }

        const channel = interaction.channel;

        try {
            const fansRole = interaction.guild.roles.cache.find(
                role => role.name === 'Fans'
            );

            if (!fansRole) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: 'Could not find the Fans role. Please check that the role exists.'
                });
            }

            const currentPermissions = channel.permissionsFor(fansRole);

            if (
                currentPermissions.has(PermissionFlagsBits.SendMessages) === true ||
                currentPermissions.has(PermissionFlagsBits.SendMessages) === null
            ) {
                return await replyUserError(interaction, {
                    type: ErrorTypes.UNKNOWN,
                    message: `${channel} is not explicitly locked for the Fans role (Fans can already send messages).`
                });
            }

            await channel.permissionOverwrites.edit(
                fansRole,
                { SendMessages: true },
                {
                    type: 0,
                    reason: `Channel unlocked for Fans by ${interaction.user.tag}`,
                },
            );

            await logEvent({
                client,
                guild: interaction.guild,
                event: {
                    action: "Channel Unlocked",
                    target: channel.toString(),
                    executor: `${interaction.user.tag} (${interaction.user.id})`,
                    metadata: {
                        channelId: channel.id,
                        category: channel.parent?.name || 'None'
                    }
                }
            });

            await InteractionHelper.safeEditReply(interaction, {
                embeds: [
                    successEmbed(
                        `🔓 **Channel Unlocked**`,
                        `${channel} is now unlocked for the Fans role.`,
                    ),
                ],
            });
        } catch (error) {
            logger.error('Unlock command error:', error);
            await replyUserError(interaction, {
                type: ErrorTypes.PERMISSION,
                message: 'An unexpected error occurred while trying to unlock the channel. Check my permissions (I need \'Manage Channels\').'
            });
        }
    }
};
