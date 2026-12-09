'use strict';

const { randomUUID } = require('node:crypto');
const { require_ } = require('./http');

const DAY = 24 * 60 * 60 * 1000;
const RETENTION = 30 * DAY;
const LIMIT = 50;

function createNotifications(db, ownedPets, isStaff) {
  function save(changes) {
    const previous = db.data;
    db.data = { ...previous, ...changes };
    try {
      db.save();
    } catch (error) {
      db.data = previous;
      throw error;
    }
  }

  function commit(changes, notice) {
    if (!notice) {
      save(changes);
      return;
    }

    const pet = db.data.pets.find(item => item.id === notice.petId);
    const owner = pet && db.data.users.find(user => user.role === 'Cliente' &&
      user.email.toLowerCase() === pet.owner.email.toLowerCase());
    const now = Date.now();
    const events = (db.data.notificationEvents ?? []).filter(item => item.createdAt > now - RETENTION);
    events.push({
      ...notice,
      id: randomUUID(),
      createdAt: now,
      recipientId: owner?.id
    });
    save({ ...changes, notificationEvents: events });
  }

  function list(user, now = Date.now()) {
    const pets = new Map(ownedPets(user).map(pet => [pet.id, pet]));
    const staff = isStaff(user);
    const read = new Set((db.data.notificationReads ?? [])
      .filter(item => item.userId === user.id && item.expiresAt > now)
      .map(item => item.id));
    const reminders = [];
    for (const appointment of db.data.appointments) {
      const pet = pets.get(appointment.petId);
      if (!pet || pet.deletedAt || !['Confirmada', 'Pendiente'].includes(appointment.status)) continue;

      // La agenda guarda fecha y hora de Lima sin información de zona horaria.
      const startsAt = Date.parse(`${appointment.date}T${appointment.time}:00-05:00`);
      if (!Number.isFinite(startsAt) || startsAt <= now || startsAt > now + DAY) continue;

      reminders.push({
        id: `reminder:${appointment.id}:${appointment.date}:${appointment.time}`,
        title: 'Cita en las próximas 24 horas',
        petId: appointment.petId,
        section: 'citas',
        date: appointment.date,
        time: appointment.time,
        expiresAt: startsAt
      });
    }

    const events = (db.data.notificationEvents ?? [])
      .filter(item => item.createdAt > now - RETENTION && pets.has(item.petId) &&
        (staff ? item.section === 'citas' : item.recipientId === user.id))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(item => ({ ...item, expiresAt: item.createdAt + RETENTION }));

    reminders.sort((a, b) => a.expiresAt - b.expiresAt);
    return [...reminders, ...events].slice(0, LIMIT).map(item => ({
      id: item.id,
      title: item.title,
      petId: item.petId,
      petName: pets.get(item.petId).name,
      section: item.section,
      date: item.date,
      time: item.time,
      expiresAt: item.expiresAt,
      read: read.has(item.id)
    }));
  }

  function markRead(user, ids) {
    require_(Array.isArray(ids) && ids.length <= LIMIT && ids.every(id => typeof id === 'string'),
      'Indica los avisos que deseas marcar.');
    const now = Date.now();
    const selected = new Set(ids);
    const entries = list(user, now).filter(item => !item.read && selected.has(item.id));
    if (!entries.length) return;
    const accounts = new Set(db.data.users.map(account => account.id));
    const reads = (db.data.notificationReads ?? []).filter(item => item.expiresAt > now && accounts.has(item.userId));
    for (const entry of entries) {
      reads.push({ userId: user.id, id: entry.id, expiresAt: entry.expiresAt });
    }
    save({ notificationReads: reads });
  }

  return { commit, list, markRead };
}

function appointmentNotice(appointment, title) {
  const { petId, date, time } = appointment;
  return { petId, date, time, section: 'citas', title };
}

function recordNotice(record, title) {
  const { petId, date } = record;
  return { petId, date, section: 'historial', title };
}

module.exports = { createNotifications, appointmentNotice, recordNotice };
