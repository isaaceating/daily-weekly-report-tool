/*******************************************************
 * WeeklyReport.gs v2.0
 * 任務提醒工具 - 每週自動寄送週報（雙語版）
 *
 * 功能：
 * 1. 讀取 Google Sheet 任務歷程資料
 * 2. 統計上週新增 / 結案 / 庫存任務
 * 3. 列出目前延遲中的任務清單
 * 4. 統計上週各任務工時占比
 * 5. 以 HTML Email 寄出 Weekly Report
 * 6. 支援中英文切換（zh / en）
 * 7. 支援雙語寄件者名稱
 *
 * 注意：
 * - 此版本適用 standalone GAS 專案
 * - 使用 SpreadsheetApp.openById() 讀取資料
 * - 「改善行動項目」直接抓 Remark
 * - 若 Remark 空白，顯示「待提供」或英文對應文字
 *******************************************************/

const WEEKLY_REPORT_CONFIG = {
  SPREADSHEET_ID: '1PbRXQqWiZFsuNEGMVXF8BUdka1byH1lMSCp3zRX5ofo',
  SHEET_NAME: '',
  TIMEZONE: 'Asia/Taipei',
  LANGUAGE: 'zh', // 預設中文；可改 'en'

  RECIPIENTS: ['isaac.chen@lumens.com.tw'],

  CC: '',
  BCC: '',

  SUBJECT_PREFIX: {
    zh: '[每週任務報告]',
    en: '[Weekly Task Report]'
  },

  SENDER_NAME: {
    zh: '[Weekly Report; 每週報告]',
    en: '[Weekly Report; 每週報告]'
  },

  STATUS_DONE: '結案',

  HEADER_MAP: {
    DATE: '日期',
    TASK_ID: '任務 ID',
    TASK_NAME: '任務名稱',
    STATUS: '狀態',
    DUE_DATE: '到期日',
    WORK_DESC: '工作說明',
    HOURS: '工時',
    REMARK: 'Remark'
  }
};

const WEEKLY_I18N = {
  zh: {
    title: '每週任務報告',
    period: '報告區間',
    section1: '1. 任務執行摘要',
    section2: '2. 延遲任務清單',
    section3: '3. 工時分析',
    newTasks: '新增任務',
    closedTasks: '已完成任務',
    backlogTasks: '未完成任務',
    taskId: '任務 ID',
    taskName: '任務名稱',
    dueDate: '到期日',
    overdueDays: '延遲天數',
    actionItem: '改善行動',
    noOverdueTasks: '目前沒有延遲任務',
    noWorkHours: '上週沒有工時紀錄',
    totalHoursLabel: '上週總工時',
    hoursUnit: '小時',
    workHours: '工時',
    percentageOfTotal: '工時占比',
    generatedAt: '產生時間',
    fallbackActionItem: '待提供'
  },
  en: {
    title: 'Weekly Task Report',
    period: 'Report Period',
    section1: '1. Task Execution Summary',
    section2: '2. Overdue Task List',
    section3: '3. Work Hour Analysis',
    newTasks: 'New Tasks',
    closedTasks: 'Closed Tasks',
    backlogTasks: 'Backlog Tasks',
    taskId: 'Task ID',
    taskName: 'Task Name',
    dueDate: 'Due Date',
    overdueDays: 'Overdue Days',
    actionItem: 'Action Item',
    noOverdueTasks: 'No overdue tasks',
    noWorkHours: 'No work hours recorded last week',
    totalHoursLabel: 'Total Work Hours Last Week',
    hoursUnit: 'hrs',
    workHours: 'Work Hours',
    percentageOfTotal: '% of Total Hours',
    generatedAt: 'Generated at',
    fallbackActionItem: 'Pending'
  }
};

function sendWeeklyReport() {
  const config = WEEKLY_REPORT_CONFIG;
  const reportRange = getLastWeekRange(config.TIMEZONE);
  const reportDate = new Date();

  const sheet = getTargetSheet_(config);
  const rows = getSheetRows_(sheet, config);

  if (!rows.length) {
    Logger.log('No data found in sheet.');
    return;
  }

  const normalizedRows = rows.map(function(row) {
    return normalizeRow_(row, config);
  }).filter(function(row) {
    return row.taskName || row.taskId;
  });

  const taskMap = buildTaskMap_(normalizedRows, config, reportRange);
  const summary = buildWeeklySummary_(taskMap, reportRange, reportDate, config);
  const overdueTasks = getOverdueTasks_(taskMap, reportDate, config);
  const workHourAnalysis = getWeeklyHourAnalysis_(normalizedRows, reportRange, config);

  const htmlBody = buildWeeklyReportHtml_({
    reportRange: reportRange,
    generatedAt: reportDate,
    summary: summary,
    overdueTasks: overdueTasks,
    workHourAnalysis: workHourAnalysis
  }, config);

  const subjectPrefix = typeof config.SUBJECT_PREFIX === 'object'
    ? (config.SUBJECT_PREFIX[getWeeklyLang_()] || config.SUBJECT_PREFIX.en || '')
    : config.SUBJECT_PREFIX;

  const subject =
    subjectPrefix +
    ' ' +
    formatDate_(reportRange.start, config.TIMEZONE, 'yyyy/MM/dd') +
    ' - ' +
    formatDate_(reportRange.end, config.TIMEZONE, 'yyyy/MM/dd');

  GmailApp.sendEmail(
    config.RECIPIENTS.join(','),
    subject,
    'Your email client does not support HTML view.',
    {
      htmlBody: htmlBody,
      cc: config.CC || '',
      bcc: config.BCC || '',
      name: getWeeklySenderName_()
    }
  );

  Logger.log('Weekly report sent successfully.');
}

function getTargetSheet_(config) {
  const ss = SpreadsheetApp.openById(config.SPREADSHEET_ID);

  if (config.SHEET_NAME && ss.getSheetByName(config.SHEET_NAME)) {
    return ss.getSheetByName(config.SHEET_NAME);
  }

  return ss.getSheets()[0];
}

function getSheetRows_(sheet, config) {
  const values = sheet.getDataRange().getValues();
  if (!values || values.length < 2) return [];

  const headers = values[0];
  const dataRows = values.slice(1);

  return dataRows.map(function(row) {
    const obj = {};
    headers.forEach(function(header, index) {
      obj[String(header).trim()] = row[index];
    });
    return obj;
  });
}

function normalizeRow_(row, config) {
  const h = config.HEADER_MAP;

  const date = parseDate_(row[h.DATE]);
  const dueDate = parseDate_(row[h.DUE_DATE]);

  const taskId = safeString_(row[h.TASK_ID]);
  const taskName = safeString_(row[h.TASK_NAME]);
  const status = safeString_(row[h.STATUS]);
  const workDesc = safeString_(row[h.WORK_DESC]);
  const remark = safeString_(row[h.REMARK]);
  const hours = parseNumber_(row[h.HOURS]);

  return {
    raw: row,
    date: date,
    dueDate: dueDate,
    taskId: taskId,
    taskName: taskName,
    status: status,
    workDesc: workDesc,
    remark: remark,
    hours: hours,
    taskKey: buildTaskKey_(taskId, taskName)
  };
}

function buildTaskKey_(taskId, taskName) {
  if (taskId && taskName) return taskId + '|' + taskName;
  if (taskId) return taskId;
  return taskName || 'NO_KEY';
}

function buildTaskMap_(rows, config, reportRange) {
  const taskMap = {};

  rows.forEach(function(row) {
    if (!row.taskKey || row.taskKey === 'NO_KEY') return;

    if (!taskMap[row.taskKey]) {
      taskMap[row.taskKey] = {
        taskKey: row.taskKey,
        taskId: row.taskId,
        taskName: row.taskName,
        firstDate: row.date,
        firstDoneDate: null,
        latestDate: row.date,
        latestStatus: row.status,
        latestDueDate: row.dueDate,
        latestRemark: row.remark,
        latestWorkDesc: row.workDesc,
        records: []
      };
    }

    const task = taskMap[row.taskKey];
    task.records.push(row);

    if (row.date && (!task.firstDate || row.date < task.firstDate)) {
      task.firstDate = row.date;
    }

    if (row.status === config.STATUS_DONE && row.date) {
      if (!task.firstDoneDate || row.date < task.firstDoneDate) {
        task.firstDoneDate = row.date;
      }
    }

    if (row.date && (!task.latestDate || row.date >= task.latestDate)) {
      task.latestDate = row.date;
      task.latestStatus = row.status || task.latestStatus;
      task.latestDueDate = row.dueDate || task.latestDueDate;
      task.latestRemark = row.remark;
      task.latestWorkDesc = row.workDesc;
      task.taskId = row.taskId || task.taskId;
      task.taskName = row.taskName || task.taskName;
    }
  });

  return taskMap;
}

function buildWeeklySummary_(taskMap, reportRange, reportDate, config) {
  let newCount = 0;
  let closedCount = 0;
  let backlogCount = 0;

  Object.keys(taskMap).forEach(function(key) {
    const task = taskMap[key];

    if (isDateInRange_(task.firstDate, reportRange.start, reportRange.end)) {
      newCount++;
    }

    if (isDateInRange_(task.firstDoneDate, reportRange.start, reportRange.end)) {
      closedCount++;
    }

    if (task.latestStatus !== config.STATUS_DONE) {
      backlogCount++;
    }
  });

  return {
    newCount: newCount,
    closedCount: closedCount,
    backlogCount: backlogCount
  };
}

function getOverdueTasks_(taskMap, reportDate, config) {
  const result = [];
  const t = getWeeklyText_();

  Object.keys(taskMap).forEach(function(key) {
    const task = taskMap[key];

    const isNotDone = task.latestStatus !== config.STATUS_DONE;
    const hasDueDate = !!task.latestDueDate;
    const isOverdue = hasDueDate && stripTime_(task.latestDueDate) < stripTime_(reportDate);

    if (isNotDone && isOverdue) {
      const overdueDays = diffDays_(stripTime_(reportDate), stripTime_(task.latestDueDate));

      result.push({
        taskId: task.taskId || '-',
        taskName: task.taskName || '-',
        status: task.latestStatus || '-',
        dueDate: task.latestDueDate,
        overdueDays: overdueDays,
        actionItem: task.latestRemark ? task.latestRemark : t.fallbackActionItem
      });
    }
  });

  result.sort(function(a, b) {
    return b.overdueDays - a.overdueDays;
  });

  return result;
}

function getWeeklyHourAnalysis_(rows, reportRange, config) {
  const map = {};
  let totalHours = 0;

  rows.forEach(function(row) {
    if (!row.date) return;
    if (!isDateInRange_(row.date, reportRange.start, reportRange.end)) return;
    if (!row.hours || row.hours <= 0) return;

    if (!map[row.taskKey]) {
      map[row.taskKey] = {
        taskId: row.taskId || '-',
        taskName: row.taskName || '-',
        totalHours: 0
      };
    }

    map[row.taskKey].totalHours += row.hours;
    totalHours += row.hours;
  });

  const list = Object.keys(map).map(function(key) {
    const item = map[key];
    const percentage = totalHours > 0 ? (item.totalHours / totalHours) * 100 : 0;

    return {
      taskId: item.taskId,
      taskName: item.taskName,
      totalHours: round2_(item.totalHours),
      percentage: round2_(percentage)
    };
  });

  list.sort(function(a, b) {
    return b.totalHours - a.totalHours;
  });

  return {
    totalHours: round2_(totalHours),
    items: list
  };
}

function buildWeeklyReportHtml_(data, config) {
  const tz = config.TIMEZONE;
  const t = getWeeklyText_();
  const rangeText =
    formatDate_(data.reportRange.start, tz, 'yyyy/MM/dd') +
    ' - ' +
    formatDate_(data.reportRange.end, tz, 'yyyy/MM/dd');

  const overdueRowsHtml = data.overdueTasks.length
    ? data.overdueTasks.map(function(task) {
        return `
          <tr>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml_(task.taskId)}</td>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml_(task.taskName)}</td>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml_(formatDate_(task.dueDate, tz, 'yyyy/MM/dd'))}</td>
            <td style="padding:8px;border:1px solid #ddd;text-align:center;">${task.overdueDays}</td>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml_(task.actionItem)}</td>
          </tr>
        `;
      }).join('')
    : `
      <tr>
        <td colspan="5" style="padding:10px;border:1px solid #ddd;text-align:center;color:#666;">
          ${escapeHtml_(t.noOverdueTasks)}
        </td>
      </tr>
    `;

  const hourRowsHtml = data.workHourAnalysis.items.length
    ? data.workHourAnalysis.items.map(function(item) {
        return `
          <tr>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml_(item.taskId)}</td>
            <td style="padding:8px;border:1px solid #ddd;">${escapeHtml_(item.taskName)}</td>
            <td style="padding:8px;border:1px solid #ddd;text-align:center;">${item.totalHours}</td>
            <td style="padding:8px;border:1px solid #ddd;text-align:center;">${item.percentage}%</td>
          </tr>
        `;
      }).join('')
    : `
      <tr>
        <td colspan="4" style="padding:10px;border:1px solid #ddd;text-align:center;color:#666;">
          ${escapeHtml_(t.noWorkHours)}
        </td>
      </tr>
    `;

  return `
  <div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#222;max-width:960px;margin:0 auto;">
    <h1 style="margin-bottom:4px;">${escapeHtml_(t.title)}</h1>
    <div style="color:#666;margin-bottom:20px;">${escapeHtml_(t.period)}: ${escapeHtml_(rangeText)}</div>

    <h2 style="color:#1a73e8;margin:24px 0 10px 0;">${escapeHtml_(t.section1)}</h2>
    <table style="border-collapse:collapse;width:100%;margin-bottom:20px;">
      <tr style="background:#f5f5f5;">
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.newTasks)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.closedTasks)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.backlogTasks)}</th>
      </tr>
      <tr>
        <td style="padding:12px;border:1px solid #ddd;text-align:center;font-size:18px;font-weight:bold;">${data.summary.newCount}</td>
        <td style="padding:12px;border:1px solid #ddd;text-align:center;font-size:18px;font-weight:bold;">${data.summary.closedCount}</td>
        <td style="padding:12px;border:1px solid #ddd;text-align:center;font-size:18px;font-weight:bold;">${data.summary.backlogCount}</td>
      </tr>
    </table>

    <h2 style="color:#d93025;margin:24px 0 10px 0;">${escapeHtml_(t.section2)}</h2>
    <table style="border-collapse:collapse;width:100%;margin-bottom:20px;">
      <tr style="background:#f5f5f5;">
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.taskId)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.taskName)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.dueDate)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.overdueDays)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.actionItem)}</th>
      </tr>
      ${overdueRowsHtml}
    </table>

    <h2 style="color:#188038;margin:24px 0 10px 0;">${escapeHtml_(t.section3)}</h2>
    <div style="margin-bottom:8px;">
      ${escapeHtml_(t.totalHoursLabel)}:
      <strong>${data.workHourAnalysis.totalHours}</strong> ${escapeHtml_(t.hoursUnit)}
    </div>
    <table style="border-collapse:collapse;width:100%;margin-bottom:20px;">
      <tr style="background:#f5f5f5;">
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.taskId)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.taskName)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.workHours)}</th>
        <th style="padding:10px;border:1px solid #ddd;">${escapeHtml_(t.percentageOfTotal)}</th>
      </tr>
      ${hourRowsHtml}
    </table>

    <div style="margin-top:24px;color:#666;font-size:12px;">
      ${escapeHtml_(t.generatedAt)} ${escapeHtml_(formatDate_(data.generatedAt, tz, 'yyyy/MM/dd HH:mm:ss'))}
    </div>
  </div>
  `;
}

function getLastWeekRange(timezone) {
  const now = new Date();
  const today = stripTime_(now);

  const day = today.getDay();
  const diffToMondayThisWeek = (day + 6) % 7;

  const mondayThisWeek = new Date(today);
  mondayThisWeek.setDate(today.getDate() - diffToMondayThisWeek);

  const start = new Date(mondayThisWeek);
  start.setDate(mondayThisWeek.getDate() - 7);

  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);

  return {
    start: start,
    end: end
  };
}

function isDateInRange_(date, start, end) {
  if (!date) return false;
  const d = stripTime_(date).getTime();
  return d >= stripTime_(start).getTime() && d <= stripTime_(end).getTime();
}

function stripTime_(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function diffDays_(laterDate, earlierDate) {
  const ms = laterDate.getTime() - earlierDate.getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

function formatDate_(date, timezone, pattern) {
  if (!date) return '';

  timezone = timezone || Session.getScriptTimeZone();
  pattern = pattern || 'yyyy/MM/dd';

  return Utilities.formatDate(new Date(date), timezone, pattern);
}

function parseDate_(value) {
  if (!value) return null;

  if (Object.prototype.toString.call(value) === '[object Date]' && !isNaN(value)) {
    return value;
  }

  const d = new Date(value);
  return isNaN(d) ? null : d;
}

function getWeeklyLang_() {
  return WEEKLY_REPORT_CONFIG.LANGUAGE === 'zh' ? 'zh' : 'en';
}

function getWeeklyText_() {
  return WEEKLY_I18N[getWeeklyLang_()];
}

function getWeeklySenderName_() {
  const lang = getWeeklyLang_();
  const senderName = WEEKLY_REPORT_CONFIG.SENDER_NAME;

  if (typeof senderName === 'object') {
    return senderName[lang] || senderName.zh || senderName.en || 'Weekly Report';
  }

  return senderName || 'Weekly Report';
}

function parseNumber_(value) {
  if (value === null || value === '' || value === undefined) return 0;
  const num = Number(value);
  return isNaN(num) ? 0 : num;
}

function safeString_(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function round2_(num) {
  return Math.round(num * 100) / 100;
}

function escapeHtml_(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function testWeeklyReportPreview() {
  const config = WEEKLY_REPORT_CONFIG;
  const reportRange = getLastWeekRange(config.TIMEZONE);
  const reportDate = new Date();

  const sheet = getTargetSheet_(config);
  const rows = getSheetRows_(sheet, config);

  const normalizedRows = rows.map(function(row) {
    return normalizeRow_(row, config);
  }).filter(function(row) {
    return row.taskName || row.taskId;
  });

  const taskMap = buildTaskMap_(normalizedRows, config, reportRange);
  const summary = buildWeeklySummary_(taskMap, reportRange, reportDate, config);
  const overdueTasks = getOverdueTasks_(taskMap, reportDate, config);
  const workHourAnalysis = getWeeklyHourAnalysis_(normalizedRows, reportRange, config);

  const htmlBody = buildWeeklyReportHtml_({
    reportRange: reportRange,
    generatedAt: reportDate,
    summary: summary,
    overdueTasks: overdueTasks,
    workHourAnalysis: workHourAnalysis
  }, config);

  Logger.log(htmlBody);
}

function createWeeklyReportTrigger() {
  ScriptApp.newTrigger('sendWeeklyReport')
    .timeBased()
    .onWeekDay(ScriptApp.WeekDay.MONDAY)
    .atHour(7)
    .create();
}


/* =========================
 * API helper functions (for ApiRouter v1.1)
 * 不影響原有 v1.2 功能；僅供同專案 Web App 呼叫
 * ========================= */
function sendWeeklyReportToSingleUser_(userEmail, lang) {
  const originalRecipients = WEEKLY_REPORT_CONFIG.RECIPIENTS.slice();
  const originalLang = WEEKLY_REPORT_CONFIG.LANGUAGE;

  try {
    WEEKLY_REPORT_CONFIG.RECIPIENTS = [userEmail || originalRecipients[0] || ''];
    WEEKLY_REPORT_CONFIG.LANGUAGE = lang === 'en' ? 'en' : 'zh';
    sendWeeklyReport();

    return {
      success: true,
      to: WEEKLY_REPORT_CONFIG.RECIPIENTS[0]
    };
  } finally {
    WEEKLY_REPORT_CONFIG.RECIPIENTS = originalRecipients;
    WEEKLY_REPORT_CONFIG.LANGUAGE = originalLang;
  }
}


function sendWeeklyReportToRecipients_(recipients, lang) {
  const originalRecipients = WEEKLY_REPORT_CONFIG.RECIPIENTS.slice();
  const originalLang = WEEKLY_REPORT_CONFIG.LANGUAGE;

  try {
    WEEKLY_REPORT_CONFIG.RECIPIENTS = normalizeWeeklyRecipients_(recipients);
    WEEKLY_REPORT_CONFIG.LANGUAGE = lang === 'en' ? 'en' : 'zh';
    sendWeeklyReport();

    return {
      success: true,
      to: WEEKLY_REPORT_CONFIG.RECIPIENTS.join(',')
    };
  } finally {
    WEEKLY_REPORT_CONFIG.RECIPIENTS = originalRecipients;
    WEEKLY_REPORT_CONFIG.LANGUAGE = originalLang;
  }
}

function normalizeWeeklyRecipients_(recipients) {
  if (Array.isArray(recipients)) {
    return recipients.map(function(item) {
      return safeString_(item);
    }).filter(function(item) {
      return !!item;
    });
  }

  return String(recipients || '')
    .split(',')
    .map(function(item) {
      return safeString_(item);
    })
    .filter(function(item) {
      return !!item;
    });
}
