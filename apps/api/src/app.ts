import Fastify, { type FastifyServerOptions } from "fastify";
import { hasZodFastifySchemaValidationErrors, serializerCompiler, validatorCompiler } from "fastify-type-provider-zod";
import { guardRoutes } from "./access.ts";
import type { Db } from "./db/index.ts";
import { fromDatabaseError, HttpError } from "./errors.ts";
import { advertisingRoutes } from "./routes/advertising.ts";
import type { Services } from "./amazon/sync.ts";
import { connectionRoutes } from "./routes/connections.ts";
import { authRoutes } from "./routes/auth.ts";
import { dashboardRoutes } from "./routes/dashboard.ts";
import { growthRoutes } from "./routes/growth.ts";
import { inventoryRoutes } from "./routes/inventory.ts";
import { marketplaceRoutes } from "./routes/marketplaces.ts";
import { memberRoutes } from "./routes/members.ts";
import { orderRoutes } from "./routes/orders.ts";
import { performanceRoutes } from "./routes/performance.ts";
import { productRoutes } from "./routes/products.ts";
import { salesRoutes } from "./routes/sales.ts";
import { workspaceRoutes } from "./routes/workspaces.ts";
import { uploadRoutes } from "./uploads.ts";

/** Every error response has the shape `{ message, issues? }`. */
export function buildApp(db: Db, uploadDirectory: string, services: Services, options: FastifyServerOptions = {}) {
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

  app.decorateRequest("user", null);
  guardRoutes(app, db);

  app.get("/health", { config: { access: "public" } }, async () => {
    await db.execute("select 1");
    return { ok: true };
  });
  app.register(authRoutes(db));
  app.register(marketplaceRoutes(db));
  app.register(connectionRoutes(db, services));
  app.register(productRoutes(db));
  app.register(inventoryRoutes(db));
  app.register(orderRoutes(db));
  app.register(dashboardRoutes(db));
  app.register(performanceRoutes(db));
  app.register(salesRoutes(db));
  app.register(advertisingRoutes(db));
  app.register(growthRoutes(db));
  app.register(workspaceRoutes(db));
  app.register(memberRoutes(db));
  app.register(uploadRoutes(uploadDirectory));
  return app;
}
