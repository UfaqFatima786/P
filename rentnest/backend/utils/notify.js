const Notification = require('../models/Notification');

/** Creates in-app notifications. Never throws: a failed notification must not break a request. */
async function notify(userIds, { type = 'info', title, message = '', link = '' }) {
  const ids = [...new Set((Array.isArray(userIds) ? userIds : [userIds]).filter(Boolean).map(String))];
  if (!ids.length) return;
  try {
    await Notification.insertMany(ids.map((user) => ({ user, type, title, message, link })));
  } catch (err) {
    console.warn('Notification failed:', err.message);
  }
}

const STAFF_LINKS = {
  visit: { owner: '/owner/requests', agent: '/agent/visits' },
  inquiry: { owner: '/owner/requests', agent: '/agent/inquiries' },
};

/** Notifies the owner and the assigned agent of a property (skipping the person who acted). */
async function notifyStaff(property, kind, { title, message }, excludeId) {
  const skip = excludeId ? String(excludeId) : null;
  const tasks = [];
  if (property.owner && String(property.owner) !== skip) {
    tasks.push(notify([property.owner], { type: kind, title, message, link: STAFF_LINKS[kind].owner }));
  }
  if (property.assignedAgent && String(property.assignedAgent) !== skip) {
    tasks.push(notify([property.assignedAgent], { type: kind, title, message, link: STAFF_LINKS[kind].agent }));
  }
  await Promise.all(tasks);
}

module.exports = { notify, notifyStaff };
