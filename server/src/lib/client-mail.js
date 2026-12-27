import { sendMail, smtpConfigured } from './mailer.js';
import { renderBrandEmail } from './email-template.js';
import { publicUrl, supportEmail } from './public-url.js';
import { logEvent } from './app-log.js';

/**
 * Письма клиенту от администратора: шаблоны для быстрых ответов
 * («доступ восстановлен», «оплата не прошла» и т.п.) и уведомления
 * о действиях админа. Все письма собираются в фирменном шаблоне.
 */

const site = () => publicUrl();

export const MAIL_TEMPLATES = [
  { id: 'access_restored', title: 'Доступ восстановлен', subject: 'Доступ к аккаунту CODE QR PRO восстановлен' },
  { id: 'twofa_reset', title: '2FA сброшена', subject: 'Двухфакторная аутентификация отключена администратором' },
  { id: 'password_reset', title: 'Пароль сброшен', subject: 'Пароль CODE QR PRO сброшен администратором' },
  { id: 'premium_granted', title: 'PREMIUM активирован', subject: 'PREMIUM в CODE QR PRO активирован' },
  { id: 'premium_renewed', title: 'Подписка продлена', subject: 'Подписка PREMIUM в CODE QR PRO продлена' },
  { id: 'premium_expiring', title: 'PREMIUM скоро закончится', subject: 'Напоминание: PREMIUM в CODE QR PRO заканчивается' },
  { id: 'premium_expired', title: 'PREMIUM закончился', subject: 'PREMIUM в CODE QR PRO закончился' },
  { id: 'trial_expiring', title: 'Пробный период заканчивается', subject: 'Пробный период PRO в CODE QR PRO заканчивается' },
  { id: 'trial_ended', title: 'Пробный период закончился', subject: 'Пробный период PRO в CODE QR PRO закончился' },
  { id: 'compensation', title: 'Компенсация за инцидент', subject: 'Компенсация: PREMIUM в CODE QR PRO продлён' },
  { id: 'payment_failed', title: 'Оплата не прошла', subject: 'Оплата в CODE QR PRO не прошла' },
  { id: 'account_blocked', title: 'Аккаунт заблокирован', subject: 'Аккаунт CODE QR PRO заблокирован' },
  { id: 'custom', title: 'Своё сообщение', subject: '' }
];

const TEMPLATES = {
  access_restored: () => ({
    subject: 'Доступ к аккаунту CODE QR PRO восстановлен',
    badge: 'Доступ',
    title: 'Доступ восстановлен',
    intro: 'Здравствуйте!\n\nАдминистратор снял ограничение на вход в ваш аккаунт. Можно снова входить с обычным паролем.',
    notice: 'Если вы не запрашивали помощь — просто ответьте на это письмо.',
    ctaLabel: 'Войти в кабинет',
    ctaUrl: `${site()}/login`
  }),
  twofa_reset: () => ({
    subject: 'Двухфакторная аутентификация отключена администратором',
    badge: 'Безопасность',
    title: 'Двухфакторная аутентификация отключена',
    intro: 'Здравствуйте!\n\nАдминистратор сбросил 2FA в вашем аккаунте CODE QR PRO. Вход снова доступен по паролю, все активные сессии завершены.',
    notice: 'Пожалуйста, включите 2FA заново — это займёт минуту.',
    noticeTone: 'warn',
    ctaLabel: 'Включить 2FA',
    ctaUrl: `${site()}/app/security`
  }),
  password_reset: () => ({
    subject: 'Пароль CODE QR PRO сброшен администратором',
    badge: 'Безопасность',
    title: 'Пароль сброшен',
    intro: 'Здравствуйте!\n\nАдминистратор сбросил пароль в вашем аккаунте CODE QR PRO. Временный пароль вам передаст поддержка, при входе его нужно будет сменить.',
    ctaLabel: 'Перейти ко входу',
    ctaUrl: `${site()}/login`
  }),
  premium_granted: (u, vars) => ({
    subject: 'PREMIUM в CODE QR PRO активирован',
    badge: 'PREMIUM',
    title: 'Тариф PREMIUM активирован',
    intro: `Здравствуйте!\n\nАдминистратор активировал тариф PREMIUM${vars.until ? ' до ' + vars.until : ''}. Открыты редактор этикеток, наборы с КИН, печать PDF, Print Bridge и API.`,
    ctaLabel: 'Открыть кабинет',
    ctaUrl: `${site()}/app`
  }),
  premium_renewed: (u, vars) => ({
    subject: 'Подписка PREMIUM в CODE QR PRO продлена',
    badge: 'PREMIUM',
    title: 'Подписка продлена',
    intro: `Здравствуйте!\n\nОплата получена, PREMIUM продлён${vars.until ? ' до ' + vars.until : ''}. Спасибо, что пользуетесь CODE QR PRO!`,
    ctaLabel: 'Открыть кабинет',
    ctaUrl: `${site()}/app`
  }),
  premium_expiring: (u, vars) => ({
    subject: 'Напоминание: PREMIUM в CODE QR PRO заканчивается',
    badge: 'Напоминание',
    title: vars.until ? `PREMIUM заканчивается ${vars.until}` : 'PREMIUM скоро закончится',
    intro: `Здравствуйте!\n\nПодписка PREMIUM${vars.until ? ' заканчивается ' + vars.until : ' скоро заканчивается'}.\nПродлите её заранее — генерация кодов, наборы и печать этикеток продолжат работать без перерыва.`,
    notice: 'На тарифе FREE доступны только базовые лимиты: без редактора этикеток, наборов и API.',
    noticeTone: 'warn',
    ctaLabel: 'Продлить PREMIUM',
    ctaUrl: `${site()}/app/billing`
  }),
  trial_expiring: (u, vars) => ({
    subject: 'Пробный период PRO в CODE QR PRO заканчивается',
    badge: 'Пробный период',
    title: vars.until ? `Пробный период заканчивается ${vars.until}` : 'Пробный период скоро закончится',
    intro: `Здравствуйте!\n\nБесплатный доступ к PRO${vars.until ? ' заканчивается ' + vars.until : ' скоро заканчивается'}. После окончания аккаунт автоматически перейдёт на FREE — деньги не списываются.`,
    notice: 'Чтобы сохранить лимиты PRO и расширенные проверки, оформите подписку заранее.',
    noticeTone: 'warn',
    ctaLabel: 'Выбрать тариф',
    ctaUrl: `${site()}/app/billing`
  }),
  trial_ended: (u, vars) => ({
    subject: 'Пробный период PRO в CODE QR PRO закончился',
    badge: 'Тариф',
    title: 'Пробный период закончился',
    intro: `Здравствуйте!\n\nПробный период PRO${vars.until ? ' (' + vars.until + ')' : ''} завершён — аккаунт переведён на FREE. Деньги не списывались.`,
    notice: 'Данные и история сохранены. Тариф можно оформить в любой момент.',
    ctaLabel: 'Открыть тарифы',
    ctaUrl: `${site()}/app/billing`
  }),
  premium_expired: (u, vars) => ({
    subject: 'PREMIUM в CODE QR PRO закончился',
    badge: 'Тариф',
    title: 'PREMIUM закончился',
    intro: `Здравствуйте!\n\nСрок действия PREMIUM${vars.until ? ' (' + vars.until + ')' : ''} истёк — аккаунт переведён на FREE.`,
    notice: 'Редактор этикеток, наборы с КИН, Print Bridge и API недоступны на FREE. Данные и история сохранены.',
    noticeTone: 'warn',
    ctaLabel: 'Продлить PREMIUM',
    ctaUrl: `${site()}/app/billing`
  }),
  compensation: (u, vars) => ({
    subject: 'Компенсация: PREMIUM в CODE QR PRO продлён',
    badge: 'Компенсация',
    title: 'Мы продлили PREMIUM',
    intro: `Здравствуйте!\n\nИзвините за неудобства. PREMIUM продлён на ${vars.days || 3} дн.${vars.until ? ' — до ' + vars.until : ''}.`,
    notice: vars.reason ? `Комментарий: ${vars.reason}` : '',
    ctaLabel: 'Открыть кабинет',
    ctaUrl: `${site()}/app`
  }),
  payment_failed: () => ({
    subject: 'Оплата в CODE QR PRO не прошла',
    badge: 'Оплата',
    title: 'Платёж не прошёл',
    intro: 'Здравствуйте!\n\nПлатёж не прошёл, подписка не активирована. Обычно причина — лимит карты или отказ банка. Попробуйте ещё раз — это занимает минуту.',
    notice: 'Если деньги всё же списались — ответьте на это письмо, мы проверим.',
    noticeTone: 'warn',
    ctaLabel: 'Повторить оплату',
    ctaUrl: `${site()}/app/billing`
  }),
  account_blocked: (u, vars) => ({
    subject: 'Аккаунт CODE QR PRO заблокирован',
    badge: 'Блокировка',
    title: 'Аккаунт заблокирован',
    intro: 'Здравствуйте!\n\nДоступ к аккаунту CODE QR PRO заблокирован администратором.',
    notice: vars.reason ? `Причина: ${vars.reason}` : '',
    noticeTone: 'danger',
    ctaLabel: 'Написать в поддержку',
    ctaUrl: `mailto:${supportEmail()}`
  })
};

export function mailTemplateList() {
  return MAIL_TEMPLATES.map((t) => ({ ...t }));
}

// Явный switch вместо TEMPLATES[template]: пользовательское имя шаблона
// не должно выбирать произвольное свойство объекта (constructor, __proto__ и т.п.).
function buildTemplatePayload(template, user, vars) {
  switch (template) {
    case 'access_restored': return TEMPLATES.access_restored(user, vars);
    case 'twofa_reset': return TEMPLATES.twofa_reset(user, vars);
    case 'password_reset': return TEMPLATES.password_reset(user, vars);
    case 'premium_granted': return TEMPLATES.premium_granted(user, vars);
    case 'premium_renewed': return TEMPLATES.premium_renewed(user, vars);
    case 'premium_expiring': return TEMPLATES.premium_expiring(user, vars);
    case 'premium_expired': return TEMPLATES.premium_expired(user, vars);
    case 'trial_expiring': return TEMPLATES.trial_expiring(user, vars);
    case 'trial_ended': return TEMPLATES.trial_ended(user, vars);
    case 'compensation': return TEMPLATES.compensation(user, vars);
    case 'payment_failed': return TEMPLATES.payment_failed(user, vars);
    case 'account_blocked': return TEMPLATES.account_blocked(user, vars);
    default: return null;
  }
}

/** Отправка письма клиенту. Бросает ошибку, если SMTP не настроен или отправка не удалась. */
export async function sendClientMessage(user, { template = 'custom', subject = '', text = '', vars = {} } = {}) {
  if (!smtpConfigured()) throw new Error('Почта (SMTP) не настроена — письмо не отправить');
  if (!user?.email) throw new Error('У клиента нет email');
  let payload;
  if (template === 'custom') {
    const s = String(subject || '').trim().slice(0, 200);
    const t = String(text || '').trim().slice(0, 5000);
    if (!s || !t) throw new Error('Заполните тему и текст письма');
    payload = { subject: s, title: s, badge: 'Сообщение', intro: t, ctaLabel: 'Открыть кабинет', ctaUrl: `${site()}/app` };
  } else {
    payload = buildTemplatePayload(template, user, vars || {});
    if (!payload) throw new Error('Неизвестный шаблон письма');
  }
  const { html, text: plain } = renderBrandEmail({
    title: payload.title,
    preheader: payload.intro?.split('\n')[0] || payload.subject,
    badge: payload.badge,
    intro: payload.intro,
    notice: payload.notice,
    noticeTone: payload.noticeTone,
    ctaLabel: payload.ctaLabel,
    ctaUrl: payload.ctaUrl,
    secondaryLabel: payload.secondaryLabel,
    secondaryUrl: payload.secondaryUrl
  });
  await sendMail({ to: user.email, subject: payload.subject, text: plain, html });
  return { ok: true, subject: payload.subject };
}

/** Уведомление клиента о действии админа: не блокирует действие и не ломает его ошибкой. */
export async function notifyClient(user, template, vars = {}) {
  if (!smtpConfigured()) return false;
  try {
    await sendClientMessage(user, { template, vars });
    return true;
  } catch (e) {
    logEvent({
      level: 'warn',
      source: 'mail',
      event: 'client_notify_failed',
      message: `Не удалось отправить письмо «${template}» на ${user?.email || '—'}: ${String(e?.message || e)}`,
      meta: { template, userId: user?.id ?? null }
    });
    return false;
  }
}

/** HTML письма для предпросмотра в админке (без отправки). */
export function previewClientMessage(user, { template = 'custom', subject = '', text = '', vars = {} } = {}) {
  const payload = (template === 'custom' ? null : buildTemplatePayload(template, user || {}, vars || {}))
    || { subject: subject || 'Сообщение', title: subject || 'Сообщение', badge: 'Сообщение', intro: text || '', ctaLabel: 'Открыть кабинет', ctaUrl: `${site()}/app` };
  const rendered = renderBrandEmail({
    title: payload.title,
    preheader: payload.intro,
    badge: payload.badge,
    intro: payload.intro,
    notice: payload.notice,
    noticeTone: payload.noticeTone,
    ctaLabel: payload.ctaLabel,
    ctaUrl: payload.ctaUrl
  });
  return { subject: payload.subject, html: rendered.html, text: rendered.text };
}
