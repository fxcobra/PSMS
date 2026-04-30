import "server-only";

import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

function safeFolder(input: string) {
  const clean = input.replace(/[^a-zA-Z0-9-_]/g, "").slice(0, 32);
  return clean || "misc";
}

function extFromType(type: string) {
  if (type === "image/jpeg") return ".jpg";
  if (type === "image/png") return ".png";
  if (type === "image/webp") return ".webp";
  return "";
}

export async function POST(req: Request) {
  const url = new URL(req.url);
  const folder = safeFolder(url.searchParams.get("folder") || "inventory");

  const form = await req.formData();
  const files = form.getAll("files").filter((f): f is File => f instanceof File);

  if (files.length === 0) {
    return NextResponse.json({ error: "No files uploaded" }, { status: 400 });
  }

  const publicDir = path.join(process.cwd(), "public", "uploads", folder);
  await mkdir(publicDir, { recursive: true });

  const urls: string[] = [];

  for (const file of files) {
    const ext = path.extname(file.name) || extFromType(file.type) || ".bin";
    const name = `${Date.now()}-${crypto.randomUUID()}${ext}`;
    const filePath = path.join(publicDir, name);
    const bytes = await file.arrayBuffer();
    await writeFile(filePath, Buffer.from(bytes));
    urls.push(`/uploads/${folder}/${name}`);
  }

  return NextResponse.json({ urls });
}

