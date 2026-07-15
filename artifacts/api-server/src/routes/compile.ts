import { Router, type IRouter } from "express";
import { CompileAndRunBody, CompileAndRunResponse } from "@workspace/api-zod";
import { compileAndRunCpp } from "../lib/cppRunner";

const router: IRouter = Router();

router.post("/compile", async (req, res): Promise<void> => {
  const parsed = CompileAndRunBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { code, stdin } = parsed.data;

  req.log.info({ codeLength: code.length }, "Compiling and running C++ code");

  const result = await compileAndRunCpp(code, stdin);

  res.json(CompileAndRunResponse.parse(result));
});

export default router;
