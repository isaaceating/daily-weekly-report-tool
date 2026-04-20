/*******************************************************
 * menu.gs v2.0
 * 日週報通知選單（Container-bound）
 *
 * Daily / Weekly Tool v3.0 更新重點：
 * 1. 日報 / 週報的 create trigger 改由容器 Sheet 建立
 * 2. 收信人、寄信時間、開關狀態改存於 UserProperties
 * 3. 其他 DailyTaskReminder / WeeklyReport 主功能維持不變
 * 4. 仍透過 UrlFetchApp 呼叫外部 Standalone Web App API 寄信
 *******************************************************/

const MENU_CONFIG = {
  DEFAULT_LANGUAGE: 'zh',
  API_URL: 'https://script.google.com/macros/s/AKfycbwUvOCZY1EZHbl3spbLafvyQSrw3PZpk5sz6rGFxcSeZdW6RM0X8BmFm-vPZTEEj7Gm/exec',
  API_TOKEN: 'MY_SECRET_123',
  USER_PROP_LANG_KEY: 'REPORT_MENU_LANGUAGE',
  USER_PROP_RECIPIENTS: 'REPORT_RECIPIENTS',
  USER_PROP_DAILY_HOUR: 'REPORT_DAILY_HOUR',
  USER_PROP_DAILY_ENABLED: 'REPORT_DAILY_ENABLED',
  USER_PROP_WEEKLY_WEEKDAY: 'REPORT_WEEKLY_WEEKDAY',
  USER_PROP_WEEKLY_HOUR: 'REPORT_WEEKLY_HOUR',
  USER_PROP_WEEKLY_ENABLED: 'REPORT_WEEKLY_ENABLED',
  DAILY_TRIGGER_HANDLER: 'containerSendConfiguredDailyTaskReminder_',
  WEEKLY_TRIGGER_HANDLER: 'containerSendConfiguredWeeklyReport_'
};

const MENU_LANG = {
  zh: {
    MENU_NAME: '日週報通知',
    SEND_DAILY: '寄送日報',
    SEND_WEEKLY: '寄送週報',
    SET_RECIPIENTS: '設定收信人 Email',
    DAILY_SETTINGS: '自動日報設定',
    WEEKLY_SETTINGS: '自動週報設定',
    SET_DAILY_TIME: '設定日報寄信時間',
    ENABLE_DAILY: '開啟日報自動寄信',
    DISABLE_DAILY: '關閉日報自動寄信',
    SET_WEEKLY_SCHEDULE: '設定週報星期與時間',
    ENABLE_WEEKLY: '開啟週報自動寄信',
    DISABLE_WEEKLY: '關閉週報自動寄信',
    VIEW_SETTINGS: '查看目前設定',
    LANGUAGE_MENU: '語言',
    LANGUAGE_ZH: '中文',
    LANGUAGE_EN: 'English',
    ALERT_LANG_SET_ZH: '語言已切換為中文。',
    ALERT_LANG_SET_EN: 'Language has been switched to English.',
    PROMPT_RECIPIENTS_TITLE: '設定收信人 Email',
    PROMPT_RECIPIENTS_MSG: '請輸入收信人 Email，多個可用逗號分隔。\n例如：a@company.com, b@gmail.com',
    PROMPT_DAILY_TITLE: '設定日報寄信時間',
    PROMPT_DAILY_MSG: '請輸入日報寄信小時（0~23）。\n例如：7 代表每天約 07:00 寄送。',
    PROMPT_WEEKLY_DAY_TITLE: '設定週報星期',
    PROMPT_WEEKLY_DAY_MSG: '請輸入週報寄送星期（1~7）。\n1=週一, 2=週二, ... 7=週日',
    PROMPT_WEEKLY_HOUR_TITLE: '設定週報寄信時間',
    PROMPT_WEEKLY_HOUR_MSG: '請輸入週報寄信小時（0~23）。\n例如：7 代表約 07:00 寄送。',
    SETTINGS_TITLE: '目前設定',
    SETTINGS_RECIPIENTS: '收信人名單',
    SETTINGS_DAILY: '日報自動寄信',
    SETTINGS_DAILY_HOUR: '日報寄信時間',
    SETTINGS_WEEKLY: '週報自動寄信',
    SETTINGS_WEEKLY_DAY: '週報寄信星期',
    SETTINGS_WEEKLY_HOUR: '週報寄信時間',
    SETTINGS_LANGUAGE: '語言',
    SETTINGS_TRIGGER_MODE: 'Trigger 建立位置',
    SETTINGS_TRIGGER_MODE_VALUE: '此 Sheet 容器',
    ENABLED: '開啟',
    DISABLED: '關閉',
    NOT_SET: '未設定',
    DAILY_SENT: '日報已寄送。',
    WEEKLY_SENT: '週報已寄送。',
    RECIPIENTS_SAVED: '收信人名單已儲存。',
    DAILY_SAVED: '日報寄信時間已儲存。',
    WEEKLY_SAVED: '週報星期與時間已儲存。',
    DAILY_ENABLED_MSG: '日報自動寄信已開啟，Trigger 已建立在此 Sheet。',
    DAILY_DISABLED_MSG: '日報自動寄信已關閉，Trigger 已刪除。',
    WEEKLY_ENABLED_MSG: '週報自動寄信已開啟，Trigger 已建立在此 Sheet。',
    WEEKLY_DISABLED_MSG: '週報自動寄信已關閉，Trigger 已刪除。',
    ERROR_PREFIX: '執行失敗：',
    UNKNOWN_ERROR: '未知錯誤',
    WEEKDAY_NAMES: ['週一','週二','週三','週四','週五','週六','週日']
  },
  en: {
    MENU_NAME: 'Task Reports',
    SEND_DAILY: 'Send Daily Report',
    SEND_WEEKLY: 'Send Weekly Report',
    SET_RECIPIENTS: 'Set Recipient Emails',
    DAILY_SETTINGS: 'Daily Settings',
    WEEKLY_SETTINGS: 'Weekly Settings',
    SET_DAILY_TIME: 'Set Daily Send Time',
    ENABLE_DAILY: 'Enable Daily Auto Send',
    DISABLE_DAILY: 'Disable Daily Auto Send',
    SET_WEEKLY_SCHEDULE: 'Set Weekly Day & Time',
    ENABLE_WEEKLY: 'Enable Weekly Auto Send',
    DISABLE_WEEKLY: 'Disable Weekly Auto Send',
    VIEW_SETTINGS: 'View Current Settings',
    LANGUAGE_MENU: 'Language',
    LANGUAGE_ZH: '中文',
    LANGUAGE_EN: 'English',
    ALERT_LANG_SET_ZH: '語言已切換為中文。',
    ALERT_LANG_SET_EN: 'Language has been switched to English.',
    PROMPT_RECIPIENTS_TITLE: 'Set Recipient Emails',
    PROMPT_RECIPIENTS_MSG: 'Enter recipient emails. Separate multiple emails with commas.\nExample: a@company.com, b@gmail.com',
    PROMPT_DAILY_TITLE: 'Set Daily Send Time',
    PROMPT_DAILY_MSG: 'Enter the daily send hour (0~23).\nExample: 7 means around 07:00 every day.',
    PROMPT_WEEKLY_DAY_TITLE: 'Set Weekly Day',
    PROMPT_WEEKLY_DAY_MSG: 'Enter the weekly send day (1~7).\n1=Monday, 2=Tuesday, ... 7=Sunday',
    PROMPT_WEEKLY_HOUR_TITLE: 'Set Weekly Send Time',
    PROMPT_WEEKLY_HOUR_MSG: 'Enter the weekly send hour (0~23).\nExample: 7 means around 07:00.',
    SETTINGS_TITLE: 'Current Settings',
    SETTINGS_RECIPIENTS: 'Recipient List',
    SETTINGS_DAILY: 'Daily Auto Send',
    SETTINGS_DAILY_HOUR: 'Daily Send Time',
    SETTINGS_WEEKLY: 'Weekly Auto Send',
    SETTINGS_WEEKLY_DAY: 'Weekly Send Day',
    SETTINGS_WEEKLY_HOUR: 'Weekly Send Time',
    SETTINGS_LANGUAGE: 'Language',
    SETTINGS_TRIGGER_MODE: 'Trigger Location',
    SETTINGS_TRIGGER_MODE_VALUE: 'This Sheet container',
    ENABLED: 'Enabled',
    DISABLED: 'Disabled',
    NOT_SET: 'Not set',
    DAILY_SENT: 'Daily report has been sent.',
    WEEKLY_SENT: 'Weekly report has been sent.',
    RECIPIENTS_SAVED: 'Recipient list has been saved.',
    DAILY_SAVED: 'Daily send time has been saved.',
    WEEKLY_SAVED: 'Weekly day and time have been saved.',
    DAILY_ENABLED_MSG: 'Daily auto send has been enabled. Trigger created in this Sheet.',
    DAILY_DISABLED_MSG: 'Daily auto send has been disabled. Trigger deleted.',
    WEEKLY_ENABLED_MSG: 'Weekly auto send has been enabled. Trigger created in this Sheet.',
    WEEKLY_DISABLED_MSG: 'Weekly auto send has been disabled. Trigger deleted.',
    ERROR_PREFIX: 'Execution failed: ',
    UNKNOWN_ERROR: 'Unknown error',
    WEEKDAY_NAMES: ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday']
  }
};

function onOpen() {
  buildMenu_();
}

function buildMenu_() {
  const ui = SpreadsheetApp.getUi();
  const t = getMenuText_();

  const dailySubMenu = ui.createMenu(t.DAILY_SETTINGS)
    .addItem(t.SET_DAILY_TIME, 'menuSetDailyTime')
    .addItem(t.ENABLE_DAILY, 'menuEnableDaily')
    .addItem(t.DISABLE_DAILY, 'menuDisableDaily');

  const weeklySubMenu = ui.createMenu(t.WEEKLY_SETTINGS)
    .addItem(t.SET_WEEKLY_SCHEDULE, 'menuSetWeeklySchedule')
    .addItem(t.ENABLE_WEEKLY, 'menuEnableWeekly')
    .addItem(t.DISABLE_WEEKLY, 'menuDisableWeekly');

  const languageSubMenu = ui.createMenu(t.LANGUAGE_MENU)
    .addItem(t.LANGUAGE_ZH, 'setLanguageZh')
    .addItem(t.LANGUAGE_EN, 'setLanguageEn');

  ui.createMenu(t.MENU_NAME)
    .addItem(t.SEND_DAILY, 'menuSendDailyReport')
    .addItem(t.SEND_WEEKLY, 'menuSendWeeklyReport')
    .addItem(t.SET_RECIPIENTS, 'menuSetRecipients')
    .addSubMenu(dailySubMenu)
    .addSubMenu(weeklySubMenu)
    .addSeparator()
    .addItem(t.VIEW_SETTINGS, 'menuViewSettings')
    .addSubMenu(languageSubMenu)
    .addToUi();
}

function getUserProps_() {
  return PropertiesService.getUserProperties();
}

function getCurrentLanguage_() {
  return getUserProps_().getProperty(MENU_CONFIG.USER_PROP_LANG_KEY) || MENU_CONFIG.DEFAULT_LANGUAGE;
}

function setCurrentLanguage_(lang) {
  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_LANG_KEY, lang === 'en' ? 'en' : 'zh');
}

function setLanguageZh() {
  setCurrentLanguage_('zh');
  buildMenu_();
  SpreadsheetApp.getUi().alert(MENU_LANG.zh.ALERT_LANG_SET_ZH);
}

function setLanguageEn() {
  setCurrentLanguage_('en');
  buildMenu_();
  SpreadsheetApp.getUi().alert(MENU_LANG.en.ALERT_LANG_SET_EN);
}

function menuSendDailyReport() {
  const t = getMenuText_();
  const settings = getLocalSettings_();
  ensureLocalRecipients_(settings, t);
  const result = callExternalApi_({
    action: 'send_daily_now',
    recipients: settings.recipients,
    lang: settings.language
  });
  showApiResult_(result, t.DAILY_SENT);
}

function menuSendWeeklyReport() {
  const t = getMenuText_();
  const settings = getLocalSettings_();
  ensureLocalRecipients_(settings, t);
  const result = callExternalApi_({
    action: 'send_weekly_now',
    recipients: settings.recipients,
    lang: settings.language
  });
  showApiResult_(result, t.WEEKLY_SENT);
}

function menuSetRecipients() {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  const current = getLocalSettings_();
  const response = ui.prompt(
    t.PROMPT_RECIPIENTS_TITLE,
    t.PROMPT_RECIPIENTS_MSG + '\n\nCurrent: ' + (current.recipientsDisplay || t.NOT_SET),
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;

  const value = normalizeRecipientInput_(response.getResponseText());
  if (!value) {
    ui.alert(t.ERROR_PREFIX + t.NOT_SET);
    return;
  }

  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_RECIPIENTS, value);
  ui.alert(t.RECIPIENTS_SAVED);
}

function menuSetDailyTime() {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  const current = getLocalSettings_();
  const response = ui.prompt(
    t.PROMPT_DAILY_TITLE,
    t.PROMPT_DAILY_MSG + '\n\nCurrent: ' + (formatHour_(current.dailyHour, t) || t.NOT_SET),
    ui.ButtonSet.OK_CANCEL
  );
  if (response.getSelectedButton() !== ui.Button.OK) return;

  const hour = parseHourInput_(response.getResponseText());
  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_DAILY_HOUR, String(hour));
  ui.alert(t.DAILY_SAVED);
}

function menuEnableDaily() {
  const t = getMenuText_();
  const settings = getLocalSettings_();
  ensureLocalRecipients_(settings, t);
  if (settings.dailyHour === '') throw new Error('Please set daily send hour first.');

  deleteTriggersByHandler_(MENU_CONFIG.DAILY_TRIGGER_HANDLER);
  ScriptApp.newTrigger(MENU_CONFIG.DAILY_TRIGGER_HANDLER)
    .timeBased()
    .everyDays(1)
    .atHour(Number(settings.dailyHour))
    .create();

  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_DAILY_ENABLED, 'true');
  SpreadsheetApp.getUi().alert(t.DAILY_ENABLED_MSG);
}

function menuDisableDaily() {
  const t = getMenuText_();
  deleteTriggersByHandler_(MENU_CONFIG.DAILY_TRIGGER_HANDLER);
  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_DAILY_ENABLED, 'false');
  SpreadsheetApp.getUi().alert(t.DAILY_DISABLED_MSG);
}

function menuSetWeeklySchedule() {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  const current = getLocalSettings_();

  const dayResponse = ui.prompt(
    t.PROMPT_WEEKLY_DAY_TITLE,
    t.PROMPT_WEEKLY_DAY_MSG + '\n\nCurrent: ' + (formatWeekday_(current.weeklyWeekday, t) || t.NOT_SET),
    ui.ButtonSet.OK_CANCEL
  );
  if (dayResponse.getSelectedButton() !== ui.Button.OK) return;
  const weekday = parseWeekdayInput_(dayResponse.getResponseText());

  const hourResponse = ui.prompt(
    t.PROMPT_WEEKLY_HOUR_TITLE,
    t.PROMPT_WEEKLY_HOUR_MSG + '\n\nCurrent: ' + (formatHour_(current.weeklyHour, t) || t.NOT_SET),
    ui.ButtonSet.OK_CANCEL
  );
  if (hourResponse.getSelectedButton() !== ui.Button.OK) return;
  const hour = parseHourInput_(hourResponse.getResponseText());

  const props = getUserProps_();
  props.setProperty(MENU_CONFIG.USER_PROP_WEEKLY_WEEKDAY, String(weekday));
  props.setProperty(MENU_CONFIG.USER_PROP_WEEKLY_HOUR, String(hour));
  ui.alert(t.WEEKLY_SAVED);
}

function menuEnableWeekly() {
  const t = getMenuText_();
  const settings = getLocalSettings_();
  ensureLocalRecipients_(settings, t);
  if (settings.weeklyWeekday === '' || settings.weeklyHour === '') {
    throw new Error('Please set weekly day and hour first.');
  }

  deleteTriggersByHandler_(MENU_CONFIG.WEEKLY_TRIGGER_HANDLER);
  ScriptApp.newTrigger(MENU_CONFIG.WEEKLY_TRIGGER_HANDLER)
    .timeBased()
    .onWeekDay(toScriptWeekday_(settings.weeklyWeekday))
    .atHour(Number(settings.weeklyHour))
    .create();

  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_WEEKLY_ENABLED, 'true');
  SpreadsheetApp.getUi().alert(t.WEEKLY_ENABLED_MSG);
}

function menuDisableWeekly() {
  const t = getMenuText_();
  deleteTriggersByHandler_(MENU_CONFIG.WEEKLY_TRIGGER_HANDLER);
  getUserProps_().setProperty(MENU_CONFIG.USER_PROP_WEEKLY_ENABLED, 'false');
  SpreadsheetApp.getUi().alert(t.WEEKLY_DISABLED_MSG);
}

function menuViewSettings() {
  const t = getMenuText_();
  const data = getLocalSettings_();
  const message = [
    t.SETTINGS_RECIPIENTS + ': ' + (data.recipientsDisplay || t.NOT_SET),
    t.SETTINGS_DAILY + ': ' + (data.dailyEnabled ? t.ENABLED : t.DISABLED),
    t.SETTINGS_DAILY_HOUR + ': ' + (formatHour_(data.dailyHour, t) || t.NOT_SET),
    t.SETTINGS_WEEKLY + ': ' + (data.weeklyEnabled ? t.ENABLED : t.DISABLED),
    t.SETTINGS_WEEKLY_DAY + ': ' + (formatWeekday_(data.weeklyWeekday, t) || t.NOT_SET),
    t.SETTINGS_WEEKLY_HOUR + ': ' + (formatHour_(data.weeklyHour, t) || t.NOT_SET),
    t.SETTINGS_LANGUAGE + ': ' + data.language,
    t.SETTINGS_TRIGGER_MODE + ': ' + t.SETTINGS_TRIGGER_MODE_VALUE
  ].join('\n');

  SpreadsheetApp.getUi().alert(t.SETTINGS_TITLE, message, SpreadsheetApp.getUi().ButtonSet.OK);
}

function containerSendConfiguredDailyTaskReminder_() {
  const settings = getLocalSettings_();
  if (!settings.dailyEnabled) return;
  if (!settings.recipientsArray.length) return;

  callExternalApi_({
    action: 'send_daily_now',
    recipients: settings.recipients,
    lang: settings.language
  });
}

function containerSendConfiguredWeeklyReport_() {
  const settings = getLocalSettings_();
  if (!settings.weeklyEnabled) return;
  if (!settings.recipientsArray.length) return;

  callExternalApi_({
    action: 'send_weekly_now',
    recipients: settings.recipients,
    lang: settings.language
  });
}

function getLocalSettings_() {
  const props = getUserProps_();
  const recipients = String(props.getProperty(MENU_CONFIG.USER_PROP_RECIPIENTS) || '');
  const dailyHour = props.getProperty(MENU_CONFIG.USER_PROP_DAILY_HOUR);
  const weeklyWeekday = props.getProperty(MENU_CONFIG.USER_PROP_WEEKLY_WEEKDAY);
  const weeklyHour = props.getProperty(MENU_CONFIG.USER_PROP_WEEKLY_HOUR);

  return {
    recipients: recipients,
    recipientsArray: splitRecipients_(recipients),
    recipientsDisplay: recipients || '',
    dailyHour: dailyHour === null ? '' : Number(dailyHour),
    dailyEnabled: props.getProperty(MENU_CONFIG.USER_PROP_DAILY_ENABLED) === 'true',
    weeklyWeekday: weeklyWeekday === null ? '' : Number(weeklyWeekday),
    weeklyHour: weeklyHour === null ? '' : Number(weeklyHour),
    weeklyEnabled: props.getProperty(MENU_CONFIG.USER_PROP_WEEKLY_ENABLED) === 'true',
    language: getCurrentLanguage_()
  };
}

function callExternalApi_(payloadObj) {
  const payload = Object.assign({}, payloadObj, { apiToken: MENU_CONFIG.API_TOKEN });
  const response = UrlFetchApp.fetch(MENU_CONFIG.API_URL, {
    method: 'post',
    contentType: 'application/json',
    muteHttpExceptions: true,
    payload: JSON.stringify(payload)
  });

  const code = response.getResponseCode();
  const text = response.getContentText();
  let result;
  try {
    result = JSON.parse(text);
  } catch (err) {
    throw new Error('Invalid JSON response: ' + text);
  }

  if (code < 200 || code >= 300) {
    throw new Error('HTTP ' + code + ': ' + text);
  }

  return result;
}

function showApiResult_(result, fallbackSuccessMessage) {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  if (result && result.ok) {
    ui.alert(result.message || fallbackSuccessMessage);
    return;
  }
  ui.alert(t.ERROR_PREFIX + ((result && result.message) ? result.message : t.UNKNOWN_ERROR));
}

function deleteTriggersByHandler_(handlerName) {
  ScriptApp.getProjectTriggers().forEach(function(trigger) {
    if (trigger.getHandlerFunction() === handlerName) {
      ScriptApp.deleteTrigger(trigger);
    }
  });
}

function ensureLocalRecipients_(settings, t) {
  if (!settings.recipientsArray || !settings.recipientsArray.length) {
    throw new Error(t.ERROR_PREFIX + t.NOT_SET);
  }
}

function normalizeRecipientInput_(text) {
  return String(text || '')
    .replace(/\n/g, ',')
    .split(',')
    .map(function(item) { return String(item || '').trim(); })
    .filter(function(item) { return !!item; })
    .join(',');
}

function splitRecipients_(recipients) {
  return String(recipients || '')
    .replace(/\n/g, ',')
    .split(',')
    .map(function(item) { return String(item || '').trim(); })
    .filter(function(item) { return !!item; });
}

function parseHourInput_(text) {
  const hour = Number(String(text || '').trim());
  if (isNaN(hour) || hour < 0 || hour > 23 || Math.floor(hour) !== hour) {
    throw new Error('Hour must be an integer between 0 and 23');
  }
  return hour;
}

function parseWeekdayInput_(text) {
  const day = Number(String(text || '').trim());
  if (isNaN(day) || day < 1 || day > 7 || Math.floor(day) !== day) {
    throw new Error('Weekday must be an integer between 1 and 7');
  }
  return day;
}

function formatHour_(hour, t) {
  if (hour === null || hour === undefined || hour === '') return '';
  const n = Number(hour);
  if (isNaN(n)) return '';
  return ('0' + n).slice(-2) + ':00';
}

function formatWeekday_(day, t) {
  const n = Number(day);
  if (isNaN(n) || n < 1 || n > 7) return '';
  return t.WEEKDAY_NAMES[n - 1];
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

function getMenuText_() {
  return MENU_LANG[getCurrentLanguage_()];
}
