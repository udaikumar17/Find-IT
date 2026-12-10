import { Notification } from '../models/Notification.js';

/**
 * Notification Agent: persists safe, non-sensitive in-app notifications
 * for match discoveries, verification states, and item recovery completions.
 */
export async function notifyUser({
  userId,
  title,
  message,
  type = 'system',
  link = '/matches',
  relatedMatchId = null,
  relatedClaimId = null,
}) {
  if (!userId) return null;
  const notification = await Notification.create({
    userId,
    title,
    message,
    type,
    link,
    relatedMatchId,
    relatedClaimId,
    isRead: false,
  });
  return notification;
}

export async function notifyMatchIdentified({ match, lostItem, foundItem }) {
  const notifications = [];

  if (lostItem?.userId) {
    notifications.push(
      await notifyUser({
        userId: lostItem.userId,
        title: 'Potential match identified',
        message: `A ${foundItem.colour} ${foundItem.category} found near ${foundItem.foundLocation} matched your lost "${lostItem.itemName}" with ${match.overallScore}% confidence.`,
        type: 'match_found',
        link: '/matches',
        relatedMatchId: match._id,
      })
    );
  }

  if (
    foundItem?.finderId &&
    foundItem.finderId.toString() !== lostItem?.userId?.toString()
  ) {
    notifications.push(
      await notifyUser({
        userId: foundItem.finderId,
        title: 'Found item matched a lost report',
        message: `Your found ${foundItem.category} report may match a student's lost item (${match.overallScore}% AI confidence). Ownership verification will remain private.`,
        type: 'match_found',
        link: '/matches',
        relatedMatchId: match._id,
      })
    );
  }

  return notifications;
}
