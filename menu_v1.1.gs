/*******************************************************
 * menu.gs v1.1
 * 日週報通知選單（Container-bound）
 *
 * 功能：
 * 1. onOpen 建立中英文選單
 * 2. 使用 UserProperties 儲存個人語言偏好
 * 3. 透過 UrlFetchApp 呼叫外部 Standalone Web App API
 * 4. 可設定收信人 Email、日報時間、週報星期與時間
 *******************************************************/

const MENU_CONFIG = {
  DEFAULT_LANGUAGE: 'zh',
  API_URL: 'https://script.google.com/macros/s/AKfycbwUvOCZY1EZHbl3spbLafvyQSrw3PZpk5sz6rGFxcSeZdW6RM0X8BmFm-vPZTEEj7Gm/exec',
  API_TOKEN: 'MY_SECRET_123',
  USER_PROP_LANG_KEY: 'REPORT_MENU_LANGUAGE'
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
    ENABLED: '開啟',
    DISABLED: '關閉',
    NOT_SET: '未設定',
    DAILY_SENT: '日報已寄送。',
    WEEKLY_SENT: '週報已寄送。',
    RECIPIENTS_SAVED: '收信人名單已儲存。',
    DAILY_SAVED: '日報寄信時間已儲存。',
    WEEKLY_SAVED: '週報星期與時間已儲存。',
    DAILY_ENABLED_MSG: '日報自動寄信已開啟。',
    DAILY_DISABLED_MSG: '日報自動寄信已關閉。',
    WEEKLY_ENABLED_MSG: '週報自動寄信已開啟。',
    WEEKLY_DISABLED_MSG: '週報自動寄信已關閉。',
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
    ENABLED: 'Enabled',
    DISABLED: 'Disabled',
    NOT_SET: 'Not set',
    DAILY_SENT: 'Daily report has been sent.',
    WEEKLY_SENT: 'Weekly report has been sent.',
    RECIPIENTS_SAVED: 'Recipient list has been saved.',
    DAILY_SAVED: 'Daily send time has been saved.',
    WEEKLY_SAVED: 'Weekly day and time have been saved.',
    DAILY_ENABLED_MSG: 'Daily auto send has been enabled.',
    DAILY_DISABLED_MSG: 'Daily auto send has been disabled.',
    WEEKLY_ENABLED_MSG: 'Weekly auto send has been enabled.',
    WEEKLY_DISABLED_MSG: 'Weekly auto send has been disabled.',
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

function getCurrentLanguage_() {
  return PropertiesService.getUserProperties().getProperty(MENU_CONFIG.USER_PROP_LANG_KEY) || MENU_CONFIG.DEFAULT_LANGUAGE;
}

function setCurrentLanguage_(lang) {
  PropertiesService.getUserProperties().setProperty(MENU_CONFIG.USER_PROP_LANG_KEY, lang);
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
  const result = callExternalApi_({ action: 'send_daily_now', lang: getCurrentLanguage_() });
  showApiResult_(result, t.DAILY_SENT);
}

function menuSendWeeklyReport() {
  const t = getMenuText_();
  const result = callExternalApi_({ action: 'send_weekly_now', lang: getCurrentLanguage_() });
  showApiResult_(result, t.WEEKLY_SENT);
}

function menuSetRecipients() {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  const current = safeGetSettings_();
  const response = ui.prompt(t.PROMPT_RECIPIENTS_TITLE, t.PROMPT_RECIPIENTS_MSG + '\n\nCurrent: ' + (current.recipientsDisplay || t.NOT_SET), ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) return;

  const value = normalizeRecipientInput_(response.getResponseText());
  if (!value) {
    ui.alert(t.ERROR_PREFIX + t.NOT_SET);
    return;
  }

  const result = callExternalApi_({ action: 'save_recipients', recipients: value, lang: getCurrentLanguage_() });
  showApiResult_(result, t.RECIPIENTS_SAVED);
}

function menuSetDailyTime() {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  const current = safeGetSettings_();
  const response = ui.prompt(t.PROMPT_DAILY_TITLE, t.PROMPT_DAILY_MSG + '\n\nCurrent: ' + (formatHour_(current.dailyHour, t) || t.NOT_SET), ui.ButtonSet.OK_CANCEL);
  if (response.getSelectedButton() !== ui.Button.OK) return;

  const hour = parseHourInput_(response.getResponseText());
  const result = callExternalApi_({ action: 'save_daily_schedule', dailyHour: hour, lang: getCurrentLanguage_() });
  showApiResult_(result, t.DAILY_SAVED);
}

function menuEnableDaily() {
  const t = getMenuText_();
  const result = callExternalApi_({ action: 'enable_daily_schedule', lang: getCurrentLanguage_() });
  showApiResult_(result, t.DAILY_ENABLED_MSG);
}

function menuDisableDaily() {
  const t = getMenuText_();
  const result = callExternalApi_({ action: 'disable_daily_schedule', lang: getCurrentLanguage_() });
  showApiResult_(result, t.DAILY_DISABLED_MSG);
}

function menuSetWeeklySchedule() {
  const t = getMenuText_();
  const ui = SpreadsheetApp.getUi();
  const current = safeGetSettings_();

  const dayResponse = ui.prompt(t.PROMPT_WEEKLY_DAY_TITLE, t.PROMPT_WEEKLY_DAY_MSG + '\n\nCurrent: ' + (formatWeekday_(current.weeklyWeekday, t) || t.NOT_SET), ui.ButtonSet.OK_CANCEL);
  if (dayResponse.getSelectedButton() !== ui.Button.OK) return;
  const weekday = parseWeekdayInput_(dayResponse.getResponseText());

  const hourResponse = ui.prompt(t.PROMPT_WEEKLY_HOUR_TITLE, t.PROMPT_WEEKLY_HOUR_MSG + '\n\nCurrent: ' + (formatHour_(current.weeklyHour, t) || t.NOT_SET), ui.ButtonSet.OK_CANCEL);
  if (hourResponse.getSelectedButton() !== ui.Button.OK) return;
  const hour = parseHourInput_(hourResponse.getResponseText());

  const result = callExternalApi_({ action: 'save_weekly_schedule', weeklyWeekday: weekday, weeklyHour: hour, lang: getCurrentLanguage_() });
  showApiResult_(result, t.WEEKLY_SAVED);
}

function menuEnableWeekly() {
  const t = getMenuText_();
  const result = callExternalApi_({ action: 'enable_weekly_schedule', lang: getCurrentLanguage_() });
  showApiResult_(result, t.WEEKLY_ENABLED_MSG);
}

function menuDisableWeekly() {
  const t = getMenuText_();
  const result = callExternalApi_({ action: 'disable_weekly_schedule', lang: getCurrentLanguage_() });
  showApiResult_(result, t.WEEKLY_DISABLED_MSG);
}

function menuViewSettings() {
  const t = getMenuText_();
  const settings = callExternalApi_({ action: 'get_settings', lang: getCurrentLanguage_() });
  if (!settings || !settings.ok) {
    showApiResult_(settings, '');
    return;
  }

  const data = settings.data || {};
  const message = [
    t.SETTINGS_RECIPIENTS + ': ' + (data.recipientsDisplay || t.NOT_SET),
    t.SETTINGS_DAILY + ': ' + (data.dailyEnabled ? t.ENABLED : t.DISABLED),
    t.SETTINGS_DAILY_HOUR + ': ' + (formatHour_(data.dailyHour, t) || t.NOT_SET),
    t.SETTINGS_WEEKLY + ': ' + (data.weeklyEnabled ? t.ENABLED : t.DISABLED),
    t.SETTINGS_WEEKLY_DAY + ': ' + (formatWeekday_(data.weeklyWeekday, t) || t.NOT_SET),
    t.SETTINGS_WEEKLY_HOUR + ': ' + (formatHour_(data.weeklyHour, t) || t.NOT_SET),
    t.SETTINGS_LANGUAGE + ': ' + getCurrentLanguage_()
  ].join('\n');

  SpreadsheetApp.getUi().alert(t.SETTINGS_TITLE, message, SpreadsheetApp.getUi().ButtonSet.OK);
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

function safeGetSettings_() {
  try {
    const result = callExternalApi_({ action: 'get_settings', lang: getCurrentLanguage_() });
    if (result && result.ok && result.data) return result.data;
  } catch (err) {}
  return {};
}

function normalizeRecipientInput_(text) {
  return String(text || '')
    .replace(/\n/g, ',')
    .split(',')
    .map(function(item) { return String(item || '').trim(); })
    .filter(function(item) { return !!item; })
    .join(',');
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

function getMenuText_() {
  return MENU_LANG[getCurrentLanguage_()];
}
