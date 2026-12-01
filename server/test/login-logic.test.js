const { test } = require("node:test");
const assert = require("node:assert");

// Mirrors the role resolution logic in server.js POST /api/login without
// needing a live Express server or MongoDB connection, so it can run in
// any environment as part of the existing `npm test` suite.
function resolveLogin({ username, password, role }, env) {
  const normalizedRole = role === "admin" ? "admin" : "employee";

  const expectedUsername = normalizedRole === "admin"
    ? env.ADMIN_USERNAME
    : env.EMPLOYEE_USERNAME;

  const expectedPassword = normalizedRole === "admin"
    ? env.ADMIN_PASSWORD
    : env.EMPLOYEE_PASSWORD;

  if (
    expectedUsername &&
    expectedPassword &&
    username === expectedUsername &&
    password === expectedPassword
  ) {
    return { status: 200, body: { success: true, role: normalizedRole } };
  }

  return { status: 401, body: { success: false } };
}

const env = {
  ADMIN_USERNAME: "admin",
  ADMIN_PASSWORD: "admin123",
  EMPLOYEE_USERNAME: "employee",
  EMPLOYEE_PASSWORD: "employee123"
};

test("accepts correct admin credentials with role=admin", () => {
  const result = resolveLogin({ username: "admin", password: "admin123", role: "admin" }, env);
  assert.strictEqual(result.status, 200);
  assert.strictEqual(result.body.role, "admin");
});

test("accepts correct employee credentials with role=employee", () => {
  const result = resolveLogin({ username: "employee", password: "employee123", role: "employee" }, env);
  assert.strictEqual(result.status, 200);
  assert.strictEqual(result.body.role, "employee");
});

test("rejects admin credentials submitted against the employee role", () => {
  const result = resolveLogin({ username: "admin", password: "admin123", role: "employee" }, env);
  assert.strictEqual(result.status, 401);
});

test("rejects employee credentials submitted against the admin role", () => {
  const result = resolveLogin({ username: "employee", password: "employee123", role: "admin" }, env);
  assert.strictEqual(result.status, 401);
});

test("defaults to employee role when role is omitted", () => {
  const result = resolveLogin({ username: "employee", password: "employee123" }, env);
  assert.strictEqual(result.status, 200);
  assert.strictEqual(result.body.role, "employee");
});

test("rejects an unrecognised role value by treating it as employee", () => {
  const result = resolveLogin({ username: "admin", password: "admin123", role: "superuser" }, env);
  assert.strictEqual(result.status, 401);
});

test("rejects when admin credentials are not configured in the environment", () => {
  const result = resolveLogin(
    { username: "admin", password: "admin123", role: "admin" },
    { EMPLOYEE_USERNAME: "employee", EMPLOYEE_PASSWORD: "employee123" }
  );
  assert.strictEqual(result.status, 401);
});
