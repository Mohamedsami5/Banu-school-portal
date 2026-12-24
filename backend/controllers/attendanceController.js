import mongoose from "mongoose";
import Attendance, { ATTENDANCE_STATUSES } from "../models/Attendance.js";
import Student from "../models/Student.js";
import Teacher from "../models/Teacher.js";
import Parent from "../models/Parent.js";
import Admin from "../models/Admin.js";

const SCHOOL_TZ = process.env.SCHOOL_TIMEZONE || "Asia/Kolkata";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-\d{2}$/;

// Consistent YYYY-MM-DD for "today" in the school's timezone
export function getTodaySchoolDate() {
  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: SCHOOL_TZ,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    });
    const parts = formatter.formatToParts(new Date());
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const d = parts.find((p) => p.type === "day")?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {
    // Fallback to UTC ISO date if Intl timezone is unsupported
  }
  return new Date().toISOString().slice(0, 10);
}

// Validate YYYY-MM-DD is a real calendar date (e.g. rejects 2026-02-31)
export function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== "string" || !DATE_RE.test(dateStr.trim())) return false;
  const [y, m, d] = dateStr.trim().split("-").map(Number);
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function isValidMonth(monthStr) {
  if (typeof monthStr !== "string" || !MONTH_RE.test(monthStr.trim())) return false;
  const [y, m] = monthStr.trim().split("-").map(Number);
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12;
}

function monthRange(monthStr) {
  const [y, m] = monthStr.split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    startDate: `${monthStr}-01`,
    endDate: `${monthStr}-${String(lastDay).padStart(2, "0")}`,
  };
}

function computePercentage(present, late, absent) {
  const recorded = present + late + absent;
  if (recorded <= 0) return null;
  return Number((((present + late) / recorded) * 100).toFixed(1));
}

function sortRollNo(a, b) {
  const ra = String(a.rollNo || "");
  const rb = String(b.rollNo || "");
  const na = Number(ra);
  const nb = Number(rb);
  if (!Number.isNaN(na) && !Number.isNaN(nb) && na !== nb) return na - nb;
  return ra.localeCompare(rb, undefined, { numeric: true, sensitivity: "base" });
}

function sortClassName(a, b) {
  return String(a || "").localeCompare(String(b || ""), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}

function teacherCanAccessClass(teacher, className, section) {
  if (!teacher || !Array.isArray(teacher.teaching)) return false;
  const c = String(className || "").trim().toLowerCase();
  const s = String(section || "").trim().toUpperCase();
  return teacher.teaching.some(
    (t) =>
      String(t.className || "").trim().toLowerCase() === c &&
      String(t.section || "").trim().toUpperCase() === s
  );
}

async function verifyAdminRequester(requesterRole, requesterId) {
  if (requesterRole && String(requesterRole).toLowerCase() !== "admin") {
    return { ok: false, status: 403, message: "Access denied. Admin only." };
  }
  if (requesterId) {
    if (!mongoose.Types.ObjectId.isValid(String(requesterId))) {
      return { ok: false, status: 403, message: "Invalid admin identity." };
    }
    const admin = await Admin.findById(requesterId).select("_id name email").lean();
    if (!admin) {
      return { ok: false, status: 403, message: "Admin account not found." };
    }
    return { ok: true, admin };
  }
  return { ok: true, admin: null };
}

async function verifyParentOwnsStudent(studentDoc, requesterId, parentEmail) {
  const targetId = String(studentDoc._id);

  if (requesterId && mongoose.Types.ObjectId.isValid(String(requesterId))) {
    const parent = await Parent.findById(requesterId)
      .select("_id studentId studentIds email")
      .lean();
    if (parent) {
      const linkedIds = new Set();
      if (parent.studentId) linkedIds.add(String(parent.studentId));
      if (Array.isArray(parent.studentIds)) {
        parent.studentIds.forEach((id) => linkedIds.add(String(id)));
      }
      if (linkedIds.has(targetId)) return true;
    }
  }

  const email = String(parentEmail || "").trim().toLowerCase();
  if (email) {
    const parent = await Parent.findOne({ email })
      .select("_id studentId studentIds email")
      .lean();
    if (parent) {
      const linkedIds = new Set();
      if (parent.studentId) linkedIds.add(String(parent.studentId));
      if (Array.isArray(parent.studentIds)) {
        parent.studentIds.forEach((id) => linkedIds.add(String(id)));
      }
      if (linkedIds.has(targetId)) return true;
    }
    // Legacy fallback: Student.parentEmail match
    if (
      studentDoc.parentEmail &&
      String(studentDoc.parentEmail).trim().toLowerCase() === email
    ) {
      return true;
    }
  }

  return false;
}

// ============================================================================
// GET /api/attendance/classes
// Distinct class & section pairs derived from Student collection
// ============================================================================
export async function getAvailableClasses(req, res) {
  try {
    const students = await Student.find({})
      .select("className section")
      .lean();

    const map = new Map();
    students.forEach((s) => {
      const className = String(s.className || "").trim();
      const section = String(s.section || "").trim().toUpperCase();
      if (!className || !section) return;
      if (!map.has(className)) map.set(className, new Set());
      map.get(className).add(section);
    });

    const classes = Array.from(map.keys())
      .sort(sortClassName)
      .map((className) => ({
        className,
        sections: Array.from(map.get(className)).sort(),
      }));

    return res.json({ classes, today: getTodaySchoolDate() });
  } catch (err) {
    console.error("Error loading attendance classes:", err);
    return res.status(500).json({ message: "Failed to load classes" });
  }
}

// ============================================================================
// GET /api/attendance/teacher/classes?teacherId=...
// Authorized class & section pairs for a specific teacher
// ============================================================================
export async function getTeacherAuthorizedClasses(req, res) {
  try {
    const { teacherId } = req.query;
    if (!teacherId || !mongoose.Types.ObjectId.isValid(String(teacherId))) {
      return res.status(400).json({ message: "Valid teacherId is required" });
    }

    const teacher = await Teacher.findById(teacherId)
      .select("_id name teaching")
      .lean();
    if (!teacher) {
      return res.status(404).json({ message: "Teacher not found" });
    }

    const map = new Map();
    (Array.isArray(teacher.teaching) ? teacher.teaching : []).forEach((t) => {
      const className = String(t.className || "").trim();
      const section = String(t.section || "").trim().toUpperCase();
      if (!className || !section) return;
      if (!map.has(className)) map.set(className, new Set());
      map.get(className).add(section);
    });

    const classes = Array.from(map.keys())
      .sort(sortClassName)
      .map((className) => ({
        className,
        sections: Array.from(map.get(className)).sort(),
      }));

    return res.json({
      teacherId: teacher._id,
      teacherName: teacher.name,
      classes,
      today: getTodaySchoolDate(),
    });
  } catch (err) {
    console.error("Error loading teacher attendance classes:", err);
    return res.status(500).json({ message: "Failed to load teacher classes" });
  }
}

// ============================================================================
// GET /api/attendance/class-sheet
// Query: className, section, date, requesterRole, requesterId
// Returns students in the class/section merged with existing attendance for date
// ============================================================================
export async function getClassSheet(req, res) {
  try {
    const className = String(req.query.className || "").trim();
    const section = String(req.query.section || "").trim().toUpperCase();
    const date = String(req.query.date || getTodaySchoolDate()).trim();
    const requesterRole = String(req.query.requesterRole || "").trim().toLowerCase();
    const requesterId = String(req.query.requesterId || "").trim();

    if (!className || !section) {
      return res.status(400).json({ message: "className and section are required" });
    }
    if (!["A", "B", "C"].includes(section)) {
      return res.status(400).json({ message: "Section must be A, B, or C" });
    }
    if (!isValidCalendarDate(date)) {
      return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD." });
    }

    if (requesterRole === "teacher") {
      if (!requesterId || !mongoose.Types.ObjectId.isValid(requesterId)) {
        return res.status(403).json({ message: "Valid teacher identity required." });
      }
      const teacher = await Teacher.findById(requesterId).select("_id teaching").lean();
      if (!teacher || !teacherCanAccessClass(teacher, className, section)) {
        return res.status(403).json({
          message: `You are not authorized to access attendance for ${className} - Section ${section}.`,
        });
      }
    } else if (requesterRole === "admin") {
      const check = await verifyAdminRequester(requesterRole, requesterId);
      if (!check.ok) return res.status(check.status).json({ message: check.message });
    } else {
      return res.status(403).json({ message: "Only teachers and admins can access class sheets." });
    }

    const students = await Student.find({ className, section })
      .select("_id name rollNo className section")
      .lean();
    students.sort(sortRollNo);

    const existingRecords = await Attendance.find({ className, section, date }).lean();
    const byStudentId = new Map();
    existingRecords.forEach((rec) => {
      byStudentId.set(String(rec.studentId), rec);
    });

    const rows = students.map((student) => {
      const rec = byStudentId.get(String(student._id));
      return {
        studentId: student._id,
        studentName: student.name,
        rollNo: student.rollNo,
        className: student.className,
        section: student.section,
        attendanceId: rec?._id || null,
        status: rec?.status || "",
        remarks: rec?.remarks || "",
        markedByName: rec?.markedByName || "",
        markedByRole: rec?.markedByRole || "",
        updatedAt: rec?.updatedAt || null,
      };
    });

    const today = getTodaySchoolDate();

    return res.json({
      className,
      section,
      date,
      today,
      isFutureDate: date > today,
      hasExisting: existingRecords.length > 0,
      existingCount: existingRecords.length,
      totalStudents: rows.length,
      rows,
    });
  } catch (err) {
    console.error("Error loading class attendance sheet:", err);
    return res.status(500).json({ message: "Failed to load class attendance sheet" });
  }
}

// ============================================================================
// POST /api/attendance/mark
// Body: { className, section, date, entries: [{ studentId, status, remarks? }],
//         requesterRole, requesterId, overwrite?: boolean }
// ============================================================================
export async function markDailyAttendance(req, res) {
  try {
    const className = String(req.body?.className || "").trim();
    const section = String(req.body?.section || "").trim().toUpperCase();
    const date = String(req.body?.date || "").trim();
    const entries = Array.isArray(req.body?.entries) ? req.body.entries : [];
    const overwrite = Boolean(req.body?.overwrite);
    const requesterRole = String(req.body?.requesterRole || "").trim().toLowerCase();
    const requesterId = String(req.body?.requesterId || "").trim();

    if (!className || !section || !date) {
      return res.status(400).json({ message: "className, section, and date are required" });
    }
    if (!["A", "B", "C"].includes(section)) {
      return res.status(400).json({ message: "Section must be A, B, or C" });
    }
    if (!isValidCalendarDate(date)) {
      return res.status(400).json({ message: "Invalid attendance date. Use a valid YYYY-MM-DD date." });
    }

    const today = getTodaySchoolDate();
    if (date > today) {
      return res.status(400).json({ message: "Attendance cannot be marked for future dates." });
    }

    if (entries.length === 0) {
      return res.status(400).json({ message: "Please select attendance status for at least one student." });
    }

    // Authorize caller
    let markedBy = null;
    let markedByRole = "teacher";
    let markedByName = "";

    if (requesterRole === "teacher") {
      if (!requesterId || !mongoose.Types.ObjectId.isValid(requesterId)) {
        return res.status(403).json({ message: "Valid teacher identity required." });
      }
      const teacher = await Teacher.findById(requesterId)
        .select("_id name teaching")
        .lean();
      if (!teacher) {
        return res.status(404).json({ message: "Teacher account not found." });
      }
      if (!teacherCanAccessClass(teacher, className, section)) {
        return res.status(403).json({
          message: `You are not authorized to mark attendance for ${className} - Section ${section}.`,
        });
      }
      markedBy = teacher._id;
      markedByRole = "teacher";
      markedByName = teacher.name || "Teacher";
    } else if (requesterRole === "admin") {
      const check = await verifyAdminRequester(requesterRole, requesterId);
      if (!check.ok) return res.status(check.status).json({ message: check.message });
      markedBy = null;
      markedByRole = "admin";
      markedByName = check.admin?.name || "Admin";
    } else {
      return res.status(403).json({ message: "Only teachers and admins can mark attendance." });
    }

    // Validate entries: reject duplicates inside payload, invalid statuses, and students outside class/section
    const seenIds = new Set();
    const cleanedEntries = [];
    for (const entry of entries) {
      const studentId = String(entry?.studentId || "").trim();
      const status = String(entry?.status || "").trim();
      const remarks = String(entry?.remarks || "").trim().slice(0, 250);

      if (!studentId || !mongoose.Types.ObjectId.isValid(studentId)) {
        return res.status(400).json({ message: "Invalid studentId in attendance entries." });
      }
      if (!ATTENDANCE_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `Invalid status "${status}". Allowed: Present, Absent, Late.`,
        });
      }
      if (seenIds.has(studentId)) {
        return res.status(400).json({ message: "Duplicate student entry detected in request." });
      }
      seenIds.add(studentId);
      cleanedEntries.push({ studentId, status, remarks });
    }

    const students = await Student.find({
      _id: { $in: cleanedEntries.map((e) => e.studentId) },
      className,
      section,
    })
      .select("_id name rollNo className section")
      .lean();

    const studentMap = new Map(students.map((s) => [String(s._id), s]));
    if (studentMap.size !== cleanedEntries.length) {
      return res.status(400).json({
        message: "One or more students do not belong to the selected class and section.",
      });
    }

    // Guard against accidental overwrite of previously saved attendance
    const existingForDate = await Attendance.find({
      studentId: { $in: cleanedEntries.map((e) => e.studentId) },
      date,
    })
      .select("_id studentId status")
      .lean();

    if (existingForDate.length > 0 && !overwrite) {
      return res.status(409).json({
        message: `Attendance already exists for ${existingForDate.length} student(s) on ${date}. Confirm overwrite to update existing records.`,
        requiresOverwrite: true,
        existingCount: existingForDate.length,
      });
    }

    const ops = cleanedEntries.map((entry) => {
      const student = studentMap.get(entry.studentId);
      return {
        updateOne: {
          filter: { studentId: student._id, date },
          update: {
            $set: {
              studentName: student.name,
              rollNo: student.rollNo,
              className: student.className,
              section: student.section,
              status: entry.status,
              remarks: entry.remarks,
              markedBy,
              markedByRole,
              markedByName,
            },
          },
          upsert: true,
        },
      };
    });

    const result = await Attendance.bulkWrite(ops, { ordered: false });

    return res.json({
      message:
        existingForDate.length > 0
          ? `Attendance updated successfully for ${cleanedEntries.length} student(s).`
          : `Attendance saved successfully for ${cleanedEntries.length} student(s).`,
      className,
      section,
      date,
      totalSaved: cleanedEntries.length,
      insertedCount: result.upsertedCount || 0,
      modifiedCount: result.modifiedCount || 0,
      replacedExisting: existingForDate.length > 0,
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        message: "Duplicate attendance record detected for this student and date.",
        requiresOverwrite: true,
      });
    }
    console.error("Error saving daily attendance:", err);
    return res.status(500).json({ message: "Failed to save attendance" });
  }
}

// ============================================================================
// GET /api/attendance/admin/summary
// Query: date, className, section, requesterRole, requesterId
// ============================================================================
export async function getAdminSummary(req, res) {
  try {
    const check = await verifyAdminRequester(req.query.requesterRole, req.query.requesterId);
    if (!check.ok) return res.status(check.status).json({ message: check.message });

    const today = getTodaySchoolDate();
    const date = String(req.query.date || today).trim();
    const className = String(req.query.className || "").trim();
    const section = String(req.query.section || "").trim().toUpperCase();

    if (!isValidCalendarDate(date)) {
      return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD." });
    }

    const studentFilter = {};
    const recordFilter = { date };
    if (className) {
      studentFilter.className = className;
      recordFilter.className = className;
    }
    if (section) {
      studentFilter.section = section;
      recordFilter.section = section;
    }

    const [students, records] = await Promise.all([
      Student.find(studentFilter).select("_id className section").lean(),
      Attendance.find(recordFilter).select("studentId className section status").lean(),
    ]);

    let present = 0;
    let absent = 0;
    let late = 0;

    const classMap = new Map();
    students.forEach((s) => {
      const key = `${s.className}||${s.section}`;
      if (!classMap.has(key)) {
        classMap.set(key, {
          className: s.className,
          section: s.section,
          totalStudents: 0,
          present: 0,
          absent: 0,
          late: 0,
        });
      }
      classMap.get(key).totalStudents += 1;
    });

    if (date <= today) {
      records.forEach((r) => {
        if (r.status === "Present") present += 1;
        else if (r.status === "Absent") absent += 1;
        else if (r.status === "Late") late += 1;

        const key = `${r.className}||${r.section}`;
        if (!classMap.has(key)) {
          classMap.set(key, {
            className: r.className,
            section: r.section,
            totalStudents: 0,
            present: 0,
            absent: 0,
            late: 0,
          });
        }
        const entry = classMap.get(key);
        if (r.status === "Present") entry.present += 1;
        else if (r.status === "Absent") entry.absent += 1;
        else if (r.status === "Late") entry.late += 1;
      });
    }

    const recorded = present + absent + late;
    const totalStudents = students.length;
    const unmarked = Math.max(0, totalStudents - recorded);
    const percentage = date > today ? null : computePercentage(present, late, absent);

    const classBreakdown = Array.from(classMap.values())
      .sort((a, b) => sortClassName(a.className, b.className) || a.section.localeCompare(b.section))
      .map((item) => {
        const recCount = item.present + item.absent + item.late;
        return {
          ...item,
          recorded: recCount,
          unmarked: Math.max(0, item.totalStudents - recCount),
          percentage: date > today ? null : computePercentage(item.present, item.late, item.absent),
        };
      });

    return res.json({
      date,
      today,
      isFutureDate: date > today,
      totalStudents,
      present,
      absent,
      late,
      recorded,
      unmarked,
      percentage,
      classBreakdown,
    });
  } catch (err) {
    console.error("Error loading admin attendance summary:", err);
    return res.status(500).json({ message: "Failed to load attendance summary" });
  }
}

// ============================================================================
// GET /api/attendance/admin/records
// Query: date, startDate, endDate, className, section, status, search,
//        studentId, page, limit, requesterRole, requesterId
// ============================================================================
export async function getAdminRecords(req, res) {
  try {
    const check = await verifyAdminRequester(req.query.requesterRole, req.query.requesterId);
    if (!check.ok) return res.status(check.status).json({ message: check.message });

    const { date, startDate, endDate, className, section, status, search, studentId } = req.query;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 15));

    const filter = {};
    if (date) {
      if (!isValidCalendarDate(String(date).trim())) {
        return res.status(400).json({ message: "Invalid date format. Use YYYY-MM-DD." });
      }
      filter.date = String(date).trim();
    } else if (startDate || endDate) {
      filter.date = {};
      if (startDate && isValidCalendarDate(String(startDate).trim())) {
        filter.date.$gte = String(startDate).trim();
      }
      if (endDate && isValidCalendarDate(String(endDate).trim())) {
        filter.date.$lte = String(endDate).trim();
      }
      if (Object.keys(filter.date).length === 0) delete filter.date;
    }

    if (className) filter.className = String(className).trim();
    if (section) filter.section = String(section).trim().toUpperCase();
    if (status && ATTENDANCE_STATUSES.includes(String(status).trim())) {
      filter.status = String(status).trim();
    }
    if (studentId && mongoose.Types.ObjectId.isValid(String(studentId))) {
      filter.studentId = new mongoose.Types.ObjectId(String(studentId));
    }

    if (search && String(search).trim()) {
      const escaped = String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      filter.$or = [{ studentName: regex }, { rollNo: regex }, { className: regex }];
    }

    const [total, records] = await Promise.all([
      Attendance.countDocuments(filter),
      Attendance.find(filter)
        .sort({ date: -1, className: 1, section: 1, rollNo: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
    ]);

    return res.json({
      records,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    console.error("Error loading admin attendance records:", err);
    return res.status(500).json({ message: "Failed to load attendance records" });
  }
}

// ============================================================================
// GET /api/attendance/admin/monthly
// Query: month (YYYY-MM), className, section, search, requesterRole, requesterId
// ============================================================================
export async function getAdminMonthlyReport(req, res) {
  try {
    const check = await verifyAdminRequester(req.query.requesterRole, req.query.requesterId);
    if (!check.ok) return res.status(check.status).json({ message: check.message });

    const today = getTodaySchoolDate();
    const month = String(req.query.month || today.slice(0, 7)).trim();
    const className = String(req.query.className || "").trim();
    const section = String(req.query.section || "").trim().toUpperCase();
    const search = String(req.query.search || "").trim().toLowerCase();

    if (!isValidMonth(month)) {
      return res.status(400).json({ message: "Invalid month format. Use YYYY-MM." });
    }

    const { startDate, endDate } = monthRange(month);
    // Exclude future dates from monthly report counts and percentages
    const effectiveEnd = endDate > today ? today : endDate;

    const studentFilter = {};
    if (className) studentFilter.className = className;
    if (section) studentFilter.section = section;

    let students = await Student.find(studentFilter)
      .select("_id name rollNo className section")
      .lean();

    if (search) {
      students = students.filter(
        (s) =>
          String(s.name || "").toLowerCase().includes(search) ||
          String(s.rollNo || "").toLowerCase().includes(search) ||
          String(s.className || "").toLowerCase().includes(search)
      );
    }

    students.sort(
      (a, b) =>
        sortClassName(a.className, b.className) ||
        String(a.section || "").localeCompare(String(b.section || "")) ||
        sortRollNo(a, b)
    );

    const studentIds = students.map((s) => s._id);
    const records =
      effectiveEnd >= startDate && studentIds.length > 0
        ? await Attendance.find({
            studentId: { $in: studentIds },
            date: { $gte: startDate, $lte: effectiveEnd },
          })
            .select("studentId date status")
            .lean()
        : [];

    const statsByStudent = new Map();
    const schoolDates = new Set();

    records.forEach((r) => {
      const sid = String(r.studentId);
      schoolDates.add(r.date);
      if (!statsByStudent.has(sid)) {
        statsByStudent.set(sid, { present: 0, absent: 0, late: 0 });
      }
      const st = statsByStudent.get(sid);
      if (r.status === "Present") st.present += 1;
      else if (r.status === "Absent") st.absent += 1;
      else if (r.status === "Late") st.late += 1;
    });

    let totalPresent = 0;
    let totalAbsent = 0;
    let totalLate = 0;

    const rows = students.map((s) => {
      const st = statsByStudent.get(String(s._id)) || { present: 0, absent: 0, late: 0 };
      const recordedDays = st.present + st.absent + st.late;
      totalPresent += st.present;
      totalAbsent += st.absent;
      totalLate += st.late;
      return {
        studentId: s._id,
        studentName: s.name,
        rollNo: s.rollNo,
        className: s.className,
        section: s.section,
        present: st.present,
        absent: st.absent,
        late: st.late,
        recordedDays,
        percentage: computePercentage(st.present, st.late, st.absent),
      };
    });

    return res.json({
      month,
      today,
      recordedSchoolDays: schoolDates.size,
      totals: {
        totalStudents: rows.length,
        present: totalPresent,
        absent: totalAbsent,
        late: totalLate,
        recorded: totalPresent + totalAbsent + totalLate,
        percentage: computePercentage(totalPresent, totalLate, totalAbsent),
      },
      rows,
    });
  } catch (err) {
    console.error("Error loading monthly attendance report:", err);
    return res.status(500).json({ message: "Failed to load monthly report" });
  }
}

// ============================================================================
// PUT /api/attendance/:id
// Update a single attendance record (Admin, or authorized Teacher for own class)
// ============================================================================
export async function updateAttendanceRecord(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(id))) {
      return res.status(400).json({ message: "Invalid attendance record id" });
    }

    const record = await Attendance.findById(id);
    if (!record) {
      return res.status(404).json({ message: "Attendance record not found" });
    }

    const today = getTodaySchoolDate();
    if (record.date > today) {
      return res.status(400).json({ message: "Cannot modify future attendance dates." });
    }

    const requesterRole = String(req.body?.requesterRole || "").trim().toLowerCase();
    const requesterId = String(req.body?.requesterId || "").trim();

    if (requesterRole === "admin") {
      const check = await verifyAdminRequester(requesterRole, requesterId);
      if (!check.ok) return res.status(check.status).json({ message: check.message });
      record.markedBy = null;
      record.markedByRole = "admin";
      record.markedByName = check.admin?.name || "Admin";
    } else if (requesterRole === "teacher") {
      if (!requesterId || !mongoose.Types.ObjectId.isValid(requesterId)) {
        return res.status(403).json({ message: "Valid teacher identity required." });
      }
      const teacher = await Teacher.findById(requesterId).select("_id name teaching").lean();
      if (!teacher || !teacherCanAccessClass(teacher, record.className, record.section)) {
        return res.status(403).json({
          message: "You are not authorized to edit attendance for this class.",
        });
      }
      record.markedBy = teacher._id;
      record.markedByRole = "teacher";
      record.markedByName = teacher.name || "Teacher";
    } else {
      return res.status(403).json({ message: "Only admins and authorized teachers can edit attendance." });
    }

    const status = String(req.body?.status || "").trim();
    if (!ATTENDANCE_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `Invalid status "${status}". Allowed: Present, Absent, Late.`,
      });
    }

    record.status = status;
    if (req.body?.remarks !== undefined) {
      record.remarks = String(req.body.remarks || "").trim().slice(0, 250);
    }

    await record.save();

    return res.json({
      message: "Attendance record updated successfully.",
      record,
    });
  } catch (err) {
    console.error("Error updating attendance record:", err);
    return res.status(500).json({ message: "Failed to update attendance record" });
  }
}

// ============================================================================
// DELETE /api/attendance/:id (Admin only)
// ============================================================================
export async function deleteAttendanceRecord(req, res) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(id))) {
      return res.status(400).json({ message: "Invalid attendance record id" });
    }

    const requesterRole = String(req.query.requesterRole || req.body?.requesterRole || "").trim().toLowerCase();
    const requesterId = String(req.query.requesterId || req.body?.requesterId || "").trim();

    if (requesterRole !== "admin") {
      return res.status(403).json({ message: "Only admins can delete attendance records." });
    }
    const check = await verifyAdminRequester(requesterRole, requesterId);
    if (!check.ok) return res.status(check.status).json({ message: check.message });

    const deleted = await Attendance.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ message: "Attendance record not found" });
    }

    return res.json({ message: "Attendance record deleted successfully." });
  } catch (err) {
    console.error("Error deleting attendance record:", err);
    return res.status(500).json({ message: "Failed to delete attendance record" });
  }
}

// ============================================================================
// GET /api/attendance/student/:studentId
// Query: month (YYYY-MM), requesterRole, requesterId, parentEmail
// Strict ownership check for student (self only) and parent (linked child only)
// ============================================================================
export async function getStudentAttendance(req, res) {
  try {
    const { studentId } = req.params;
    if (!studentId || !mongoose.Types.ObjectId.isValid(String(studentId))) {
      return res.status(400).json({ message: "Valid studentId is required" });
    }

    const student = await Student.findById(studentId)
      .select("_id name rollNo className section parentEmail")
      .lean();
    if (!student) {
      return res.status(404).json({ message: "Student not found" });
    }

    const requesterRole = String(req.query.requesterRole || "").trim().toLowerCase();
    const requesterId = String(req.query.requesterId || "").trim();
    const parentEmail = String(req.query.parentEmail || "").trim().toLowerCase();

    if (requesterRole === "student") {
      if (!requesterId || String(requesterId) !== String(student._id)) {
        return res.status(403).json({ message: "Students can only view their own attendance." });
      }
    } else if (requesterRole === "parent") {
      const allowed = await verifyParentOwnsStudent(student, requesterId, parentEmail);
      if (!allowed) {
        return res.status(403).json({
          message: "Parents can only view attendance for their linked children.",
        });
      }
    } else if (requesterRole === "admin") {
      const check = await verifyAdminRequester(requesterRole, requesterId);
      if (!check.ok) return res.status(check.status).json({ message: check.message });
    } else if (requesterRole === "teacher") {
      const teacher = requesterId && mongoose.Types.ObjectId.isValid(requesterId)
        ? await Teacher.findById(requesterId).select("_id teaching").lean()
        : null;
      if (!teacher || !teacherCanAccessClass(teacher, student.className, student.section)) {
        return res.status(403).json({
          message: "Teachers can only view attendance for students in their assigned classes.",
        });
      }
    } else {
      return res.status(403).json({ message: "Unauthorized access to student attendance." });
    }

    const today = getTodaySchoolDate();
    const month = String(req.query.month || today.slice(0, 7)).trim();
    if (!isValidMonth(month)) {
      return res.status(400).json({ message: "Invalid month format. Use YYYY-MM." });
    }

    // Fetch all attendance up to today for overall summary & daily history
    const allRecords = await Attendance.find({
      studentId: student._id,
      date: { $lte: today },
    })
      .sort({ date: -1 })
      .lean();

    let overallPresent = 0;
    let overallAbsent = 0;
    let overallLate = 0;

    allRecords.forEach((r) => {
      if (r.status === "Present") overallPresent += 1;
      else if (r.status === "Absent") overallAbsent += 1;
      else if (r.status === "Late") overallLate += 1;
    });

    const { startDate, endDate } = monthRange(month);
    const monthRecords = allRecords.filter((r) => r.date >= startDate && r.date <= endDate);

    let monthPresent = 0;
    let monthAbsent = 0;
    let monthLate = 0;

    monthRecords.forEach((r) => {
      if (r.status === "Present") monthPresent += 1;
      else if (r.status === "Absent") monthAbsent += 1;
      else if (r.status === "Late") monthLate += 1;
    });

    return res.json({
      student: {
        _id: student._id,
        name: student.name,
        rollNo: student.rollNo,
        className: student.className,
        section: student.section,
      },
      today,
      month,
      overall: {
        present: overallPresent,
        absent: overallAbsent,
        late: overallLate,
        recordedDays: overallPresent + overallAbsent + overallLate,
        percentage: computePercentage(overallPresent, overallLate, overallAbsent),
      },
      monthSummary: {
        present: monthPresent,
        absent: monthAbsent,
        late: monthLate,
        recordedDays: monthPresent + monthAbsent + monthLate,
        percentage: computePercentage(monthPresent, monthLate, monthAbsent),
      },
      monthRecords,
      history: allRecords,
    });
  } catch (err) {
    console.error("Error loading student attendance:", err);
    return res.status(500).json({ message: "Failed to load student attendance" });
  }
}
