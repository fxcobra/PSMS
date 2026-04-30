const path = require("path");
const fs = require("fs");
const { PrismaClient } = require("@prisma/client");

function hasFlag(name) {
  return process.argv.includes(name);
}

function rmDirContents(dir) {
  if (!fs.existsSync(dir)) return 0;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  let removed = 0;
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      removed += rmDirContents(p);
      const left = fs.readdirSync(p).length;
      if (left === 0) {
        fs.rmdirSync(p);
      }
    } else {
      fs.unlinkSync(p);
      removed += 1;
    }
  }
  return removed;
}

async function main() {
  const yes = hasFlag("--yes") || process.env.FORCE_REFRESH_SYSTEM === "1";
  if (!yes) {
    console.error("Refusing to run without --yes");
    process.exit(2);
  }

  const clearUploads = hasFlag("--clear-uploads");
  const wipeConfig = hasFlag("--wipe-config");

  const prisma = new PrismaClient();
  try {
    await prisma.$transaction(async (tx) => {
      await tx.orderItem.deleteMany({});
      await tx.orderEvent.deleteMany({});
      await tx.whatsAppMessageLog.deleteMany({});

      await tx.product.updateMany({ data: { orderId: null, batchId: null } });
      await tx.order.deleteMany({});
      await tx.product.deleteMany({});
      await tx.batch.deleteMany({});

      if (wipeConfig) {
        await tx.deliveryOption.deleteMany({});
        await tx.warehouse.deleteMany({});
      }
    });

    let uploadsRemoved = 0;
    if (clearUploads) {
      const uploadsDir = path.join(process.cwd(), "public", "uploads");
      uploadsRemoved = rmDirContents(uploadsDir);
    }

    const nextDir = path.join(process.cwd(), ".next");
    if (fs.existsSync(nextDir)) {
      fs.rmSync(nextDir, { recursive: true, force: true });
    }

    console.log(
      JSON.stringify(
        {
          success: true,
          clearedUploads: clearUploads,
          uploadsFilesRemoved: uploadsRemoved,
          wipedConfig: wipeConfig,
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect().catch(() => {});
  }
}

main().catch((e) => {
  console.error(e?.message || String(e));
  process.exit(1);
});

