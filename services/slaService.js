const { Op } = require('sequelize');
const { SLAPolicy, ServiceRequest } = require('../models');

// Business calendar configuration: Mon-Fri, 09:00-18:00 in APP_TIMEZONE
const WORK_START_HOUR = 9;
const WORK_END_HOUR = 18;
const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Kolkata';

// Optional comma-separated YYYY-MM-DD holidays in env: SLA_HOLIDAYS=2026-01-26,2026-08-15
function getConfiguredHolidays() {
  const raw = process.env.SLA_HOLIDAYS || '';
  return new Set(
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  );
}

function getLocalParts(date) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));
  const dateStr = `${parts.year}-${parts.month}-${parts.day}`;
  const hour = Number(parts.hour === '24' ? 0 : parts.hour);
  const minute = Number(parts.minute);
  return {
    dateStr,
    weekday: parts.weekday,
    hour,
    minute,
  };
}

function isBusinessMinute(date, holidays) {
  const { dateStr, weekday, hour } = getLocalParts(date);
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  if (holidays.has(dateStr)) return false;
  return hour >= WORK_START_HOUR && hour < WORK_END_HOUR;
}

/**
 * Adds business minutes to a UTC Date according to the configured timezone & working hours.
 * Advances in 1-minute or 15-minute steps cleanly while skipping nights, weekends, and holidays.
 */
function addBusinessMinutes(startDate, totalMinutes) {
  const holidays = getConfiguredHolidays();
  let remaining = Math.max(0, Math.round(totalMinutes));
  let cursor = new Date(startDate.getTime());

  // Safety cap: max 60 calendar days iteration
  const maxIterations = 60 * 24 * 60;
  let iterations = 0;

  while (remaining > 0 && iterations < maxIterations) {
    iterations += 1;
    if (isBusinessMinute(cursor, holidays)) {
      remaining -= 1;
    }
    cursor = new Date(cursor.getTime() + 60 * 1000);
  }
  return cursor;
}

async function getApplicablePolicy(priority, departmentId = null, transaction = null) {
  // Prefer department-specific active policy; fallback to global active policy
  const deptPolicy = departmentId
    ? await SLAPolicy.findOne({
        where: { priority, departmentId, isActive: true },
        order: [['id', 'DESC']],
        ...(transaction ? { transaction } : {}),
      })
    : null;

  if (deptPolicy) return deptPolicy;

  return SLAPolicy.findOne({
    where: { priority, departmentId: null, isActive: true },
    order: [['id', 'DESC']],
    ...(transaction ? { transaction } : {}),
  });
}

function calculateResponseDeadline(createdAt, policy) {
  if (!policy) return null;
  return addBusinessMinutes(new Date(createdAt), policy.firstResponseMinutes);
}

function calculateResolutionDeadline(createdAt, policy) {
  if (!policy) return null;
  return addBusinessMinutes(new Date(createdAt), policy.resolutionMinutes);
}

function calculateRemainingTime(deadline, now = new Date()) {
  if (!deadline) return { ms: 0, minutes: 0, formatted: 'N/A', isOverdue: false };
  const diffMs = new Date(deadline).getTime() - now.getTime();
  const isOverdue = diffMs < 0;
  const absMins = Math.floor(Math.abs(diffMs) / 60000);
  const hours = Math.floor(absMins / 60);
  const mins = absMins % 60;
  const formatted = `${hours}h ${mins}m`;
  return {
    ms: diffMs,
    minutes: Math.floor(diffMs / 60000),
    formatted: isOverdue ? `Overdue by ${formatted}` : `${formatted} left`,
    isOverdue,
  };
}

function determineSlaStatus(request, policy, now = new Date()) {
  if (request.status === 'CANCELLED') {
    return { responseSlaStatus: 'STOPPED', resolutionSlaStatus: 'STOPPED' };
  }

  let responseSlaStatus = request.responseSlaStatus;
  if (request.firstResponseAt) {
    responseSlaStatus =
      request.responseDeadline && new Date(request.firstResponseAt) > new Date(request.responseDeadline)
        ? 'BREACHED'
        : 'MET';
  } else if (request.responseDeadline && now > new Date(request.responseDeadline)) {
    responseSlaStatus = 'BREACHED';
  } else {
    responseSlaStatus = 'PENDING';
  }

  let resolutionSlaStatus = request.resolutionSlaStatus;
  if (['RESOLVED', 'CLOSED'].includes(request.status)) {
    const endTime = request.resolvedAt ? new Date(request.resolvedAt) : now;
    resolutionSlaStatus =
      request.resolutionDeadline && endTime > new Date(request.resolutionDeadline) ? 'BREACHED' : 'MET';
  } else if (request.status === 'PENDING_EMPLOYEE' && request.slaPausedAt) {
    resolutionSlaStatus = 'PAUSED';
  } else if (request.resolutionDeadline) {
    const deadlineMs = new Date(request.resolutionDeadline).getTime();
    const nowMs = now.getTime();
    if (nowMs > deadlineMs) {
      resolutionSlaStatus = 'BREACHED';
    } else {
      const totalTargetMs = (policy ? policy.resolutionMinutes : 480) * 60 * 1000;
      const warnPct = policy ? policy.warningThresholdPercent : 20;
      const warnMs = (totalTargetMs * warnPct) / 100;
      resolutionSlaStatus = deadlineMs - nowMs <= warnMs ? 'WARNING' : 'ON_TRACK';
    }
  }

  return { responseSlaStatus, resolutionSlaStatus };
}

function pauseSlaIfAllowed(request, policy, now = new Date()) {
  if (policy && !policy.pauseOnPendingEmployee) return {};
  if (request.slaPausedAt) return {};
  return {
    slaPausedAt: now,
    resolutionSlaStatus: 'PAUSED',
  };
}

function resumeSlaIfAllowed(request, now = new Date()) {
  if (!request.slaPausedAt) return {};
  const pausedMs = Math.max(0, now.getTime() - new Date(request.slaPausedAt).getTime());
  const pausedMinutes = Math.round(pausedMs / 60000);
  const newResolutionDeadline = request.resolutionDeadline
    ? new Date(new Date(request.resolutionDeadline).getTime() + pausedMs)
    : null;
  const newResponseDeadline =
    !request.firstResponseAt && request.responseDeadline
      ? new Date(new Date(request.responseDeadline).getTime() + pausedMs)
      : request.responseDeadline;

  return {
    slaPausedAt: null,
    slaPausedMinutes: (request.slaPausedMinutes || 0) + pausedMinutes,
    resolutionDeadline: newResolutionDeadline,
    responseDeadline: newResponseDeadline,
  };
}

async function detectBreaches() {
  const activeStatuses = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'REOPENED'];
  const requests = await ServiceRequest.findAll({
    where: {
      status: { [Op.in]: activeStatuses },
    },
    include: [{ model: SLAPolicy, as: 'slaPolicy' }],
  });

  const now = new Date();
  const breached = [];

  for (const reqItem of requests) {
    const { responseSlaStatus, resolutionSlaStatus } = determineSlaStatus(reqItem, reqItem.slaPolicy, now);
    const changed =
      responseSlaStatus !== reqItem.responseSlaStatus ||
      resolutionSlaStatus !== reqItem.resolutionSlaStatus;

    if (changed) {
      await reqItem.update({ responseSlaStatus, resolutionSlaStatus });
    }

    if (responseSlaStatus === 'BREACHED' || resolutionSlaStatus === 'BREACHED') {
      breached.push({ request: reqItem, responseSlaStatus, resolutionSlaStatus });
    }
  }

  return breached;
}

module.exports = {
  APP_TIMEZONE,
  addBusinessMinutes,
  getApplicablePolicy,
  calculateResponseDeadline,
  calculateResolutionDeadline,
  calculateRemainingTime,
  determineSlaStatus,
  pauseSlaIfAllowed,
  resumeSlaIfAllowed,
  detectBreaches,
};
