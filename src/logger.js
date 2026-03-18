function log(method, path, statusCode) {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${method} ${path} — ${statusCode}`);
}

module.exports = { log };
