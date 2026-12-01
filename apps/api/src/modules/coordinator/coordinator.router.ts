
import { Router } from "express";

import { requireAuth } from "../../middleware/auth.middleware.js";
import { rbac } from "../../middleware/rbac.middleware.js";
import { getCoordinatorDashboardController, getCoordinatorStatusController } from "./coordinator.controller.js";

const CoordinatorRouter = Router();

CoordinatorRouter.get(
  "/dashboard",
  requireAuth,
  rbac("coordinator", "view"),
  getCoordinatorDashboardController,
);

CoordinatorRouter.get(
  "/",
  requireAuth,
  rbac("coordinator", "view"),
  getCoordinatorStatusController,
);

export default CoordinatorRouter;
