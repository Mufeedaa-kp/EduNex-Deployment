import { Router } from "express";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { rbac } from "../../middleware/rbac.middleware.js";
import {attendanceParamsSchema,attendanceQuerySchema,saveAttendanceSchema} from "./attendance.validation.js";
import validate from "../../middleware/validate.middleware.js";
import {getEventAttendanceController,GetHodAttendanceEvents,getStudentAttendanceController,saveAttendanceController} from "./attendance.controller.js";

const attendanceRouter = Router();

attendanceRouter.get(
  "/event/:eventId",
  requireAuth,
  rbac("attendance", "view"),
  validate(attendanceParamsSchema, "params"),
  validate(attendanceQuerySchema, "query"),
  getEventAttendanceController,
);

attendanceRouter.post(
  "/event/:eventId",
  requireAuth,
  rbac("attendance", "mark"),
  validate(attendanceParamsSchema, "params"),
  validate(saveAttendanceSchema, "body"),
  saveAttendanceController,
);


attendanceRouter.get(
  "/student",
  requireAuth,
  rbac("attendance", "view"),
  getStudentAttendanceController,
);


attendanceRouter.get(
  "/events",
  requireAuth,
  rbac("attendance", "view"),
  validate(attendanceQuerySchema, "query"),
  GetHodAttendanceEvents,
);


export default attendanceRouter;
