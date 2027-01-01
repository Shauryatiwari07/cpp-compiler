import { Router, type IRouter } from "express";
import { getCompilers } from "../lib/compilers.js";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  res.json({
    status: "ok",
    platform: process.platform,
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  });
});

router.get("/compilers", async (req, res) => {
  const refresh = req.query.refresh === "1" || req.query.refresh === "true";
  const compilers = await getCompilers(refresh);
  res.json({ compilers, platform: process.platform });
});

export default router;
