export interface Course {
  id: string;
  code: string;
  name: string;
  semester: string;
  color: string;
  credits: number;
  lecturer: string;
  description: string;
  progress: number;
  currentMark?: number;
  weeks: Week[];
  assignments: Assignment[];
}

export interface Week {
  id: string;
  number: number;
  title: string;
  topics: string[];
  files: CourseFile[];
  notes?: string;
}

export interface Assignment {
  id: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  courseColor: string;
  title: string;
  description: string;
  dueDate: string;
  weighting: number;
  wordCount?: number;
  status: "not_started" | "in_progress" | "submitted" | "graded";
  mark?: number;
  maxMark: number;
  type: "essay" | "report" | "code" | "presentation" | "exam" | "quiz" | "lab" | "other";
  rubric?: RubricCriterion[];
  files: CourseFile[];
  healthScore?: number;
  feedback?: string;
  submittedDate?: string;
  checklist: ChecklistItem[];
}

export interface RubricCriterion {
  id: string;
  name: string;
  maxMark: number;
  mark?: number;
  description: string;
  feedback?: string;
}

export interface ChecklistItem {
  id: string;
  label: string;
  completed: boolean;
}

export interface CourseFile {
  id: string;
  name: string;
  type: string;
  size: number;
  url: string;
  uploadedAt: string;
  category: FileCategory;
  courseId?: string;
  weekNumber?: number;
  tags: string[];
  annotations?: number;
}

export type FileCategory =
  | "weekly_slides"
  | "assignment"
  | "feedback"
  | "recording"
  | "tutorial"
  | "lab"
  | "past_exam"
  | "notes"
  | "misc";

export interface Flashcard {
  id: string;
  courseId: string;
  front: string;
  back: string;
  difficulty: 1 | 2 | 3 | 4 | 5;
  nextReview: string;
  reviewCount: number;
  tags: string[];
}

export interface Note {
  id: string;
  courseId: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  pinned: boolean;
}

export interface CalendarEvent {
  id: string;
  title: string;
  start: string;
  end?: string;
  allDay?: boolean;
  color?: string;
  type: "assignment" | "exam" | "lecture" | "tutorial" | "event" | "milestone";
  courseId?: string;
}

export interface Notification {
  id: string;
  type: "deadline" | "feedback" | "reminder" | "warning" | "info";
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  link?: string;
}

export interface KnowledgeNode {
  id: string;
  label: string;
  type: "course" | "concept" | "assignment" | "technology" | "topic";
  courseId?: string;
  color?: string;
}

export interface KnowledgeEdge {
  id: string;
  source: string;
  target: string;
  label?: string;
}

export interface AnalyticsData {
  weeklyStudyHours: { week: string; hours: number }[];
  gradeHistory: { date: string; wam: number }[];
  assignmentCompletion: { month: string; completed: number; total: number }[];
  subjectBreakdown: { name: string; credits: number; mark: number; color: string }[];
  productivityHeatmap: number[][];
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  university: string;
  degree: string;
  year: number;
  avatar?: string;
  semester: string;
  totalCredits: number;
  completedCredits: number;
  targetWAM?: number;
}

export type ClassType = "lecture" | "tutorial" | "lab" | "workshop" | "seminar" | "other";

export interface TimetableSlot {
  id: string;
  courseId: string;
  type: ClassType;
  dayOfWeek: number; // 0=Mon … 4=Fri
  startTime: string; // "HH:MM"
  endTime: string;   // "HH:MM"
  location?: string;
  instructor?: string;
  notes?: string;
}
