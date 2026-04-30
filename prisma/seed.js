const { PrismaClient, Role, InventoryStatus } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const fs = require("fs");
const path = require("path");

const prisma = new PrismaClient();

function loadDotEnvIfPresent() {
  const envPath = path.join(__dirname, "..", ".env");
  if (!fs.existsSync(envPath)) return;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const s = line.trim();
    if (!s || s.startsWith("#")) continue;
    const idx = s.indexOf("=");
    if (idx <= 0) continue;
    const key = s.slice(0, idx).trim();
    let val = s.slice(idx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

async function main() {
  loadDotEnvIfPresent();

  const usersOnly = process.argv.includes("--users-only");

  const managerPassword = await bcrypt.hash("manager123", 10);
  const agentPassword = await bcrypt.hash("agent123", 10);
  const riderPassword = await bcrypt.hash("rider123", 10);
  const customerPassword = await bcrypt.hash("customer123", 10);

  const emailMigrations = [
    { from: "manager@shopms.local", to: "manager@example.com" },
    { from: "agent@shopms.local", to: "agent@example.com" },
    { from: "rider@shopms.local", to: "rider@example.com" },
    { from: "customer@shopms.local", to: "customer@example.com" },
  ];

  for (const m of emailMigrations) {
    await prisma.user.updateMany({
      where: { email: m.from },
      data: { email: m.to },
    });
  }

  await prisma.user.upsert({
    where: { email: "manager@example.com" },
    update: { name: "Global Manager", role: Role.MANAGER, password: managerPassword },
    create: {
      name: "Global Manager",
      email: "manager@example.com",
      password: managerPassword,
      role: Role.MANAGER,
    },
  });

  await prisma.user.upsert({
    where: { email: "agent@example.com" },
    update: { name: "Sales Agent", role: Role.AGENT, password: agentPassword },
    create: {
      name: "Sales Agent",
      email: "agent@example.com",
      password: agentPassword,
      role: Role.AGENT,
    },
  });

  await prisma.user.upsert({
    where: { email: "rider@example.com" },
    update: { name: "Dispatch Rider", role: Role.RIDER, password: riderPassword },
    create: {
      name: "Dispatch Rider",
      email: "rider@example.com",
      password: riderPassword,
      role: Role.RIDER,
    },
  });

  await prisma.user.upsert({
    where: { email: "customer@example.com" },
    update: { name: "Customer", role: Role.CUSTOMER, password: customerPassword },
    create: {
      name: "Customer",
      email: "customer@example.com",
      password: customerPassword,
      role: Role.CUSTOMER,
    },
  });

  if (usersOnly) {
    return;
  }

  const sampleProducts = [
    {
      identifier: "358291048821932",
      name: "iPhone 15 Pro Max",
      brand: "Apple",
      category: "Smartphones",
      specs: "256GB • 8GB RAM • Blue Titanium",
      storage: "256GB",
      ram: "8GB RAM",
      quantity: 1,
      grade: "MINT CONDITION",
      price: 18500,
      status: InventoryStatus.GHANA_HUB,
      location: "ACCRA OFFICE",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuBmFVrOa-FcPzasuPXBK3epnLkQsdjBqkNLp6_wB_zAnkyEmBPv_sR77rV6_dy5OclnRFPR7hor5F60VFM6uMuqGA5vVpDebsnCIRU978WL3PYGZ1Mnjy3-SqtWsoNENit7dZt3V0OMExhveKo2PRpYncCYIEDBMxE9qGHdXiBjybi8b5RnsI9vEwsl8YRqqjm2if1bxOawugyoylMODlikWl4gMVe4k47aJAasDiiICTXht8Qh5nm151F4MSlq9lkClcijWyicfxg",
    },
    {
      identifier: "356891004452001",
      name: "iPad Pro M2",
      brand: "Apple",
      category: "Tablets",
      specs: "256GB • 8GB RAM • 11-inch • Space Gray",
      storage: "256GB",
      ram: "8GB RAM",
      quantity: 1,
      grade: "BRAND NEW",
      price: 12200,
      status: InventoryStatus.IN_TRANSIT,
      location: "ETA: 4 DAYS",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuCvgKW7wycKB3mrbznT7p3y6SZwheKViOvgsZeUw1_x9Id4x17E_3qj8PiAGrcVUU55_gCP4lIhfzKZKWrUIJZWXb_39q3XUSPSkndNpU2C3GgQQ7L75kPxCRgInjNURR2MOHJoFdz2PbS42ccLrJSo0dsBXI67_rFyTLA9b_b_-RKHcCcvA6ykNa7__xCyEuU3dAOTDtYdp4fg9MggJhAc2zsJoDmT2pcvsF0DmA5gVuAAOfB9W7UIjPOvDsL9Ea8kpo7eXQjsPh0",
    },
    {
      identifier: "990000862471854",
      name: "Galaxy S24 Ultra",
      brand: "Samsung",
      category: "Smartphones",
      specs: "512GB • 12GB RAM • Titanium Black",
      storage: "512GB",
      ram: "12GB RAM",
      quantity: 1,
      grade: "MINT CONDITION",
      price: 15800,
      status: InventoryStatus.GHANA_HUB,
      location: "KUMASI HUB",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuBmFVrOa-FcPzasuPXBK3epnLkQsdjBqkNLp6_wB_zAnkyEmBPv_sR77rV6_dy5OclnRFPR7hor5F60VFM6uMuqGA5vVpDebsnCIRU978WL3PYGZ1Mnjy3-SqtWsoNENit7dZt3V0OMExhveKo2PRpYncCYIEDBMxE9qGHdXiBjybi8b5RnsI9vEwsl8YRqqjm2if1bxOawugyoylMODlikWl4gMVe4k47aJAasDiiICTXht8Qh5nm151F4MSlq9lkClcijWyicfxg",
    },
    {
      identifier: "442158963321557",
      name: "Google Pixel 8 Pro",
      brand: "Google",
      category: "Smartphones",
      specs: "128GB • 12GB RAM • Porcelain",
      storage: "128GB",
      ram: "12GB RAM",
      quantity: 1,
      grade: "BRAND NEW",
      price: 9500,
      status: InventoryStatus.GHANA_HUB,
      location: "ACCRA OFFICE",
      image:
        "https://lh3.googleusercontent.com/aida-public/AB6AXuBmFVrOa-FcPzasuPXBK3epnLkQsdjBqkNLp6_wB_zAnkyEmBPv_sR77rV6_dy5OclnRFPR7hor5F60VFM6uMuqGA5vVpDebsnCIRU978WL3PYGZ1Mnjy3-SqtWsoNENit7dZt3V0OMExhveKo2PRpYncCYIEDBMxE9qGHdXiBjybi8b5RnsI9vEwsl8YRqqjm2if1bxOawugyoylMODlikWl4gMVe4k47aJAasDiiICTXht8Qh5nm151F4MSlq9lkClcijWyicfxg",
    },
  ];

  for (const p of sampleProducts) {
    await prisma.product.upsert({
      where: { identifier: p.identifier },
      update: {
        name: p.name,
        brand: p.brand,
        category: p.category,
        specs: p.specs,
        storage: p.storage,
        ram: p.ram,
        quantity: p.quantity,
        grade: p.grade,
        price: p.price,
        status: p.status,
        location: p.location,
        image: p.image,
      },
      create: p,
    });
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
