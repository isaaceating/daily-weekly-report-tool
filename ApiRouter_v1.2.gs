/*******************************************************
 * ApiRouter_v1.2
 * Standalone Web App API router for DailyTaskReminder v2.0
 * and WeeklyReport v2.0 in the same Apps Script project
 *
 * 功能：
 * 1. 提供單一 doPost(e) 入口
 * 2. 驗證 API token
 * 3. 依 action 分流到 Daily / Weekly 功能
 * 4. 相容舊版：仍保留 ScriptProperties / trigger 管理
 * 5. v1.2 新增：send_daily_now / send_weekly_now 可直接接受 recipients，支援容器 Sheet 自管收件人與 trigger
 *******************************************************/

const API_ROUTER_CONFIG = {
  API_TOKEN: 'MY_SECRET_123',
  PROP_RECIPIENTS: 'PERSONAL_RECIPIENTS',
  PROP_DAILY_HOUR: 'PERSONAL_DAILY_HOUR',
  PROP_DAILY_ENABLED: 'PERSONAL_DAILY_ENABLED',
  PROP_WEEKLY_WEEKDAY: 'PERSONAL_WEEKLY_WEEKDAY',
  PROP_WEEKLY_HOUR: 'PERSONAL_WEEKLY_HOUR',
  PROP_WEEKLY_ENABLED: 'PERSONAL_WEEKLY_ENABLED',
  PROP_LANGUAGE: 'PERSONAL_LANGUAGE'
};

const API_ROUTER_I18N = {
  zh: {
    dailySent: '日報已寄送。',
    weeklySent: '週報已寄送。',
    recipientsSaved: '收信人名單已儲存。',
    dailyScheduleSaved: '日報寄信時間已儲存。',
    weeklyScheduleSaved: '週報星期與時間已儲存。',
    dailyEnabled: '日報自動寄信已開啟。',
    dailyDisabled: '日報自動寄信已關閉。',
    weeklyEnabled: '週報自動寄信已開啟。',
    weeklyDisabled: '週報自動寄信已關閉。',
    settingsLoaded: '已取得目前設定。',
    invalidAction: '不支援的 action',
    unauthorized: 'Unauthorized',
    recipientsRequired: '請先設定收信人 Email。',
    dailyHourRequired: '請先設定日報寄信時間。',
    weeklyScheduleRequired: '請先設定週報星期與時間。'
  },
  en: {
    dailySent: 'Daily report has been sent.',
    weeklySent: 'Weekly report has been sent.',
    recipientsSaved: 'Recipient list has been saved.',
    dailyScheduleSaved: 'Daily send time has been saved.',
    weeklyScheduleSaved: 'Weekly day and time have been saved.',
    dailyEnabled: 'Daily auto send has been enabled.',
    dailyDisabled: 'Daily auto send has been disabled.',
    weeklyEnabled: 'Weekly auto send has been enabled.',
    weeklyDisabled: 'Weekly auto send has been disabled.',
    settingsLoaded: 'Current settings loaded.',
    invalidAction: 'Unsupported action',
    unauthorized: 'Unauthorized',
    recipientsRequired: 'Please set recipient emails first.',
    dailyHourRequired: 'Please set the daily send hour first.',
    weeklyScheduleRequired: 'Please set the weekly day and hour first.'
  }
};

function doPost(e) {
  try {
    const req = parseApiRequest_(e);
    validateApiToken_(req);
    const lang = normalizeApiLang_(req.lang || getPersonalSettings_().language);
    const t = API_ROUTER_I18N[lang];
    let result;

    switch (req.action) {
      case 'send_daily_now':
        result = handleSendDailyNow_(req, lang, t);
        break;
      case 'send_weekly_now':
        result = handleSendWeeklyNow_(req, lang, t);
        break;
      case 'save_recipients':
        result = handleSaveRecipients_(req, lang, t);
        break;
      case 'save_daily_schedule':
        result = handleSaveDailySchedule_(req, lang, t);
        break;
      case 'save_weekly_schedule':
        result = handleSaveWeeklySchedule_(req, lang, t);
        break;
      case 'enable_daily_schedule':
        result = handleEnableDailySchedule_(lang, t);
        break;
      case 'disable_daily_schedule':
        result = handleDisableDailySchedule_(t);
        break;
      case 'enable_weekly_schedule':
        result = handleEnableWeeklySchedule_(lang, t);
        break;
      case 'disable_weekly_schedule':
        result = handleDisableWeeklySchedule_(t);
        break;
      case 'get_settings':
        result = handleGetSettings_(lang, t);
        break;
      default:
        throw new Error(t.invalidAction + ': ' + String(req.action || ''));
    }

    return jsonOutput_({ ok: true, action: req.action, message: result.message || 'Success', data: result.data || null });
  } catch (err) {
    return jsonOutput_({ ok: false, message: err && err.message ? err.message : String(err) });
  }
}

function parseApiRequest_(e) {
  const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
  const obj = JSON.parse(raw || '{}');
  return obj && typeof obj === 'object' ? obj : {};
}

function validateApiToken_(req) {
  if (!req || req.apiToken !== API_ROUTER_CONFIG.API_TOKEN) {
    throw new Error(API_ROUTER_I18N.en.unauthorized);
  }
}

function normalizeApiLang_(lang) {
  return lang === 'en' ? 'en' : 'zh';
}

function jsonOutput_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function getScriptProps_() {
  return PropertiesService.getScriptProperties();
}

function getPersonalSettings_() {
  const props = getScriptProps_();
  const recipients = String(props.getProperty(API_ROUTER_CONFIG.PROP_RECIPIENTS) || '');
  const dailyHour = props.getProperty(API_ROUTER_CONFIG.PROP_DAILY_HOUR);
  const weeklyWeekday = props.getProperty(API_ROUTER_CONFIG.PROP_WEEKLY_WEEKDAY);
  const weeklyHour = props.getProperty(API_ROUTER_CONFIG.PROP_WEEKLY_HOUR);
  return {
    recipients: recipients,
    recipientsArray: splitRecipients_(recipients),
    recipientsDisplay: recipients || '',
    dailyHour: dailyHour === null ? '' : Number(dailyHour),
    dailyEnabled: props.getProperty(API_ROUTER_CONFIG.PROP_DAILY_ENABLED) === 'true',
    weeklyWeekday: weeklyWeekday === null ? '' : Number(weeklyWeekday),
    weeklyHour: weeklyHour === null ? '' : Number(weeklyHour),
    weeklyEnabled: props.getProperty(API_ROUTER_CONFIG.PROP_WEEKLY_ENABLED) === 'true',
    language: normalizeApiLang_(props.getProperty(API_ROUTER_CONFIG.PROP_LANGUAGE))
  };
}

function saveLanguage_(lang) {
  getScriptProps_().setProperty(API_ROUTER_CONFIG.PROP_LANGUAGE, normalizeApiLang_(lang));
}

function handleSendDailyNow_(req, lang, t) {
  saveLanguage_(lang);
  const directRecipients = splitRecipients_(req && req.recipients);
  const recipientArray = directRecipients.length ? directRecipients : getPersonalSettings_().recipientsArray;
  if (!recipientArray.length) throw new Error(t.recipientsRequired);

  const result = sendDailyTaskReminderToRecipients_(recipientArray, lang);
  return {
    message: t.dailySent,
    data: {
      to: result.to || recipientArray.join(','),
      subject: result.subject || ''
    }
  };
}

function handleSendWeeklyNow_(req, lang, t) {
  saveLanguage_(lang);
  const directRecipients = splitRecipients_(req && req.recipients);
  const recipientArray = directRecipients.length ? directRecipients : getPersonalSettings_().recipientsArray;
  if (!recipientArray.length) throw new Error(t.recipientsRequired);

  const result = sendWeeklyReportToRecipients_(recipientArray, lang);
  return {
    message: t.weeklySent,
    data: {
      to: result.to || recipientArray.join(',')
    }
  };
}

function handleSaveRecipients_(req, lang, t) {
  const recipients = normalizeRecipients_(req.recipients);
  getScriptProps_().setProperty(API_ROUTER_CONFIG.PROP_RECIPIENTS, recipients.join(','));
  saveLanguage_(lang);
  return { message: t.recipientsSaved, data: getPersonalSettings_() };
}

function handleSaveDailySchedule_(req, lang, t) {
  const hour = normalizeHour_(req.dailyHour);
  const props = getScriptProps_();
  props.setProperty(API_ROUTER_CONFIG.PROP_DAILY_HOUR, String(hour));
  saveLanguage_(lang);
  return { message: t.dailyScheduleSaved, data: getPersonalSettings_() };
}

function handleSaveWeeklySchedule_(req, lang, t) {
  const weekday = normalizeWeekday_(req.weeklyWeekday);
  const hour = normalizeHour_(req.weeklyHour);
  const props = getScriptProps_();
  props.setProperty(API_ROUTER_CONFIG.PROP_WEEKLY_WEEKDAY, String(weekday));
  props.setProperty(API_ROUTER_CONFIG.PROP_WEEKLY_HOUR, String(hour));
  saveLanguage_(lang);
  return { message: t.weeklyScheduleSaved, data: getPersonalSettings_() };
}

function handleEnableDailySchedule_(lang, t) {
  saveLanguage_(lang);
  const settings = getPersonalSettings_();
  ensureRecipients_(settings, t);
  if (settings.dailyHour === '') throw new Error(t.dailyHourRequired);
  deleteTriggersByHandler_('sendConfiguredDailyTaskReminder_');
  getScriptProps_().setProperty(API_ROUTER_CONFIG.PROP_DAILY_ENABLED, 'true');
  ScriptApp.newTrigger('sendConfiguredDailyTaskReminder_').timeBased().everyDays(1).atHour(settings.dailyHour).create();
  return { message: t.dailyEnabled, data: getPersonalSettings_() };
}

function handleDisableDailySchedule_(t) {
  deleteTriggersByHandler_('sendConfiguredDailyTaskReminder_');
  getScriptProps_().setProperty(API_ROUTER_CONFIG.PROP_DAILY_ENABLED, 'false');
  return { message: t.dailyDisabled, data: getPersonalSettings_() };
}

function handleEnableWeeklySchedule_(lang, t) {
  saveLanguage_(lang);
  const settings = getPersonalSettings_();
  ensureRecipients_(settings, t);
  if (settings.weeklyWeekday === '' || settings.weeklyHour === '') throw new Error(t.weeklyScheduleRequired);
  deleteTriggersByHandler_('sendConfiguredWeeklyReport_');
  getScriptProps_().setProperty(API_ROUTER_CONFIG.PROP_WEEKLY_ENABLED, 'true');
  ScriptApp.newTrigger('sendConfiguredWeeklyReport_').timeBased().onWeekDay(toScriptWeekday_(settings.weeklyWeekday)).atHour(settings.weeklyHour).create();
  return { message: t.weeklyEnabled, data: getPersonalSettings_() };
}

function handleDisableWeeklySchedule_(t) {
  deleteTriggersByHandler_('sendConfiguredWeeklyReport_');
  getScriptProps_().setProperty(API_ROUTER_CONFIG.PROP_WEEKLY_ENABLED, 'false');
  return { message: t.weeklyDisabled, data: getPersonalSettings_() };
}

function handleGetSettings_(lang, t) {
  saveLanguage_(lang);
  return { message: t.settingsLoaded, data: getPersonalSettings_() };
}

function deleteTriggersByHandler_(handlerName) {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === handlerName) ScriptApp.deleteTrigger(trigger);
  });
}

function normalizeRecipients_(recipients) {
  const list = splitRecipients_(recipients).filter(function(item) { return !!item; });
  if (!list.length) throw new Error('recipients is required');
  return list;
}

function splitRecipients_(recipients) {
  return String(recipients || '').replace(/\n/g, ',').split(',').map(function(item) {
    return String(item || '').trim();
  }).filter(function(item) { return !!item; });
}

function normalizeHour_(value) {
  const hour = Number(value);
  if (isNaN(hour) || hour < 0 || hour > 23 || Math.floor(hour) !== hour) {
    throw new Error('daily/weekly hour must be an integer between 0 and 23');
  }
  return hour;
}

function normalizeWeekday_(value) {
  const weekday = Number(value);
  if (isNaN(weekday) || weekday < 1 || weekday > 7 || Math.floor(weekday) !== weekday) {
    throw new Error('weeklyWeekday must be an integer between 1 and 7');
  }
  return weekday;
}

function ensureRecipients_(settings, t) {
  if (!settings.recipientsArray || !settings.recipientsArray.length) {
    throw new Error(t.recipientsRequired);
  }
}

function toScriptWeekday_(weekday) {
  switch (Number(weekday)) {
    case 1: return ScriptApp.WeekDay.MONDAY;
    case 2: return ScriptApp.WeekDay.TUESDAY;
    case 3: return ScriptApp.WeekDay.WEDNESDAY;
    case 4: return ScriptApp.WeekDay.THURSDAY;
    case 5: return ScriptApp.WeekDay.FRIDAY;
    case 6: return ScriptApp.WeekDay.SATURDAY;
    case 7: return ScriptApp.WeekDay.SUNDAY;
    default: throw new Error('Invalid weekday');
  }
}

function sendConfiguredDailyTaskReminder_() {
  const settings = getPersonalSettings_();
  if (!settings.dailyEnabled) return;
  if (!settings.recipientsArray.length) return;
  sendDailyTaskReminderToRecipients_(settings.recipientsArray, settings.language);
}

function sendConfiguredWeeklyReport_() {
  const settings = getPersonalSettings_();
  if (!settings.weeklyEnabled) return;
  if (!settings.recipientsArray.length) return;
  sendWeeklyReportToRecipients_(settings.recipientsArray, settings.language);
}
