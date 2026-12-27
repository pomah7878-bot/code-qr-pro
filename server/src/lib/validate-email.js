// Проверка email для форм и писем. Длина ограничена до запуска регулярки,
// а классы символов домена не включают точку, поэтому бэктрекинга нет.
const MAX_EMAIL_LENGTH = 254;
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;

export function isValidEmail(value) {
  const email = String(value ?? '').trim();
  return email.length <= MAX_EMAIL_LENGTH && EMAIL_RE.test(email);
}
