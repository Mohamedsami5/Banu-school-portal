import express from "express";
import {
  getAvailableClasses,
  getTeacherAuthorizedClasses,
  getClassSheet,
  markDailyAttendance,
  getAdminSummary,
  getAdminRecords,
  getAdminMonthlyReport,
  updateAttendanceRecord,
  deleteAttendanceRecord,
  getStudentAttendance,
} from "../controllers/attendanceController.js";

const router = express.Router();

router.get("/classes", getAvailableClasses);
router.get("/teacher/classes", getTeacherAuthorizedClasses);
router.get("/class-sheet", getClassSheet);
router.post("/mark", markDailyAttendance);

router.get("/admin/summary", getAdminSummary);
router.get("/admin/records", getAdminRecords);
router.get("/admin/monthly", getAdminMonthlyReport);

router.get("/student/:studentId", getStudentAttendance);
router.put("/:id", updateAttendanceRecord);
router.delete("/:id", deleteAttendanceRecord);

export default router;
