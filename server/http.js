'use strict';
const jwt = require('jsonwebtoken');
const rules = require('../src/app/utils/form-rules.json');

const ROLES = ['Administrador', 'Veterinario', 'Cliente'];
const STAFF = ['Administrador', 'Veterinario'];

class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const text = value => (typeof value === 'string' ? value.trim() : '');
const personName = new RegExp(rules.namePattern, 'u');
const emailPattern = new RegExp(rules.emailPattern, 'i');
const phonePattern = new RegExp(rules.phonePattern);

const validName = (value, min = 3) => value.length >= min && value.length <= rules.nameMax && personName.test(value);
const validEmail = value => value.length <= rules.emailMax && emailPattern.test(value);
const validPhone = value => phonePattern.test(value);
const validNewPassword = value => typeof value === 'string' && value.length >= rules.passwordMin &&
  value.trim().length > 0 && Buffer.byteLength(value, 'utf8') <= rules.passwordMaxBytes;

function require_(condition, message) {
  if (!condition) throw new HttpError(400, message, 'VALIDATION');
}

/** Middleware factory: valida el JWT y carga al usuario en req.user. */
function authenticate(db, secret) {
  return (req, _res, next) => {
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token) return next(new HttpError(401, 'Necesitas iniciar sesión.', 'NO_TOKEN'));
    try {
      const payload = jwt.verify(token, secret);
      const user = db.data.users.find(item => item.id === payload.sub);
      if (!user) return next(new HttpError(401, 'La cuenta de esta sesión ya no existe.', 'TOKEN_INVALID'));
      req.user = user;
      return next();
    } catch (error) {
      const expired = error.name === 'TokenExpiredError';
      return next(new HttpError(401, expired ? 'Tu sesión expiró. Inicia sesión otra vez.' : 'Tu sesión no es válida.', expired ? 'TOKEN_EXPIRED' : 'TOKEN_INVALID'));
    }
  };
}

/** Middleware factory: autorización por rol. */
const authorize = (...roles) => (req, _res, next) =>
  roles.includes(req.user.role) ? next() : next(new HttpError(403, 'No tienes permiso para realizar esta acción.', 'FORBIDDEN'));

module.exports = { ROLES, STAFF, HttpError, text, rules, validName, validEmail, validPhone, validNewPassword, require_, authenticate, authorize };
