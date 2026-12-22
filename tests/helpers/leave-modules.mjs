import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { z } from "zod";

export function loadLeaveModule(name, db) {
  const source = readFileSync(new URL(`../../src/lib/${name}.ts`, import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const loadedModule = { exports: {} };
  vm.runInNewContext(compiled.outputText, {
    module: loadedModule, exports: loadedModule.exports,
    require: (dependency) => {
      if (dependency === "server-only") return {};
      if (dependency === "zod") return { z };
      if (dependency === "@/lib/supabase") return { getSupabaseAdmin: () => db };
      if (dependency === "@/lib/leave-employee-identity")
        return loadLeaveModule("leave-employee-identity", db);
      throw new Error(dependency);
    },
  });
  return loadedModule.exports;
}
