import { ValidatorFn } from '@angular/forms';
import rules from './form-rules.json';
import { localDate } from './dates';

export { rules };

const namePattern = new RegExp(rules.namePattern, 'u');
const emailPattern = new RegExp(rules.emailPattern, 'i');
const phonePattern = new RegExp(rules.phonePattern);
const encoder = new TextEncoder();

export function textField(min: number, max: number, pattern?: RegExp): ValidatorFn {
  return control => {
    const value = String(control.value ?? '').trim();
    if (value.length < min || value.length > max || (value && pattern && !pattern.test(value))) {
      return { format: true };
    }
    return null;
  };
}

export const nameField = (min = 3) => textField(min, rules.nameMax, namePattern);
export const emailField = textField(1, rules.emailMax, emailPattern);
export const validEmail = (value: string) => value.length <= rules.emailMax && emailPattern.test(value);

export const validPhone = (value: string) => phonePattern.test(value);

export function displayPhone(value: string): string {
  const phone = value.trim();
  if (!/^\+?[0-9 ()-]+$/.test(phone)) return phone;
  const digits = phone.replace(/\D/g, '');
  const localNumber = phone.startsWith('+51') && digits.length === 11 ? digits.slice(2) : digits;
  return validPhone(localNumber) ? localNumber : phone;
}

export function validHttpsLink(value: string): boolean {
  try {
    return value.length <= 2048 && new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
}

export function phoneField(required: boolean): ValidatorFn {
  return control => {
    const value = String(control.value ?? '').trim();
    if (!value) return required ? { required: true } : null;
    return validPhone(value) ? null : { format: true };
  };
}

export function newPassword(required: boolean): ValidatorFn {
  return control => {
    const value = String(control.value ?? '');
    if (!value && !required) return null;
    return value.length >= rules.passwordMin && value.trim() &&
      encoder.encode(value).length <= rules.passwordMaxBytes ? null : { format: true };
  };
}

export function matchingPasswords(source: string, repeat: string): ValidatorFn {
  return group => {
    const value = group.get(repeat)?.value;
    return value && value !== group.get(source)?.value ? { mismatch: true } : null;
  };
}

export function calendarField(bound: string, side: 'min' | 'max'): ValidatorFn {
  return control => {
    const value = String(control.value ?? '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return { date: true };
    const date = new Date(value + 'T00:00:00');
    if (Number.isNaN(date.getTime()) || localDate(date) !== value) return { date: true };
    return (side === 'min' ? value >= bound : value <= bound) ? null : { dateRange: true };
  };
}
