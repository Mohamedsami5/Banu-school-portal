import mongoose from "mongoose";

const ATTENDANCE_STATUSES = ["Present", "Absent", "Late"];

const attendanceSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    rollNo: {
      type: String,
      required: true,
      trim: true,
    },
    className: {
      type: String,
      required: true,
      trim: true,
    },
    section: {
      type: String,
      required: true,
      trim: true,
      enum: ["A", "B", "C"],
    },
    // Consistent school calendar date string: YYYY-MM-DD
    date: {
      type: String,
      required: true,
      trim: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    status: {
      type: String,
      required: true,
      enum: ATTENDANCE_STATUSES,
    },
    remarks: {
      type: String,
      trim: true,
      default: "",
      maxlength: 250,
    },
    markedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Teacher",
      default: null,
    },
    markedByRole: {
      type: String,
      enum: ["teacher", "admin"],
      default: "teacher",
    },
    markedByName: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

// Strictly prevent duplicate attendance records for the same student on the same school date
attendanceSchema.index({ studentId: 1, date: 1 }, { unique: true });

// Optimize class/date and status summary queries
attendanceSchema.index({ className: 1, section: 1, date: 1 });
attendanceSchema.index({ date: 1, status: 1 });

export { ATTENDANCE_STATUSES };
export default mongoose.model("Attendance", attendanceSchema);
