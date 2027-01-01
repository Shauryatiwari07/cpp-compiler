import { Router, type IRouter } from "express";
import { CompileRequestSchema, InspectRequestSchema, TestRequestSchema } from "../types.js";
import { compileAndRun, inspectCode, runTestCases } from "../lib/runner.js";

const router: IRouter = Router();

router.post("/compile", async (req, res) => {
  const parsed = CompileRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid compile request.",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const result = await compileAndRun(parsed.data);
  res.json(result);
});

router.post("/test", async (req, res) => {
  const parsed = TestRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid test request.",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const result = await runTestCases(parsed.data);
  res.json(result);
});

router.post("/inspect", async (req, res) => {
  const parsed = InspectRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid inspect request.",
      details: parsed.error.flatten().fieldErrors,
    });
    return;
  }

  const result = await inspectCode(parsed.data);
  res.json(result);
});

export default router;
