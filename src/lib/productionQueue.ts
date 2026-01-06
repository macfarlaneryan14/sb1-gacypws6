import type { WorkOrder, COC } from '../types';

export interface ProductionStageTime {
  stage: string;
  expectedCompletionDate: Date;
  hoursNeeded: number;
}

export interface StaffingNeeds {
  stage: string;
  employeesNeeded: number;
  totalHours: number;
  workPerDay: number;
}

export interface QueueItem {
  workOrder: WorkOrder;
  coc: COC;
  status: 'current' | 'next' | 'queued';
  expectedCompletion?: Date;
  weight?: number;
}

const STANDARD_TIMES = {
  DRYING_DAYS: 7,
  BUCKING_LBS_PER_HOUR: 11,
  BUCKERS_PER_DAY: 10,
  BUCKING_HOURS_PER_DAY: 8,
  MACHINE_TRIM_LBS_PER_DAY: 600,
  MACHINE_TRIM_HOURS_PER_DAY: 8,
  HAND_TRIM_MACHINED_LBS_PER_HOUR: 1.3,
  HAND_TRIM_NOT_MACHINED_LBS_PER_HOUR: 0.76,
  HAND_TRIM_HOURS_PER_DAY: 8,
  BAGGING_LBS_PER_HOUR: 10,
  BAGGING_HOURS_PER_DAY: 8,
  FINAL_AUDIT_SECONDS_PER_LB: 20,
  FINAL_AUDIT_HOURS_PER_DAY: 8,
};

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

export function calculateDryingDownDate(intakeDate: Date): Date {
  return addDays(intakeDate, STANDARD_TIMES.DRYING_DAYS);
}

export function calculateBuckingTime(driedWeightGrams: number): number {
  const lbs = driedWeightGrams / 454;
  return lbs / STANDARD_TIMES.BUCKING_LBS_PER_HOUR;
}

export function calculateMachineTrimTime(weightGrams: number): number {
  const lbs = weightGrams / 454;
  const daysNeeded = lbs / STANDARD_TIMES.MACHINE_TRIM_LBS_PER_DAY;
  return daysNeeded * STANDARD_TIMES.MACHINE_TRIM_HOURS_PER_DAY;
}

export function calculateHandTrimTime(weightGrams: number, wasMachineTrimmed: boolean): number {
  const lbs = weightGrams / 454;
  const lbsPerHour = wasMachineTrimmed
    ? STANDARD_TIMES.HAND_TRIM_MACHINED_LBS_PER_HOUR
    : STANDARD_TIMES.HAND_TRIM_NOT_MACHINED_LBS_PER_HOUR;
  return lbs / lbsPerHour;
}

export function calculateBaggingTime(weightGrams: number): number {
  const lbs = weightGrams / 454;
  return lbs / STANDARD_TIMES.BAGGING_LBS_PER_HOUR;
}

export function calculateFinalAuditTime(finishedWeightGrams: number): number {
  const lbs = finishedWeightGrams / 454;
  const seconds = lbs * STANDARD_TIMES.FINAL_AUDIT_SECONDS_PER_LB;
  return seconds / 3600;
}

export function calculateStaffingNeeds(
  totalHours: number,
  hoursPerDay: number = 8
): number {
  if (totalHours === 0) return 0;
  return Math.ceil(totalHours / hoursPerDay);
}

export function calculateBackwardsTimeline(
  dueDate: Date,
  services: {
    bucking: boolean;
    machineTrim: boolean;
    handTrim: boolean;
    bagging: boolean;
  },
  weights: {
    driedWeight?: number;
    buckedWeight?: number;
    machineTrimmedWeight?: number;
    handTrimmedWeight?: number;
    baggingWeight?: number;
  }
): ProductionStageTime[] {
  const timeline: ProductionStageTime[] = [];
  let currentDate = new Date(dueDate);

  const finalAuditHours = weights.baggingWeight
    ? calculateFinalAuditTime(weights.baggingWeight)
    : 2;
  currentDate = addDays(currentDate, -Math.ceil(finalAuditHours / STANDARD_TIMES.FINAL_AUDIT_HOURS_PER_DAY));
  timeline.unshift({
    stage: 'Final Audit',
    expectedCompletionDate: new Date(currentDate),
    hoursNeeded: finalAuditHours,
  });

  if (services.bagging) {
    const baggingHours = weights.handTrimmedWeight
      ? calculateBaggingTime(weights.handTrimmedWeight)
      : 8;
    currentDate = addDays(currentDate, -Math.ceil(baggingHours / STANDARD_TIMES.BAGGING_HOURS_PER_DAY));
    timeline.unshift({
      stage: 'Bagging',
      expectedCompletionDate: new Date(currentDate),
      hoursNeeded: baggingHours,
    });
  }

  if (services.handTrim) {
    const inputWeight = weights.machineTrimmedWeight || weights.buckedWeight || 0;
    const handTrimHours = inputWeight
      ? calculateHandTrimTime(inputWeight, services.machineTrim)
      : 16;
    currentDate = addDays(currentDate, -Math.ceil(handTrimHours / STANDARD_TIMES.HAND_TRIM_HOURS_PER_DAY));
    timeline.unshift({
      stage: 'Hand Trim',
      expectedCompletionDate: new Date(currentDate),
      hoursNeeded: handTrimHours,
    });
  }

  if (services.machineTrim) {
    const machineTrimHours = weights.buckedWeight
      ? calculateMachineTrimTime(weights.buckedWeight)
      : 8;
    currentDate = addDays(currentDate, -Math.ceil(machineTrimHours / STANDARD_TIMES.MACHINE_TRIM_HOURS_PER_DAY));
    timeline.unshift({
      stage: 'Machine Trim',
      expectedCompletionDate: new Date(currentDate),
      hoursNeeded: machineTrimHours,
    });
  }

  if (services.bucking) {
    const buckingHours = weights.driedWeight
      ? calculateBuckingTime(weights.driedWeight)
      : 8;
    currentDate = addDays(currentDate, -Math.ceil(buckingHours / (STANDARD_TIMES.BUCKING_HOURS_PER_DAY * STANDARD_TIMES.BUCKERS_PER_DAY)));
    timeline.unshift({
      stage: 'Bucking',
      expectedCompletionDate: new Date(currentDate),
      hoursNeeded: buckingHours,
    });
  }

  currentDate = addDays(currentDate, -STANDARD_TIMES.DRYING_DAYS);
  timeline.unshift({
    stage: 'Drying',
    expectedCompletionDate: new Date(currentDate),
    hoursNeeded: STANDARD_TIMES.DRYING_DAYS * 24,
  });

  return timeline;
}

export function aggregateStaffingNeeds(
  queueItems: Array<{ hoursNeeded: number; stage: string }>
): StaffingNeeds[] {
  const staffingByStage: Record<string, StaffingNeeds> = {};

  for (const item of queueItems) {
    if (!staffingByStage[item.stage]) {
      let hoursPerDay = 8;
      let workPerDay = 0;

      switch (item.stage) {
        case 'Bucking':
          hoursPerDay = STANDARD_TIMES.BUCKING_HOURS_PER_DAY;
          workPerDay = STANDARD_TIMES.BUCKING_LBS_PER_HOUR * hoursPerDay;
          break;
        case 'Machine Trim':
          hoursPerDay = STANDARD_TIMES.MACHINE_TRIM_HOURS_PER_DAY;
          workPerDay = STANDARD_TIMES.MACHINE_TRIM_LBS_PER_DAY;
          break;
        case 'Hand Trim':
          hoursPerDay = STANDARD_TIMES.HAND_TRIM_HOURS_PER_DAY;
          workPerDay = STANDARD_TIMES.HAND_TRIM_MACHINED_LBS_PER_HOUR * hoursPerDay;
          break;
        case 'Bagging':
          hoursPerDay = STANDARD_TIMES.BAGGING_HOURS_PER_DAY;
          workPerDay = STANDARD_TIMES.BAGGING_LBS_PER_HOUR * hoursPerDay;
          break;
      }

      staffingByStage[item.stage] = {
        stage: item.stage,
        employeesNeeded: 0,
        totalHours: 0,
        workPerDay,
      };
    }

    staffingByStage[item.stage].totalHours += item.hoursNeeded;
  }

  const results: StaffingNeeds[] = [];
  for (const stage in staffingByStage) {
    const data = staffingByStage[stage];
    data.employeesNeeded = calculateStaffingNeeds(data.totalHours, 8);
    results.push(data);
  }

  return results.sort((a, b) => {
    const order = ['Bucking', 'Machine Trim', 'Hand Trim', 'Bagging'];
    return order.indexOf(a.stage) - order.indexOf(b.stage);
  });
}
