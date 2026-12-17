import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import multipart from "@fastify/multipart";
import type { FastifyPluginAsyncZod } from "fastify-type-provider-zod";
import { z } from "zod";
import { HttpError, notFound } from "./errors.ts";

const MAX_BYTES = 10 * 1024 * 1024;
const contentTypes = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Goes by the file's first bytes, since a name or declared type can claim anything. */
function imageType(data: Buffer): keyof typeof contentTypes | undefined {
  if (data.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "png";
  if (data.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex"))) return "jpg";
  if (data.toString("latin1", 0, 4) === "RIFF" && data.toString("latin1", 8, 12) === "WEBP") return "webp";
}

export const uploadRoutes =
  (directory: string): FastifyPluginAsyncZod =>
  async (app) => {
    await mkdir(directory, { recursive: true });
    await app.register(multipart, { limits: { fileSize: MAX_BYTES, files: 1 } });

    app.post("/uploads", { config: { access: "account" } }, async (req, reply) => {
      const file = await req.file();
      if (!file) throw new HttpError(400, "Choose an image to upload.");
      const data = await file.toBuffer().catch((error) => {
        throw error.code === "FST_REQ_FILE_TOO_LARGE" ? new HttpError(413, "Images can be up to 10 MB.") : error;
      });
      const type = imageType(data);
      if (!type) throw new HttpError(400, "Choose a JPG, PNG or WebP image.");
      const name = `${randomUUID()}.${type}`;
      await writeFile(join(directory, name), data);
      return reply.code(201).send({ path: `/uploads/${name}` });
    });

    app.get(
      "/uploads/:name",
      { config: { access: "account" }, schema: { params: z.object({ name: z.string().regex(/^[0-9a-f-]{36}\.(png|jpg|webp)$/) }) } },
      async (req, reply) => {
        const path = join(directory, req.params.name);
        if (!(await stat(path).catch(() => undefined))) throw notFound("Image");
        return reply
          .type(contentTypes[path.split(".").pop() as keyof typeof contentTypes])
          .header("x-content-type-options", "nosniff")
          .header("cache-control", "private, max-age=31536000, immutable")
          .send(createReadStream(path));
      },
    );
  };
