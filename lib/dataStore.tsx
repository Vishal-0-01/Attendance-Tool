"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  AppData,
  ExceptionType,
  Lecture,
  LectureException,
  LectureStatus,
  Semester,
  Subject,
  TimetableSlot,
  Weekday,
} from "@/types";
import { loadRaw, saveRaw } from "@/lib/storage";
import { syncLectures, cycleStatus } from "@/lib/lectures";
import { compareDates, todayISO } from "@/lib/dates";
import { generateId } from "@/lib/id";

const DEFAULT_DATA: AppData = {
  semester: null,
  subjects: [],
  timetable: [],
  exceptions: [],
  lectures: [],
  archivedSemesters: [],
  setupComplete: false,
  lastGeneratedDate: null,
};

function regenerate(data: AppData): AppData {
  if (!data.semester) return data;
  const upto =
    compareDates(todayISO(), data.semester.endDate) > 0
      ? data.semester.endDate
      : todayISO();
  const lectures = syncLectures(
    data.semester,
    data.timetable,
    data.exceptions,
    data.lectures,
    upto
  );
  return { ...data, lectures, lastGeneratedDate: upto };
}

interface DataContextValue {
  data: AppData;
  ready: boolean;
  createSemester: (s: Omit<Semester, "id">) => void;
  updateSemester: (s: Partial<Semester>) => void;
  addSubject: (name: string, minAttendance: number) => void;
  updateSubject: (id: string, patch: Partial<Subject>) => void;
  deleteSubject: (id: string) => void;
  addTimetableSlot: (slot: Omit<TimetableSlot, "id">) => void;
  updateTimetableSlot: (id: string, patch: Partial<TimetableSlot>) => void;
  deleteTimetableSlot: (id: string) => void;
  addException: (
    type: ExceptionType,
    payload: Omit<LectureException, "id" | "type">
  ) => void;
  deleteException: (id: string) => void;
  cancelLectureOccurrence: (lectureId: string) => void;
  moveLectureOccurrence: (
    lectureId: string,
    newDate: string,
    newStartTime: string,
    newEndTime: string
  ) => void;
  addExtraLecture: (
    date: string,
    startTime: string,
    endTime: string,
    subjectId: string
  ) => void;
  revertException: (lectureId: string) => void;
  setLectureStatus: (lectureId: string, status: LectureStatus) => void;
  cycleLectureStatus: (lectureId: string) => void;
  completeSetup: () => void;
  commitSetup: (
    semester: Omit<Semester, "id">,
    subjects: { tempId: string; name: string; minAttendance: number }[],
    slots: { day: Weekday; startTime: string; endTime: string; subjectTempId: string }[]
  ) => void;
  archiveCurrentSemester: () => void;
  startNewSemester: (s: Omit<Semester, "id">) => void;
  archiveAndStartFresh: () => void;
  resetAll: () => void;
}

const DataContext = createContext<DataContextValue | null>(null);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppData>(DEFAULT_DATA);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const loaded = loadRaw<AppData>(DEFAULT_DATA);
    const merged: AppData = { ...DEFAULT_DATA, ...loaded };
    setData(regenerate(merged));
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (ready) saveRaw(data);
  }, [data, ready]);

  const update = useCallback((fn: (prev: AppData) => AppData) => {
    setData((prev) => regenerate(fn(prev)));
  }, []);

  const createSemester = useCallback(
    (s: Omit<Semester, "id">) => {
      update((prev) => ({
        ...prev,
        semester: { ...s, id: generateId() },
      }));
    },
    [update]
  );

  const updateSemester = useCallback(
    (patch: Partial<Semester>) => {
      update((prev) =>
        prev.semester
          ? { ...prev, semester: { ...prev.semester, ...patch } }
          : prev
      );
    },
    [update]
  );

  const addSubject = useCallback(
    (name: string, minAttendance: number) => {
      update((prev) => ({
        ...prev,
        subjects: [
          ...prev.subjects,
          { id: generateId(), name, minAttendance },
        ],
      }));
    },
    [update]
  );

  const updateSubject = useCallback(
    (id: string, patch: Partial<Subject>) => {
      update((prev) => ({
        ...prev,
        subjects: prev.subjects.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      }));
    },
    [update]
  );

  const deleteSubject = useCallback(
    (id: string) => {
      update((prev) => ({
        ...prev,
        subjects: prev.subjects.filter((s) => s.id !== id),
        timetable: prev.timetable.filter((t) => t.subjectId !== id),
        exceptions: prev.exceptions.filter((e) => e.subjectId !== id),
        lectures: prev.lectures.filter((l) => l.subjectId !== id),
      }));
    },
    [update]
  );

  const addTimetableSlot = useCallback(
    (slot: Omit<TimetableSlot, "id">) => {
      update((prev) => ({
        ...prev,
        timetable: [...prev.timetable, { ...slot, id: generateId() }],
      }));
    },
    [update]
  );

  const updateTimetableSlot = useCallback(
    (id: string, patch: Partial<TimetableSlot>) => {
      update((prev) => ({
        ...prev,
        timetable: prev.timetable.map((t) =>
          t.id === id ? { ...t, ...patch } : t
        ),
      }));
    },
    [update]
  );

  const deleteTimetableSlot = useCallback(
    (id: string) => {
      update((prev) => ({
        ...prev,
        timetable: prev.timetable.filter((t) => t.id !== id),
        exceptions: prev.exceptions.filter((e) => e.slotId !== id),
      }));
    },
    [update]
  );

  const addException = useCallback(
    (type: ExceptionType, payload: Omit<LectureException, "id" | "type">) => {
      update((prev) => ({
        ...prev,
        exceptions: [
          ...prev.exceptions,
          { ...payload, id: generateId(), type },
        ],
      }));
    },
    [update]
  );

  const deleteException = useCallback(
    (id: string) => {
      update((prev) => ({
        ...prev,
        exceptions: prev.exceptions.filter((e) => e.id !== id),
        lectures: prev.lectures.filter((l) => l.exceptionId !== id),
      }));
    },
    [update]
  );

  // Cancels a single occurrence of a recurring lecture without touching the
  // weekly timetable. Creates a "cancelled" exception and marks the existing
  // lecture record accordingly, in place.
  const cancelLectureOccurrence = useCallback(
    (lectureId: string) => {
      update((prev) => {
        const lecture = prev.lectures.find((l) => l.id === lectureId);
        if (!lecture || !lecture.slotId) return prev;
        const exceptionId = generateId();
        const exception: LectureException = {
          id: exceptionId,
          type: "cancelled",
          slotId: lecture.slotId,
          originDate: lecture.date,
          date: lecture.date,
          startTime: lecture.startTime,
          endTime: lecture.endTime,
          subjectId: lecture.subjectId,
        };
        return {
          ...prev,
          exceptions: [...prev.exceptions, exception],
          lectures: prev.lectures.map((l) =>
            l.id === lectureId
              ? { ...l, status: "cancelled", cancelled: true, exceptionId }
              : l
          ),
        };
      });
    },
    [update]
  );

  // Moves a single occurrence of a recurring lecture to a new date/time.
  // The weekly timetable is untouched; only this one occurrence changes.
  const moveLectureOccurrence = useCallback(
    (
      lectureId: string,
      newDate: string,
      newStartTime: string,
      newEndTime: string
    ) => {
      update((prev) => {
        const lecture = prev.lectures.find((l) => l.id === lectureId);
        if (!lecture || !lecture.slotId) return prev;
        const exceptionId = generateId();
        const exception: LectureException = {
          id: exceptionId,
          type: "moved",
          slotId: lecture.slotId,
          originDate: lecture.date,
          date: newDate,
          startTime: newStartTime,
          endTime: newEndTime,
          subjectId: lecture.subjectId,
        };
        return {
          ...prev,
          exceptions: [...prev.exceptions, exception],
          lectures: prev.lectures.map((l) =>
            l.id === lectureId
              ? {
                  ...l,
                  date: newDate,
                  startTime: newStartTime,
                  endTime: newEndTime,
                  status: "pending",
                  moved: true,
                  originalDate: lecture.date,
                  newDate,
                  exceptionId,
                }
              : l
          ),
        };
      });
    },
    [update]
  );

  // Reverts a cancelled or moved occurrence back to its original recurring
  // slot by discarding the exception and letting regeneration rebuild it.
  const revertException = useCallback(
    (lectureId: string) => {
      update((prev) => {
        const lecture = prev.lectures.find((l) => l.id === lectureId);
        if (!lecture) return prev;
        return {
          ...prev,
          exceptions: lecture.exceptionId
            ? prev.exceptions.filter((e) => e.id !== lecture.exceptionId)
            : prev.exceptions,
          lectures: prev.lectures.filter((l) => l.id !== lectureId),
        };
      });
    },
    [update]
  );

  // Adds a one-off extra lecture on a specific date, outside the recurring timetable.
  const addExtraLecture = useCallback(
    (date: string, startTime: string, endTime: string, subjectId: string) => {
      update((prev) => {
        const exceptionId = generateId();
        const exception: LectureException = {
          id: exceptionId,
          type: "extra",
          date,
          startTime,
          endTime,
          subjectId,
        };
        const lecture: Lecture = {
          id: generateId(),
          subjectId,
          date,
          startTime,
          endTime,
          status: "pending",
          cancelled: false,
          moved: false,
          extra: true,
          exceptionId,
        };
        return {
          ...prev,
          exceptions: [...prev.exceptions, exception],
          lectures: [...prev.lectures, lecture],
        };
      });
    },
    [update]
  );

  const setLectureStatus = useCallback(
    (lectureId: string, status: LectureStatus) => {
      update((prev) => ({
        ...prev,
        lectures: prev.lectures.map((l) =>
          l.id === lectureId ? { ...l, status } : l
        ),
      }));
    },
    [update]
  );

  const cycleLectureStatus = useCallback(
    (lectureId: string) => {
      update((prev) => ({
        ...prev,
        lectures: prev.lectures.map((l) =>
          l.id === lectureId ? { ...l, status: cycleStatus(l.status) } : l
        ),
      }));
    },
    [update]
  );

  const completeSetup = useCallback(() => {
    update((prev) => ({ ...prev, setupComplete: true }));
  }, [update]);

  // Atomically creates the semester, subjects, and timetable slots together,
  // resolving temporary draft ids to real generated ids in one pass. This
  // avoids relying on async state updates to chain dependent creations.
  const commitSetup = useCallback(
    (
      semester: Omit<Semester, "id">,
      subjects: { tempId: string; name: string; minAttendance: number }[],
      slots: { day: Weekday; startTime: string; endTime: string; subjectTempId: string }[]
    ) => {
      update((prev) => {
        const newSemester: Semester = { ...semester, id: generateId() };
        const idMap = new Map<string, string>();
        const newSubjects: Subject[] = subjects.map((s) => {
          const id = generateId();
          idMap.set(s.tempId, id);
          return { id, name: s.name, minAttendance: s.minAttendance };
        });
        const newSlots: TimetableSlot[] = slots
          .filter((s) => idMap.has(s.subjectTempId))
          .map((s) => ({
            id: generateId(),
            day: s.day,
            startTime: s.startTime,
            endTime: s.endTime,
            subjectId: idMap.get(s.subjectTempId)!,
          }));

        return {
          ...prev,
          semester: newSemester,
          subjects: newSubjects,
          timetable: newSlots,
          exceptions: [],
          lectures: [],
          setupComplete: true,
        };
      });
    },
    [update]
  );

  const archiveCurrentSemester = useCallback(() => {
    update((prev) => {
      if (!prev.semester) return prev;
      return {
        ...prev,
        archivedSemesters: [
          ...prev.archivedSemesters,
          {
            semester: prev.semester,
            subjects: prev.subjects,
            timetable: prev.timetable,
            exceptions: prev.exceptions,
            lectures: prev.lectures,
          },
        ],
        semester: { ...prev.semester, archived: true },
      };
    });
  }, [update]);

  const startNewSemester = useCallback(
    (s: Omit<Semester, "id">) => {
      update((prev) => {
        const archived = prev.semester
          ? [
              ...prev.archivedSemesters,
              {
                semester: prev.semester,
                subjects: prev.subjects,
                timetable: prev.timetable,
                exceptions: prev.exceptions,
                lectures: prev.lectures,
              },
            ]
          : prev.archivedSemesters;
        return {
          ...prev,
          archivedSemesters: archived,
          semester: { ...s, id: generateId() },
          subjects: [],
          timetable: [],
          exceptions: [],
          lectures: [],
          setupComplete: false,
        };
      });
    },
    [update]
  );

  // Archives the current semester (if any) and clears active data so the
  // setup wizard runs again from a blank slate for a brand new semester.
  const archiveAndStartFresh = useCallback(() => {
    update((prev) => {
      const archived = prev.semester
        ? [
            ...prev.archivedSemesters,
            {
              semester: prev.semester,
              subjects: prev.subjects,
              timetable: prev.timetable,
              exceptions: prev.exceptions,
              lectures: prev.lectures,
            },
          ]
        : prev.archivedSemesters;
      return {
        ...prev,
        archivedSemesters: archived,
        semester: null,
        subjects: [],
        timetable: [],
        exceptions: [],
        lectures: [],
        setupComplete: false,
      };
    });
  }, [update]);

  const resetAll = useCallback(() => {
    setData(DEFAULT_DATA);
    saveRaw(DEFAULT_DATA);
  }, []);

  const value = useMemo<DataContextValue>(
    () => ({
      data,
      ready,
      createSemester,
      updateSemester,
      addSubject,
      updateSubject,
      deleteSubject,
      addTimetableSlot,
      updateTimetableSlot,
      deleteTimetableSlot,
      addException,
      deleteException,
      cancelLectureOccurrence,
      moveLectureOccurrence,
      addExtraLecture,
      revertException,
      setLectureStatus,
      cycleLectureStatus,
      completeSetup,
      commitSetup,
      archiveCurrentSemester,
      startNewSemester,
      archiveAndStartFresh,
      resetAll,
    }),
    [
      data,
      ready,
      createSemester,
      updateSemester,
      addSubject,
      updateSubject,
      deleteSubject,
      addTimetableSlot,
      updateTimetableSlot,
      deleteTimetableSlot,
      addException,
      deleteException,
      cancelLectureOccurrence,
      moveLectureOccurrence,
      addExtraLecture,
      revertException,
      setLectureStatus,
      cycleLectureStatus,
      completeSetup,
      commitSetup,
      archiveCurrentSemester,
      startNewSemester,
      archiveAndStartFresh,
      resetAll,
    ]
  );

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useAppData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error("useAppData must be used within DataProvider");
  return ctx;
}

// Re-export a couple of small pure helpers used across many components.
export { type Weekday };
