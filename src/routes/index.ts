import { Router } from "express";
import { addMember, addMemberSchema, createTeam, createTeamSchema, deleteTeam, listMembers, listTeams, removeUser, resetUserPassword, setTeamUsersActive, setTeamUsersActiveSchema, setUserActive, setUserActiveSchema, teamParamsSchema, updateEmailSchema, updateTeam, updateUserEmail, userParamsSchema } from "../controllers/admin.controller.ts";
import { myChit, pickChit } from "../controllers/chit.controller.ts";
import { changePassword, changePasswordSchema, login, loginSchema, logout, me } from "../controllers/user.controller.ts";
import { REQUEST, validateReq } from "../middlewares/validate-data.middleware.ts";
import { requireRole, verifyJWT } from "../middlewares/verify-token.middleware.ts";

export const router = Router();

router.post("/auth/login", validateReq(loginSchema), login);

// Everything below needs a logged-in user.
router.use(verifyJWT);

router.post("/auth/logout", logout);
router.get("/auth/me", me);
router.patch("/auth/password", validateReq(changePasswordSchema), changePassword);

router.post("/chits/pick", requireRole("user"), pickChit);
router.get("/chits/me", requireRole("user"), myChit);

router.post("/teams", requireRole("admin"), validateReq(createTeamSchema), createTeam);
router.get("/teams", requireRole("admin"), listTeams);
router.patch("/teams/:teamId", requireRole("admin"), validateReq(teamParamsSchema, REQUEST.PARAMS), validateReq(createTeamSchema), updateTeam);
router.delete("/teams/:teamId", requireRole("admin"), validateReq(teamParamsSchema, REQUEST.PARAMS), deleteTeam);
router.post("/teams/:teamId/users", requireRole("admin"), validateReq(teamParamsSchema, REQUEST.PARAMS), validateReq(addMemberSchema), addMember);
router.get("/teams/:teamId/users", requireRole("admin"), validateReq(teamParamsSchema, REQUEST.PARAMS), listMembers);
router.patch("/teams/:teamId/users/active", requireRole("admin"), validateReq(teamParamsSchema, REQUEST.PARAMS), validateReq(setTeamUsersActiveSchema), setTeamUsersActive);
router.post("/users/:userId/reset-password", requireRole("admin"), validateReq(userParamsSchema, REQUEST.PARAMS), resetUserPassword);
router.patch("/users/:userId/email", requireRole("admin"), validateReq(userParamsSchema, REQUEST.PARAMS), validateReq(updateEmailSchema), updateUserEmail);
router.patch("/users/:userId/active", requireRole("admin"), validateReq(userParamsSchema, REQUEST.PARAMS), validateReq(setUserActiveSchema), setUserActive);
router.delete("/users/:userId", requireRole("admin"), validateReq(userParamsSchema, REQUEST.PARAMS), removeUser);
