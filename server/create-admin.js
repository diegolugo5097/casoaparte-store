/**
 * Crea un administrador o, si el correo ya existe, le cambia la contraseña.
 *
 *   npm run admin -- correo@ejemplo.com "contraseña" "Nombre opcional"
 *   npm run admin -- --list
 *   npm run admin -- --delete correo@ejemplo.com
 *
 * Usa la DATABASE_URL del archivo .env (la misma base que la tienda publicada).
 */
import { pool, migrate } from "./db.js";
import { hashPassword } from "./auth.js";

const [first, second, third] = process.argv.slice(2);

async function list() {
  const { rows } = await pool.query(
    "SELECT id, email, name, created_at FROM admins ORDER BY id",
  );
  if (!rows.length) return console.log("No hay administradores.");
  console.table(
    rows.map((r) => ({
      id: r.id,
      correo: r.email,
      nombre: r.name || "",
      creado: r.created_at.toISOString().slice(0, 10),
    })),
  );
}

async function remove(email) {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM admins");
  if (rows[0].n <= 1)
    throw new Error("No se puede eliminar el único administrador.");
  const { rowCount } = await pool.query("DELETE FROM admins WHERE email = $1", [
    email,
  ]);
  console.log(
    rowCount
      ? `🗑️  Administrador eliminado: ${email}`
      : `No existe un administrador con el correo ${email}.`,
  );
}

async function upsert(email, password, name) {
  if (!/^\S+@\S+\.\S+$/.test(email))
    throw new Error("Escribe un correo válido.");
  if (!password || password.length < 8)
    throw new Error("La contraseña debe tener al menos 8 caracteres.");

  const hash = await hashPassword(password);
  const { rows } = await pool.query(
    `INSERT INTO admins (email, name, password_hash) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE
       SET password_hash = EXCLUDED.password_hash,
           name = COALESCE(EXCLUDED.name, admins.name)
     RETURNING (xmax = 0) AS created`,
    [email, name || null, hash],
  );

  console.log(
    rows[0].created
      ? `✅ Administrador creado: ${email}`
      : `🔑 Ese correo ya existía: se actualizó su contraseña (${email}).`,
  );
}

async function main() {
  await migrate();

  if (first === "--list" || first === "-l") return list();
  if (first === "--delete" || first === "-d")
    return remove(
      String(second || "")
        .trim()
        .toLowerCase(),
    );

  if (!first || !second) {
    console.log(`Uso:
  npm run admin -- correo@ejemplo.com "contraseña" "Nombre opcional"
  npm run admin -- --list
  npm run admin -- --delete correo@ejemplo.com`);
    process.exitCode = 1;
    return;
  }

  return upsert(first.trim().toLowerCase(), second, third);
}

main()
  .catch((error) => {
    console.error(`❌ ${error.message}`);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
