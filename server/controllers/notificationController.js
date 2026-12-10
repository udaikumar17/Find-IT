import { Notification } from '../models/Notification.js';
import { isValidUuid } from '../models/repository.js';

export async function getNotifications(req, res, next) {
  try {
    const notifications = await Notification.findByUserId(req.user.id, 50);
    const unreadCount = notifications.filter((n) => !n.isRead).length;
    return res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
}

export async function markAsRead(req, res, next) {
  try {
    if (!isValidUuid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid notification ID' });
    }
    const notification = await Notification.markAsRead(req.params.id, req.user.id);
    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }
    return res.json({ notification });
  } catch (err) {
    next(err);
  }
}

export async function markAllRead(req, res, next) {
  try {
    await Notification.markAllRead(req.user.id);
    return res.json({ message: 'All notifications marked as read' });
  } catch (err) {
    next(err);
  }
}
