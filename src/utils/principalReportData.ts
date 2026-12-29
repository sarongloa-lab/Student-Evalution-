import {
  BandDistributionItem,
  DashboardMetrics,
  EnrichedStudent,
  GRADE_LEVELS,
  GradeLevel,
  SUBJECT_KEYS,
  SUBJECT_META,
  SubjectKey,
} from './academicAnalytics';

export interface SubjectSummaryRow {
  key: SubjectKey;
  label: string;
  mean: number | null;
  min: number | null;
  max: number | null;
  proficientCount: number;
  evaluatedCount: number;
  proficientPct: number;
  status: 'Strong' | 'On Track' | 'Focus Area' | 'No Data';
}

export interface ClassroomSummaryRow {
  classroom: string;
  grades: string;
  studentCount: number;
  meanComposite: number;
  proficientPct: number;
  meanGrowth: number;
  meanAttendance: number | null;
  supportCount: number;
}

export interface InterventionStudentRow {
  id: string;
  name: string;
  grade: GradeLevel;
  classroom: string;
  composite: number;
  growthDelta: number;
  attendance: number | null;
  band: EnrichedStudent['band'];
  focusSubject: string;
}

export interface CommendedStudentRow {
  id: string;
  name: string;
  grade: GradeLevel;
  classroom: string;
  composite: number;
  growthDelta: number;
}

export interface PrincipalReportSummary {
  totalStudents: number;
  meanComposite: number;
  proficiencyRate: number;
  meanGrowthDelta: number;
  meanAttendance: number | null;
  supportNeededCount: number;
  developingCount: number;
  exceedingCount: number;
  proficientCount: number;
  strongestSubject: SubjectSummaryRow | null;
  focusSubject: SubjectSummaryRow | null;
  subjectBreakdown: SubjectSummaryRow[];
  classroomBreakdown: ClassroomSummaryRow[];
  bandDistribution: BandDistributionItem[];
  topPerformers: CommendedStudentRow[];
  interventionList: InterventionStudentRow[];
  executiveHighlights: string[];
  sortedRoster: EnrichedStudent[];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function getLatestSubjectScore(
  student: EnrichedStudent,
  key: SubjectKey
): number | null {
  switch (key) {
    case 'khmer':
      return student.latestKhmer;
    case 'math':
      return student.latestMath;
    case 'science':
      return student.latestScience;
    case 'socialStudies':
      return student.latestSocialStudies;
  }
}

export function buildPrincipalReportSummary(
  metrics: DashboardMetrics
): PrincipalReportSummary {
  const roster = [...metrics.students].sort(
    (a, b) => b.latestComposite - a.latestComposite
  );

  const subjectBreakdown: SubjectSummaryRow[] = SUBJECT_KEYS.map((key) => {
    const scores = roster
      .map((s) => getLatestSubjectScore(s, key))
      .filter((v): v is number => v !== null && Number.isFinite(v));

    if (scores.length === 0) {
      return {
        key,
        label: SUBJECT_META[key].label,
        mean: null,
        min: null,
        max: null,
        proficientCount: 0,
        evaluatedCount: 0,
        proficientPct: 0,
        status: 'No Data',
      };
    }

    const mean = round1(scores.reduce((sum, v) => sum + v, 0) / scores.length);
    const min = round1(Math.min(...scores));
    const max = round1(Math.max(...scores));
    const proficientCount = scores.filter((v) => v >= 75).length;
    const proficientPct = round1((proficientCount / scores.length) * 100);
    const status: SubjectSummaryRow['status'] =
      mean >= 85 ? 'Strong' : mean >= 75 ? 'On Track' : 'Focus Area';

    return {
      key,
      label: SUBJECT_META[key].label,
      mean,
      min,
      max,
      proficientCount,
      evaluatedCount: scores.length,
      proficientPct,
      status,
    };
  });

  const evaluatedSubjects = subjectBreakdown.filter(
    (s): s is SubjectSummaryRow & { mean: number } => s.mean !== null
  );
  const strongestSubject =
    evaluatedSubjects.length > 0
      ? [...evaluatedSubjects].sort((a, b) => b.mean - a.mean)[0]
      : null;
  const focusSubject =
    evaluatedSubjects.length > 0
      ? [...evaluatedSubjects].sort((a, b) => a.mean - b.mean)[0]
      : null;

  const classroomMap = new Map<string, EnrichedStudent[]>();
  for (const student of roster) {
    const key = student.classroom || `${student.grade} Classroom`;
    const bucket = classroomMap.get(key);
    if (bucket) {
      bucket.push(student);
    } else {
      classroomMap.set(key, [student]);
    }
  }

  const classroomBreakdown: ClassroomSummaryRow[] = Array.from(
    classroomMap.entries()
  )
    .map(([classroom, members]) => {
      const count = members.length;
      const meanComposite = round1(
        members.reduce((sum, s) => sum + s.latestComposite, 0) / count
      );
      const profCount = members.filter(
        (s) => s.band === 'Exceeding' || s.band === 'Proficient'
      ).length;
      const proficientPct = round1((profCount / count) * 100);
      const meanGrowth = round1(
        members.reduce((sum, s) => sum + s.growthDelta, 0) / count
      );
      const attValues = members
        .map((s) => s.latestAttendance)
        .filter((v): v is number => v !== null && Number.isFinite(v));
      const meanAttendance =
        attValues.length > 0
          ? round1(attValues.reduce((sum, v) => sum + v, 0) / attValues.length)
          : null;
      const supportCount = members.filter(
        (s) => s.band === 'Needs Support'
      ).length;

      const gradeList = Array.from(new Set(members.map((m) => m.grade))).sort(
        (a, b) => GRADE_LEVELS.indexOf(a) - GRADE_LEVELS.indexOf(b)
      );

      return {
        classroom,
        grades: gradeList.join(', '),
        studentCount: count,
        meanComposite,
        proficientPct,
        meanGrowth,
        meanAttendance,
        supportCount,
      };
    })
    .sort((a, b) => b.meanComposite - a.meanComposite);

  const exceedingCount = roster.filter((s) => s.band === 'Exceeding').length;
  const proficientCount = roster.filter((s) => s.band === 'Proficient').length;
  const developingCount = roster.filter((s) => s.band === 'Developing').length;
  const supportNeededCount = metrics.supportNeededCount;

  const topPerformers: CommendedStudentRow[] = roster.slice(0, 5).map((s) => ({
    id: s.id,
    name: s.name,
    grade: s.grade,
    classroom: s.classroom,
    composite: s.latestComposite,
    growthDelta: s.growthDelta,
  }));

  const interventionList: InterventionStudentRow[] = roster
    .filter((s) => s.band === 'Needs Support' || s.band === 'Developing')
    .sort((a, b) => a.latestComposite - b.latestComposite)
    .map((s) => {
      let lowestLabel = 'Composite';
      let lowestScore = Infinity;
      for (const key of SUBJECT_KEYS) {
        const val = getLatestSubjectScore(s, key);
        if (val !== null && val < lowestScore) {
          lowestScore = val;
          lowestLabel = `${SUBJECT_META[key].shortLabel} (${val.toFixed(1)}%)`;
        }
      }
      return {
        id: s.id,
        name: s.name,
        grade: s.grade,
        classroom: s.classroom,
        composite: s.latestComposite,
        growthDelta: s.growthDelta,
        attendance: s.latestAttendance,
        band: s.band,
        focusSubject: lowestLabel,
      };
    });

  const executiveHighlights: string[] = [];
  if (roster.length === 0) {
    executiveHighlights.push(
      'No students match the active filter criteria for this reporting snapshot.'
    );
  } else {
    executiveHighlights.push(
      `${roster.length} active student${roster.length === 1 ? '' : 's'} achieved a ${metrics.meanComposite.toFixed(1)}% mean composite score, with ${metrics.proficiencyRate.toFixed(1)}% (${exceedingCount + proficientCount} of ${roster.length}) meeting or exceeding the 75% MoEYS proficiency benchmark.`
    );

    if (strongestSubject && focusSubject && strongestSubject.key !== focusSubject.key) {
      executiveHighlights.push(
        `Strongest curriculum area is ${strongestSubject.label} (${strongestSubject.mean?.toFixed(1)}% mean, ${strongestSubject.proficientPct.toFixed(0)}% proficient), while ${focusSubject.label} (${focusSubject.mean?.toFixed(1)}% mean) shows the greatest opportunity for instructional reinforcement.`
      );
    } else if (strongestSubject) {
      executiveHighlights.push(
        `${strongestSubject.label} recorded a ${strongestSubject.mean?.toFixed(1)}% mean across ${strongestSubject.evaluatedCount} evaluated students.`
      );
    }

    const growthSign = metrics.meanGrowthDelta >= 0 ? '+' : '';
    const attendanceNote =
      metrics.meanAttendance !== null
        ? ` alongside ${metrics.meanAttendance.toFixed(1)}% mean attendance.`
        : '.';
    executiveHighlights.push(
      `Longitudinal progress reflects ${growthSign}${metrics.meanGrowthDelta.toFixed(1)} composite points since baseline assessment${attendanceNote}`
    );

    if (supportNeededCount > 0 || developingCount > 0) {
      executiveHighlights.push(
        `${supportNeededCount} student${supportNeededCount === 1 ? '' : 's'} require immediate Tier 2/3 intervention (<62%) and ${developingCount} student${developingCount === 1 ? '' : 's'} are in the Developing band (62–74.9%).`
      );
    } else {
      executiveHighlights.push(
        'All students in the active roster are currently performing at Proficient or Exceeding mastery levels.'
      );
    }
  }

  return {
    totalStudents: metrics.totalStudents,
    meanComposite: metrics.meanComposite,
    proficiencyRate: metrics.proficiencyRate,
    meanGrowthDelta: metrics.meanGrowthDelta,
    meanAttendance: metrics.meanAttendance,
    supportNeededCount,
    developingCount,
    exceedingCount,
    proficientCount,
    strongestSubject,
    focusSubject,
    subjectBreakdown,
    classroomBreakdown,
    bandDistribution: metrics.bandDistribution,
    topPerformers,
    interventionList,
    executiveHighlights,
    sortedRoster: roster,
  };
}
