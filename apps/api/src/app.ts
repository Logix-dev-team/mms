import Fastify, { type FastifyServerOptions } from "fastify";
import { hasZodFastifySchemaValidationErrors, serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import { requireSession } from "./auth.ts";
import type { Db } from "./db/index.ts";
import { fromDatabaseError, HttpError } from "./errors.ts";
import { authRoutes } from "./routes/auth.ts";
import { dashboardRoutes } from "./routes/dashboard.ts";
import { marketplaceRoutes } from "./routes/marketplaces.ts";
import { performanceRoutes } from "./routes/performance.ts";
import { productRoutes } from "./routes/products.ts";
import { uploadRoutes } from "./uploads.ts";

/** Every error response has the shape `{ message, issues? }`. */
export function buildApp(db: Db, uploadDirectory: string, options: FastifyServerOptions = {}) {
  const app = Fastify(options);
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  app.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const issues = error.validation.map((v) => ({ path: v.instancePath, message: v.message }));
      return reply.code(400).send({ message: issues[0]?.message ?? "Invalid request.", issues });
    }
    const known = error instanceof HttpError ? error : fromDatabaseError(error);
    if (known) return reply.code(known.statusCode).send({ message: known.message });
    if (error.statusCode && error.statusCode < 500) {
      return reply.code(error.statusCode).send({ message: error.message });
    }
    req.log.error(error);
    return reply.code(500).send({ message: "Something went wrong on the server." });
  });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ message: "Not found." }));

  requireSession(app, db);

  app.get("/health", { config: { public: true } }, async () => {
    await db.execute("select 1");
    return { ok: true };
  });
  app.register(authRoutes(db));
  app.register(marketplaceRoutes(db));
  app.register(productRoutes(db));
  app.register(dashboardRoutes(db));
  app.register(performanceRoutes(db));
  app.register(uploadRoutes(uploadDirectory));
  return app;
}
